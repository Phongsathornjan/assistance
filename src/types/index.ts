export type TemplateKey = "tutor";

export type Feature =
  | "schedule.create"
  | "schedule.view"
  | "schedule.edit"
  | "schedule.cancel"
  | "schedule.series"
  | "revenue.view";

export type PriceType = "per_hour" | "per_session" | "package";

export type ScheduleStatus = "scheduled" | "cancelled";

export type OtpPurpose = "signup" | "login";

export interface User {
  id: string;
  lineUserId: string | null;
  email: string | null;
  emailVerifiedAt: string | null;
  displayName: string;
  template: TemplateKey;
  timezone: string;
  defaultPriceType: PriceType | null;
  defaultPriceAmountSatang: number | null;
  createdAt: string;
}

export interface Student {
  id: string;
  userId: string;
  name: string;
  note: string;
  createdAt: string;
}

export interface Schedule {
  id: string;
  userId: string;
  studentId: string;
  studentName: string;
  seriesId: string | null;
  seriesTitle: string | null;
  title: string;
  startAt: string;
  endAt: string;
  priceType: PriceType;
  priceAmountSatang: number;
  status: ScheduleStatus;
  cancelledAt: string | null;
  cancelReason: string | null;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleWithRevenue extends Schedule {
  revenueSatang: number;
  minutes: number;
}

export interface ScheduleSeries {
  id: string;
  userId: string;
  studentId: string;
  studentName: string;
  title: string;
  weekday: number;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  priceType: PriceType;
  priceAmountSatang: number;
  hoursPerSession: number;
  occurrenceCount: number;
  pricePerHourSatang: number;
  createdAt: string;
}

export interface ScheduleSummary {
  revenueSatang: number;
  minutes: number;
  sessionCount: number;
  cancelledCount: number;
  scheduledCount: number;
}

export interface RevenueDay {
  date: string;
  revenueSatang: number;
  minutes: number;
  sessionCount: number;
}

export interface RevenueStudent {
  studentId: string;
  studentName: string;
  revenueSatang: number;
  minutes: number;
  sessionCount: number;
}

export interface RevenueSummary extends ScheduleSummary {
  from: string;
  to: string;
  byDay: RevenueDay[];
  byStudent: RevenueStudent[];
}

export interface TemplateConfig {
  key: TemplateKey;
  name: string;
  description: string;
  features: Feature[];
  menus: { label: string; href: string; feature: Feature }[];
  routes: string[];
}
