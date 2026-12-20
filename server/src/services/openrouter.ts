import { config } from "../config";

/**
 * OpenRouter (https://openrouter.ai): one paid key for many companies' AI models. It passes each request on to the
 * company that runs the model. Used when COACH_PROVIDER or PHOTO_PROVIDER is "openrouter".
 */

export type Part =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } }
  | { type: "input_audio"; input_audio: { data: string; format: string } };
export interface Message { role: "system" | "user" | "assistant"; content: string | Part[] }

/** Tried by OpenRouter itself when the configured model is down. Also by Google, so the same companies see the data. */
const BACKUP_MODEL = "google/gemini-3.1-flash-lite";

interface ChatResponse {
  error?: { code?: number | string; message?: string };
  choices?: { finish_reason?: string | null; error?: { message?: string }; message?: { content?: string | null } }[];
}

/** The model refused to answer, as opposed to not being reachable. */
export class Declined extends Error {}

/** Sends one request and returns the text. Throws when there's no usable answer, so the caller can use its own backup. */
export async function openrouterChat(messages: Message[], opts: { maxTokens: number; timeoutMs: number; schema?: object }): Promise<string> {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.openrouterKey}` },
    body: JSON.stringify({
      models: [...new Set([config.openrouterModel, BACKUP_MODEL])],
      messages,
      max_tokens: opts.maxTokens, // OpenRouter checks the key's remaining credit against this, so keep it modest
      // Only companies that don't keep the data or train on it, and that honour the answer format.
      provider: { data_collection: "deny", require_parameters: true },
      ...(opts.schema ? { response_format: { type: "json_schema", json_schema: { name: "answer", strict: true, schema: jsonSchema(opts.schema) } } } : {}),
    }),
    signal: AbortSignal.timeout(opts.timeoutMs),
  });
  const raw = await res.text();
  if (!res.ok) {
    const hint = res.status === 401 ? " - OPENROUTER_API_KEY is wrong or was deleted"
      : res.status === 402 ? " - the OpenRouter key is out of credit" : "";
    throw new Error(`OpenRouter ${res.status}${hint}: ${raw.slice(0, 300)}`);
  }
  const json = JSON.parse(raw) as ChatResponse;
  const choice = json.choices?.[0];
  const error = json.error?.message ?? choice?.error?.message; // errors can also arrive with status 200
  if (error) throw new Error(`OpenRouter: ${error.slice(0, 300)}`);
  if (choice?.finish_reason === "content_filter") throw new Declined("OpenRouter: the model declined");
  const text = choice?.message?.content?.trim();
  if (!text) throw new Error(`OpenRouter returned no text (finish_reason ${choice?.finish_reason ?? "none"})`);
  return text;
}

/** Turns the Gemini-style schemas in photo.ts ("STRING", nullable) into the standard JSON Schema OpenRouter wants. */
export function jsonSchema(schema: object): object {
  const s = schema as { type: string; nullable?: boolean; enum?: string[]; items?: object; properties?: Record<string, object>; required?: string[] };
  const type = s.type.toLowerCase();
  return {
    type: s.nullable ? [type, "null"] : type,
    ...(s.enum ? { enum: s.enum } : {}),
    ...(s.items ? { items: jsonSchema(s.items) } : {}),
    ...(s.properties ? {
      properties: Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, jsonSchema(v)])),
      required: s.required ?? [],
      additionalProperties: false,
    } : {}),
  };
}
