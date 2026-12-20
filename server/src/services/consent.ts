import { config } from "../config";
import type { UserDoc } from "../models";

/**
 * Who receives users' data when they use the AI. Permission is given to these companies by name, so when a new one
 * is added (a different provider in the server's settings), everyone is asked again before anything is sent.
 */
function companies(provider: string): string[] {
  if (provider === "openrouter") return [...new Set(["openrouter", "google", config.openrouterModel.split("/")[0]])]; // Google runs the backups
  if (provider === "gemini") return ["google"];
  return provider === "anthropic" ? ["anthropic"] : [];
}

export const coachCompanies = () => companies(config.coachProvider);
export const photoCompanies = () => companies(config.photoProvider);

/** Permissions saved before the companies were recorded were all given for Google. */
const covers = (agreed: string[] | null | undefined, needed: string[]) => needed.every((c) => (agreed?.length ? agreed : ["google"]).includes(c));

export const coachConsent = (u: UserDoc) => Boolean(u.aiConsentAt) && covers(u.aiConsentTo, coachCompanies());
export const photoConsent = (u: UserDoc) => Boolean(u.photoConsentAt) && covers(u.photoConsentTo, photoCompanies());

/** "OpenRouter and Google Gemini", for the permission screens and the privacy policy. */
export function openrouterLabel() {
  const maker = config.openrouterModel.split("/")[0];
  return maker === "google" ? "OpenRouter and Google Gemini" : `OpenRouter, ${maker} and Google Gemini`;
}
