/**
 * Maps a sign-up rejection from the auth server to copy the visitor can act on,
 * the field it belongs to and a fixed analytics reason code. Reason codes are
 * the only value that ever leaves the browser as analytics; never free text.
 */
export type SignupFailureReason = "already_registered" | "weak_password" | "invalid_email" | "rate_limited" | "other";
export type SignupErrorField = "email" | "password" | null;
export interface SignupErrorInfo { field: SignupErrorField; message: string; reason: SignupFailureReason }

export const SIGNUP_FAILURE_REASONS: readonly SignupFailureReason[] = ["already_registered", "weak_password", "invalid_email", "rate_limited", "other"];
export const GENERIC_SIGNUP_ERROR = "Something went wrong. Please try again.";
export const ALREADY_REGISTERED_MESSAGE = "You already have a Revvin account with this email.";
export const WEAK_PASSWORD_MESSAGE = "That password is too common or too simple. Use at least 8 characters with a mix of letters and numbers, and avoid passwords you use elsewhere.";
export const INVALID_EMAIL_MESSAGE = "That email address does not look right. Check for typos.";
export const RATE_LIMIT_MESSAGE = "Too many attempts. Wait a minute, then try again.";

type AuthLikeError = { code?: unknown; message?: unknown; weak_password?: { reasons?: unknown }; reasons?: unknown } | null | undefined;

const REASON_TEXT: Record<string, string> = {
  length: "It is too short.",
  characters: "It needs a mix of character types.",
  pwned: "It has appeared in a known data leak.",
};

function weakReasons(error: AuthLikeError): string[] {
  const raw = (error?.weak_password?.reasons ?? error?.reasons) as unknown;
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((r): r is string => typeof r === "string" && r in REASON_TEXT))];
}

export function signupErrorInfo(error: AuthLikeError): SignupErrorInfo {
  const code = typeof error?.code === "string" ? error.code : "";
  const msg = typeof error?.message === "string" ? error.message.toLowerCase() : "";

  if (code === "user_already_exists" || code === "email_exists" || /already (been )?registered|already exists/.test(msg)) {
    return { field: "email", message: ALREADY_REGISTERED_MESSAGE, reason: "already_registered" };
  }
  if (code === "over_request_rate_limit" || code === "over_email_send_rate_limit" || /rate limit|too many requests/.test(msg)) {
    return { field: null, message: RATE_LIMIT_MESSAGE, reason: "rate_limited" };
  }
  if (code === "weak_password" || /weak|pwned|breach|easy to guess|should contain|characters/.test(msg)) {
    const reasons = weakReasons(error).map(r => REASON_TEXT[r]);
    return { field: "password", message: [WEAK_PASSWORD_MESSAGE, ...reasons].join(" "), reason: "weak_password" };
  }
  if (code === "email_address_invalid" || /invalid.*email|email.*invalid/.test(msg) || (code === "validation_failed" && msg.includes("email"))) {
    return { field: "email", message: INVALID_EMAIL_MESSAGE, reason: "invalid_email" };
  }
  return { field: null, message: GENERIC_SIGNUP_ERROR, reason: "other" };
}

/** Obvious domain typos. Suggestions only; the visitor can always keep theirs. */
const TYPO_DOMAINS: Record<string, string> = {
  "gmail.coms": "gmail.com", "gmail.con": "gmail.com", "gmail.co": "gmail.com", "gmial.com": "gmail.com",
  "gmai.com": "gmail.com", "gnail.com": "gmail.com", "gmail.cm": "gmail.com",
  "yahoo.con": "yahoo.com", "yahoo.co": "yahoo.com", "yaho.com": "yahoo.com",
  "hotmail.con": "hotmail.com", "hotmial.com": "hotmail.com",
  "outlook.con": "outlook.com", "icloud.con": "icloud.com",
};

/** Returns the corrected address, or null when the domain looks fine. */
export function suggestEmailFix(email: string): string | null {
  const trimmed = email.trim();
  const at = trimmed.lastIndexOf("@");
  if (at < 1 || at === trimmed.length - 1) return null;
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at + 1).toLowerCase();
  let fixed = TYPO_DOMAINS[domain];
  if (!fixed && domain.endsWith(".coms")) fixed = domain.slice(0, -1);
  if (!fixed && domain.endsWith(".con")) fixed = `${domain.slice(0, -4)}.com`;
  return fixed && fixed !== domain ? `${local}@${fixed}` : null;
}
