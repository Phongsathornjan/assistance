import { NextResponse } from "next/server";
import { AppError, errorBody, isAppError } from "@/lib/errors";
import { getSessionUser } from "@/server/auth/session";
import type { User } from "@/types";

export function jsonResponse(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export async function handleApi(
  run: (user: User) => Promise<Response> | Response,
): Promise<Response> {
  try {
    const user = await getSessionUser();
    if (!user) {
      throw new AppError("UNAUTHORIZED", "กรุณาเข้าสู่ระบบก่อนใช้งาน");
    }
    return await run(user);
  } catch (error) {
    if (isAppError(error)) {
      return NextResponse.json(errorBody(error), { status: error.status });
    }
    console.error("[api] unexpected error", error);
    return NextResponse.json(
      errorBody(new AppError("INTERNAL_ERROR", "เกิดข้อผิดพลาดที่ไม่คาดคิด")),
      { status: 500 },
    );
  }
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError("VALIDATION_ERROR", "รูปแบบ JSON ไม่ถูกต้อง");
  }
}
