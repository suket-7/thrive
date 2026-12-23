import "dotenv/config";

const isProd = process.env.NODE_ENV === "production";

export const config = {
  isProd,
  port: Number(process.env.PORT ?? 4000),
  mongoUri: process.env.MONGODB_URI?.trim() || "",
  jwtSecret: process.env.JWT_SECRET?.trim() || "dev-only-secret-change-me",
  /** "gemini" (free key from Google AI Studio), "openrouter" (paid), "anthropic" (paid) or "mock" (rule-based, no key). */
  coachProvider: (process.env.COACH_PROVIDER?.trim() || "mock") as "mock" | "gemini" | "openrouter" | "anthropic",
  anthropicKey: process.env.ANTHROPIC_API_KEY?.trim() || "",
  coachModel: process.env.COACH_MODEL?.trim() || "claude-opus-5-5",
  /** AI coach messages per user per 24 hours (the free mock coach is not limited). */
  coachDailyLimit: Number(process.env.COACH_DAILY_LIMIT?.trim() || 30),
  /** Comma-separated browser origins allowed to call the API. Empty = any (the mobile app sends no Origin). */
  corsOrigins: (process.env.CORS_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean),
  /** Photo food logging: "gemini", "openrouter", "anthropic" or "off". Only the photo is sent, never the user's other data. */
  photoProvider: (process.env.PHOTO_PROVIDER?.trim() || "gemini") as "gemini" | "openrouter" | "anthropic" | "off",
  /** OpenRouter (https://openrouter.ai). If GEMINI_API_KEY is also set, Gemini is the backup when OpenRouter fails. */
  openrouterKey: process.env.OPENROUTER_API_KEY?.trim() || "",
  /** Must accept images and audio: https://openrouter.ai/models */
  openrouterModel: process.env.OPENROUTER_MODEL?.trim() || "google/gemini-3.5-flash-lite",
  geminiKey: process.env.GEMINI_API_KEY?.trim() || "",
  geminiModel: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
  /** Gemini model for the coach. Flash-lite replies in a couple of seconds; on the free tier the bigger flash models often time out. */
  coachGeminiModel: process.env.COACH_GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
  /** Free tier: Google may use photos and coach chats to improve its products. Set to false once billing is on. */
  geminiFreeTier: (process.env.GEMINI_FREE_TIER ?? "true").trim() !== "false",
  /** Reads the coach's replies aloud. Uses GEMINI_API_KEY. */
  ttsModel: process.env.TTS_MODEL?.trim() || "gemini-3.8-flash-tts",
  photoClaudeModel: process.env.PHOTO_CLAUDE_MODEL?.trim() || "claude-opus-5-5",
  photoDailyLimit: Number(process.env.PHOTO_DAILY_LIMIT ?? 20),
  /** Password-reset emails via Resend (https://resend.com). Without a key, codes are printed to the server log. */
  resendKey: process.env.RESEND_API_KEY?.trim() || "",
  emailFrom: process.env.EMAIL_FROM?.trim() || "Thrive <no-reply@example.com>",
  /** Alternative to Resend that needs no domain: Brevo (https://brevo.com). Sends from SMTP_USER, which must be a verified sender there. */
  brevoKey: process.env.BREVO_API_KEY?.trim() || "",
  /** Alternative to both: any SMTP account, e.g. Gmail with an app password. */
  smtpHost: process.env.SMTP_HOST?.trim() || "smtp.gmail.com",
  smtpPort: Number(process.env.SMTP_PORT ?? 465),
  smtpUser: process.env.SMTP_USER?.trim() || "",
  smtpPass: process.env.SMTP_PASS?.replace(/\s/g, "") || "", // Gmail shows app passwords with spaces
  /** Shown on the privacy policy and terms pages (/privacy, /terms) as the contact and grievance address. */
  supportEmail: process.env.SUPPORT_EMAIL?.trim() || "",
  /** Who runs Thrive, as named in the privacy policy and terms: your name, or your company's. */
  operatorName: process.env.OPERATOR_NAME?.trim() || "",
  /** Emails allowed to review foods (comma-separated). Kept on the server, so it can't be changed from the app. */
  adminEmails: (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
};

// Refuse to start a production server with settings that would make it insecure or lose data.
if (isProd) {
  const problems: string[] = [];
  const secret = process.env.JWT_SECRET?.trim() ?? "";
  if (secret.length < 32 || secret.startsWith("change-me")) problems.push("JWT_SECRET must be set to a random string of at least 32 characters");
  if (!config.mongoUri) problems.push("MONGODB_URI must be set (the built-in local database is for development only)");
  if (!config.resendKey && !(config.brevoKey && config.smtpUser) && !(config.smtpUser && config.smtpPass)) problems.push("RESEND_API_KEY, BREVO_API_KEY with SMTP_USER, or SMTP_USER/SMTP_PASS must be set so password-reset emails can be sent");
  if (!config.supportEmail) problems.push("SUPPORT_EMAIL must be set: the privacy policy and terms pages list it as the contact address");
  if (!config.operatorName) problems.push("OPERATOR_NAME must be set: the privacy policy and terms pages name who runs Thrive");
  if (config.coachProvider === "gemini" && !config.geminiKey) problems.push("GEMINI_API_KEY must be set when COACH_PROVIDER=gemini");
  if ((config.coachProvider === "openrouter" || config.photoProvider === "openrouter") && !config.openrouterKey) problems.push("OPENROUTER_API_KEY must be set when COACH_PROVIDER or PHOTO_PROVIDER is openrouter");
  if (config.coachProvider === "anthropic" && !config.anthropicKey) problems.push("ANTHROPIC_API_KEY must be set when COACH_PROVIDER=anthropic");
  if (problems.length) {
    console.error(`[config] Not starting in production:\n - ${problems.join("\n - ")}`);
    process.exit(1);
  }
} else if (!process.env.JWT_SECRET) {
  console.warn("[config] JWT_SECRET not set - using an insecure dev secret. Set it in .env before deploying.");
}
