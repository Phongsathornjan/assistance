"use server";

import { redirect } from "next/navigation";
import { isAppError } from "@/lib/errors";
import { parseInput } from "@/lib/validation/parse";
import {
  requestOtpSchema,
  resendOtpSchema,
  verifyOtpSchema,
} from "@/lib/validation/auth";
import {
  clearSessionCookie,
  setSessionCookie,
} from "@/server/auth/session";
import {
  requestEmailOtp,
  verifyEmailOtp,
} from "@/server/services/auth-service";
import type { OtpPurpose } from "@/types";

function messageOf(error: unknown): string {
  if (isAppError(error)) return error.message;
  console.error("[auth] unexpected error", error);
  return "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง";
}

function redirectWith(
  path: string,
  params: Record<string, string | undefined>,
): never {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value);
  }
  const query = search.toString();
  redirect(query ? `${path}?${query}` : path);
}

function readPurpose(value: FormDataEntryValue | null): OtpPurpose | null {
  return value === "signup" || value === "login" ? value : null;
}

function rawEmail(formData: FormData): string {
  return String(formData.get("email") ?? "").trim();
}

export async function requestLoginOtp(formData: FormData) {
  const email = rawEmail(formData);
  let normalizedEmail = email;

  try {
    const input = parseInput(requestOtpSchema, {
      email,
      purpose: "login",
    });
    normalizedEmail = input.email;
    await requestEmailOtp(input);
  } catch (error) {
    if (isAppError(error) && error.code === "EMAIL_NOT_REGISTERED") {
      redirectWith("/signup", { error: error.message, email });
    }
    redirectWith("/login", { error: messageOf(error), email });
  }

  redirectWith("/verify", {
    email: normalizedEmail,
    purpose: "login",
    sent: "1",
  });
}

export async function requestSignupOtp(formData: FormData) {
  const email = rawEmail(formData);
  const displayName = String(formData.get("displayName") ?? "").trim();
  let normalizedEmail = email;

  try {
    const input = parseInput(requestOtpSchema, {
      email,
      purpose: "signup",
      displayName,
    });
    normalizedEmail = input.email;
    await requestEmailOtp(input);
  } catch (error) {
    if (isAppError(error) && error.code === "EMAIL_ALREADY_REGISTERED") {
      redirectWith("/login", { error: error.message, email });
    }
    redirectWith("/signup", {
      error: messageOf(error),
      email,
      displayName,
    });
  }

  redirectWith("/verify", {
    email: normalizedEmail,
    purpose: "signup",
    sent: "1",
  });
}

export async function verifyOtpAction(formData: FormData) {
  const email = rawEmail(formData);
  const purpose = readPurpose(formData.get("purpose"));
  if (!purpose) {
    redirectWith("/login", { error: "ลิงก์ยืนยันไม่ถูกต้อง" });
  }
  const code = String(formData.get("code") ?? "").replace(/\s+/g, "");

  try {
    const input = parseInput(verifyOtpSchema, { email, purpose, code });
    const result = await verifyEmailOtp(input);
    await setSessionCookie(result.user.id);
  } catch (error) {
    redirectWith("/verify", {
      email,
      purpose,
      error: messageOf(error),
    });
  }

  redirect("/dashboard");
}

export async function resendOtpAction(formData: FormData) {
  const email = rawEmail(formData);
  const purpose = readPurpose(formData.get("purpose"));
  if (!purpose) {
    redirectWith("/login", { error: "ลิงก์ยืนยันไม่ถูกต้อง" });
  }

  try {
    const input = parseInput(resendOtpSchema, { email, purpose });
    await requestEmailOtp(input);
  } catch (error) {
    redirectWith("/verify", {
      email,
      purpose,
      error: messageOf(error),
    });
  }

  redirectWith("/verify", { email, purpose, sent: "1" });
}

export async function logoutAction() {
  await clearSessionCookie();
  redirect("/login");
}
