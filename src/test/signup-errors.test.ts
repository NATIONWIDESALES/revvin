import { describe, expect, it } from "vitest";
import {
  ALREADY_REGISTERED_MESSAGE, GENERIC_SIGNUP_ERROR, INVALID_EMAIL_MESSAGE, RATE_LIMIT_MESSAGE, WEAK_PASSWORD_MESSAGE,
  signupErrorInfo, suggestEmailFix,
} from "@/lib/signupErrors";
import { safeAnalyticsMeta } from "@/lib/analyticsPrivacy";

describe("signupErrorInfo", () => {
  it("maps an existing account to the email field", () => {
    expect(signupErrorInfo({ code: "user_already_exists", message: "User already registered" }))
      .toEqual({ field: "email", message: ALREADY_REGISTERED_MESSAGE, reason: "already_registered" });
    expect(signupErrorInfo({ message: "User already registered" }).reason).toBe("already_registered");
  });

  it("maps weak and leaked passwords to the password field with plain reasons", () => {
    const info = signupErrorInfo({ code: "weak_password", message: "Password is known to be weak", weak_password: { reasons: ["pwned"] } });
    expect(info.field).toBe("password");
    expect(info.reason).toBe("weak_password");
    expect(info.message.startsWith(WEAK_PASSWORD_MESSAGE)).toBe(true);
    expect(info.message).toContain("known data leak");
    expect(signupErrorInfo({ message: "Password is known to be weak and easy to guess" }).reason).toBe("weak_password");
  });

  it("maps invalid email to the email field", () => {
    expect(signupErrorInfo({ code: "email_address_invalid", message: "Email address is invalid" }))
      .toEqual({ field: "email", message: INVALID_EMAIL_MESSAGE, reason: "invalid_email" });
    expect(signupErrorInfo({ code: "validation_failed", message: "Unable to validate email address: invalid format" }).reason).toBe("invalid_email");
  });

  it("maps rate limits to no field", () => {
    for (const code of ["over_request_rate_limit", "over_email_send_rate_limit"]) {
      expect(signupErrorInfo({ code, message: "x" })).toEqual({ field: null, message: RATE_LIMIT_MESSAGE, reason: "rate_limited" });
    }
    expect(signupErrorInfo({ message: "email rate limit exceeded" }).reason).toBe("rate_limited");
  });

  it("falls back to the generic message", () => {
    expect(signupErrorInfo({ code: "unexpected_failure", message: "Database error saving new user" }))
      .toEqual({ field: null, message: GENERIC_SIGNUP_ERROR, reason: "other" });
  });

  it("keeps only a fixed reason code in signup_failed analytics", () => {
    const context = { path: "/signup", traffic: "product" as const };
    expect(safeAnalyticsMeta("signup_failed", context, { reason: "weak_password" }).reason).toBe("weak_password");
    expect(safeAnalyticsMeta("signup_failed", context, { reason: "a@b.com" }).reason).toBeUndefined();
    expect(safeAnalyticsMeta("signup_submitted", context, { reason: "weak_password" }).reason).toBeUndefined();
  });
});

describe("suggestEmailFix", () => {
  it("suggests the common provider for listed typos", () => {
    expect(suggestEmailFix("name@gmail.coms")).toBe("name@gmail.com");
    expect(suggestEmailFix("name@gmial.com")).toBe("name@gmail.com");
    expect(suggestEmailFix("name@yaho.com")).toBe("name@yahoo.com");
    expect(suggestEmailFix("name@hotmial.com")).toBe("name@hotmail.com");
    expect(suggestEmailFix("name@icloud.con")).toBe("name@icloud.com");
  });

  it("fixes any .coms or .con ending", () => {
    expect(suggestEmailFix("jo@acmeroofing.coms")).toBe("jo@acmeroofing.com");
    expect(suggestEmailFix("jo@acmeroofing.con")).toBe("jo@acmeroofing.com");
  });

  it("leaves correct addresses alone", () => {
    expect(suggestEmailFix("name@gmail.com")).toBeNull();
    expect(suggestEmailFix("jo@acme.co.uk")).toBeNull();
    expect(suggestEmailFix("not-an-email")).toBeNull();
  });
});
