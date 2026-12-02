export type AppErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "FEATURE_NOT_ALLOWED"
  | "INVALID_TIME_RANGE"
  | "INVALID_PRICE"
  | "INVALID_DATE_RANGE"
  | "SERIES_NO_OCCURRENCE"
  | "SCHEDULE_OVERLAP"
  | "CANCELLED_SCHEDULE_LOCKED"
  | "STUDENT_IN_USE"
  | "INVALID_STATUS"
  | "EMAIL_ALREADY_REGISTERED"
  | "EMAIL_NOT_REGISTERED"
  | "OTP_INVALID"
  | "OTP_EXPIRED"
  | "OTP_RATE_LIMITED"
  | "EMAIL_SEND_FAILED"
  | "INTERNAL_ERROR";

const STATUS_BY_CODE: Record<AppErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  FEATURE_NOT_ALLOWED: 403,
  INVALID_TIME_RANGE: 400,
  INVALID_PRICE: 400,
  INVALID_DATE_RANGE: 400,
  SERIES_NO_OCCURRENCE: 400,
  SCHEDULE_OVERLAP: 409,
  CANCELLED_SCHEDULE_LOCKED: 409,
  STUDENT_IN_USE: 409,
  INVALID_STATUS: 409,
  EMAIL_ALREADY_REGISTERED: 409,
  EMAIL_NOT_REGISTERED: 404,
  OTP_INVALID: 400,
  OTP_EXPIRED: 400,
  OTP_RATE_LIMITED: 429,
  EMAIL_SEND_FAILED: 502,
  INTERNAL_ERROR: 500,
};

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly status: number;
  readonly details: unknown;

  constructor(code: AppErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = STATUS_BY_CODE[code] ?? 500;
    this.details = details;
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

export function errorBody(error: AppError) {
  return {
    error: {
      code: error.code,
      message: error.message,
      ...(error.details === undefined ? {} : { details: error.details }),
    },
  };
}

export const ERROR_MESSAGES = {
  unauthorized: "กรุณาเข้าสู่ระบบก่อนใช้งาน",
  forbidden: "บัญชีนี้ไม่มีสิทธิ์ใช้งานฟีเจอร์นี้",
  notFound: "ไม่พบข้อมูลที่ต้องการ",
  internal: "เกิดข้อผิดพลาดที่ไม่คาดคิด กรุณาลองใหม่อีกครั้ง",
} as const;
