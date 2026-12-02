import Link from "next/link";
import { Icon } from "@/components/icons";
import {
  addMonths,
  calendarGrid,
  formatDateKeyInTimezone,
  formatDateShort,
  formatMonthHeading,
} from "@/lib/datetime";
import type { ScheduleWithRevenue } from "@/types";

const WEEKDAY_HEADERS = ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."];

interface DayStats {
  scheduled: number;
  cancelled: number;
  revenueSatang: number;
}

export function MonthCalendar({
  month,
  today,
  timezone,
  schedules,
  dayHref,
  monthHref,
  showHeader = true,
}: {
  /** วันใดก็ได้ในเดือนที่ต้องการแสดง (YYYY-MM-DD) */
  month: string;
  today: string;
  timezone: string;
  schedules: ScheduleWithRevenue[];
  dayHref: (date: string) => string;
  monthHref: (monthKey: string) => string;
  /** ซ่อนหัวการ์ดเมื่อหน้านั้นมีตัวเลื่อนเดือนอยู่แล้ว */
  showHeader?: boolean;
}) {
  const grid = calendarGrid(month);
  const monthKey = month.slice(0, 7);
  const todayMonthKey = today.slice(0, 7);

  const statsByDay = new Map<string, DayStats>();
  for (const schedule of schedules) {
    const key = formatDateKeyInTimezone(schedule.startAt, timezone);
    const stats = statsByDay.get(key) ?? {
      scheduled: 0,
      cancelled: 0,
      revenueSatang: 0,
    };
    if (schedule.status === "cancelled") {
      stats.cancelled += 1;
    } else {
      stats.scheduled += 1;
      stats.revenueSatang += schedule.revenueSatang;
    }
    statsByDay.set(key, stats);
  }

  const prevMonthKey = addMonths(month, -1).slice(0, 7);
  const nextMonthKey = addMonths(month, 1).slice(0, 7);

  return (
    <div className="card overflow-hidden">
      {showHeader ? (
        <div className="flex items-center justify-between gap-2 border-b border-ink-100 px-3 py-2.5">
          <div>
            <p className="text-sm font-extrabold">{formatMonthHeading(month)}</p>
            <p className="mt-0.5 text-[11px] text-ink-400">
              แตะที่วันเพื่อดูตารางของวันนั้น
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {monthKey !== todayMonthKey ? (
              <Link
                href={monthHref(todayMonthKey)}
                className="rounded-full border border-ink-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-ink-500"
              >
                เดือนนี้
              </Link>
            ) : null}
            <Link
              href={monthHref(prevMonthKey)}
              aria-label="เดือนก่อนหน้า"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-ink-200 bg-white text-ink-500 transition hover:bg-ink-50"
            >
              <Icon name="chevron-left" size={16} />
            </Link>
            <Link
              href={monthHref(nextMonthKey)}
              aria-label="เดือนถัดไป"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-ink-200 bg-white text-ink-500 transition hover:bg-ink-50"
            >
              <Icon name="chevron-right" size={16} />
            </Link>
          </div>
        </div>
      ) : null}

      <div className="px-2 pb-2 pt-2.5">
        <div className="mb-1 grid grid-cols-7 gap-1">
          {WEEKDAY_HEADERS.map((label) => (
            <span
              key={label}
              className="text-center text-[10px] font-bold text-ink-400"
            >
              {label}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {grid.days.map((day) => {
            const inMonth = day.slice(0, 7) === monthKey;
            const isToday = day === today;
            const stats = statsByDay.get(day);
            const scheduled = stats?.scheduled ?? 0;
            const cancelled = stats?.cancelled ?? 0;
            const total = scheduled + cancelled;
            const dayNumber = Number(day.slice(8));

            const labelParts = [
              formatDateShort(day),
              total > 0
                ? `${scheduled} คาบ${cancelled > 0 ? ` · ยกเลิก ${cancelled}` : ""}`
                : "ไม่มีตาราง",
            ];

            return (
              <Link
                key={day}
                href={dayHref(day)}
                aria-label={labelParts.join(" · ")}
                className={`flex min-h-[52px] flex-col gap-1 rounded-lg border p-1 transition hover:border-brand-300 hover:bg-brand-50/70 ${
                  total > 0
                    ? inMonth
                      ? "border-brand-100 bg-brand-50/60"
                      : "border-ink-100 bg-ink-50/50"
                    : inMonth
                      ? "border-ink-100 bg-white"
                      : "border-transparent bg-transparent"
                }`}
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-bold ${
                    isToday
                      ? "bg-brand-600 text-white"
                      : inMonth
                        ? "text-ink-800"
                        : "text-ink-300"
                  }`}
                >
                  {dayNumber}
                </span>
                {total > 0 ? (
                  <span className="flex flex-wrap items-center gap-0.5">
                    {Array.from({ length: Math.min(scheduled, 3) }).map(
                      (_, index) => (
                        <span
                          key={`scheduled-${index}`}
                          className="h-1.5 w-1.5 rounded-full bg-brand-500"
                        />
                      ),
                    )}
                    {scheduled > 3 ? (
                      <span className="text-[9px] font-bold text-brand-700">
                        +{scheduled - 3}
                      </span>
                    ) : null}
                    {cancelled > 0 ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-rose-300" />
                    ) : null}
                  </span>
                ) : null}
                {inMonth && total > 0 ? (
                  <span className="mt-auto hidden truncate text-[10px] font-semibold text-brand-700 sm:block">
                    {scheduled > 0 ? `${scheduled} คาบ` : "ยกเลิก"}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-ink-100 px-3 py-2 text-[10px] font-medium text-ink-400">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-brand-500" /> มีสอน
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-300" /> ยกเลิก
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-brand-600" /> วันนี้
        </span>
      </div>
    </div>
  );
}
