import Link from "next/link";
import { Icon } from "@/components/icons";
import { ScheduleActions } from "@/components/schedule-actions";
import {
  formatHours,
  formatTimeInTimezone,
} from "@/lib/datetime";
import { formatBaht } from "@/lib/money";
import type { ScheduleWithRevenue } from "@/types";

const PRICE_TYPE_LABEL = {
  per_hour: "ต่อชั่วโมง",
  per_session: "ต่อครั้ง",
  package: "เหมาคลาส",
} as const;

export function ScheduleCard({
  schedule,
  timezone,
}: {
  schedule: ScheduleWithRevenue;
  timezone: string;
}) {
  const cancelled = schedule.status === "cancelled";

  return (
    <article
      className={`card p-3.5 ${cancelled ? "bg-ink-50/60" : ""}`}
    >
      <div className="flex gap-3">
        <div className="flex w-12 shrink-0 flex-col items-center pt-0.5">
          <span
            className={`text-[13px] font-extrabold ${
              cancelled ? "text-ink-400 line-through" : "text-ink-800"
            }`}
          >
            {formatTimeInTimezone(schedule.startAt, timezone)}
          </span>
          <span className="mt-0.5 h-3 w-px bg-ink-200" />
          <span className="mt-0.5 text-[11px] font-medium text-ink-400">
            {formatTimeInTimezone(schedule.endAt, timezone)}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <Link
                href={`/schedules/${schedule.id}`}
                className={`block truncate text-sm font-bold ${
                  cancelled ? "text-ink-500 line-through" : "text-ink-900"
                }`}
              >
                {schedule.studentName}
              </Link>
              <p className="mt-0.5 text-[11px] text-ink-400">
                {PRICE_TYPE_LABEL[schedule.priceType]} ·{" "}
                {formatHours(schedule.minutes)}
                {schedule.seriesId ? " · คลาสต่อเนื่อง" : ""}
              </p>
            </div>
            <div className="shrink-0 text-right">
              {cancelled ? (
                <span className="chip bg-rose-50 text-[10px] text-rose-600">
                  ไม่นับรายได้
                </span>
              ) : (
                <p className="text-sm font-extrabold text-brand-700">
                  {formatBaht(schedule.revenueSatang)}
                </p>
              )}
            </div>
          </div>

          {schedule.note ? (
            <p className="mt-1.5 truncate text-[11px] text-ink-400">
              {schedule.note}
            </p>
          ) : null}

          <div className="mt-2 flex items-center justify-between border-t border-ink-100 pt-1.5">
            <Link
              href={
                schedule.seriesId
                  ? `/series/${schedule.seriesId}`
                  : `/schedules/${schedule.id}`
              }
              className="flex items-center gap-1 text-[11px] font-semibold text-ink-400 transition hover:text-brand-700"
            >
              {schedule.seriesId ? (
                <>
                  <Icon name="repeat" size={12} /> ดูคลาส
                </>
              ) : (
                <>
                  <Icon name="edit" size={12} /> รายละเอียด
                </>
              )}
            </Link>
            <ScheduleActions
              scheduleId={schedule.id}
              status={schedule.status}
              variant="card"
            />
          </div>
        </div>
      </div>
    </article>
  );
}
