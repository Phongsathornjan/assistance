import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { EmptyState, PageHeader, StatCard } from "@/components/ui";
import {
  addMonths,
  endOfMonth,
  endOfWeek,
  formatDateMedium,
  formatDateShort,
  formatDateWeekday,
  formatHours,
  formatMonthHeading,
  isDateString,
  startOfMonth,
  startOfWeek,
  todayInTimezone,
} from "@/lib/datetime";
import { formatBaht } from "@/lib/money";
import { requirePageUser } from "@/server/auth/page-auth";
import { getRevenueSummary } from "@/server/services/revenue-service";

export const metadata: Metadata = { title: "รายได้" };
export const dynamic = "force-dynamic";

type Period = "week" | "month" | "last-month" | "custom";

export default async function RevenuePage({
  searchParams,
}: {
  searchParams: Promise<{
    period?: string;
    from?: string;
    to?: string;
  }>;
}) {
  const user = await requirePageUser();
  const params = await searchParams;
  const today = todayInTimezone(user.timezone);
  const period: Period =
    params.period === "week" ||
    params.period === "last-month" ||
    params.period === "custom"
      ? params.period
      : "month";

  let from = startOfMonth(today);
  let to = endOfMonth(today);
  if (period === "week") {
    from = startOfWeek(today);
    to = endOfWeek(today);
  } else if (period === "last-month") {
    const lastMonthDay = addMonths(today, -1);
    from = startOfMonth(lastMonthDay);
    to = endOfMonth(lastMonthDay);
  } else if (period === "custom") {
    if (params.from && isDateString(params.from)) from = params.from;
    if (params.to && isDateString(params.to)) to = params.to;
    if (from > to) {
      const swap = from;
      from = to;
      to = swap;
    }
  }

  const summary = await getRevenueSummary(
    user.id,
    { from, to },
    user.timezone,
  );

  const maxDayRevenue = Math.max(
    ...summary.byDay.map((day) => day.revenueSatang),
    1,
  );
  const maxStudentRevenue = Math.max(
    ...summary.byStudent.map((student) => student.revenueSatang),
    1,
  );

  const periodLabel =
    period === "week"
      ? `สัปดาห์นี้ · ${formatDateMedium(from)} – ${formatDateShort(to)}`
      : period === "custom"
        ? `${formatDateMedium(from)} – ${formatDateMedium(to)}`
        : formatMonthHeading(from);

  return (
    <div className="animate-rise">
      <PageHeader
        title="รายได้"
      />

      <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { value: "week", label: "สัปดาห์นี้" },
            { value: "month", label: "เดือนนี้" },
            { value: "last-month", label: "เดือนที่แล้ว" },
          ] as const
        ).map((option) => (
          <Link
            key={option.value}
            href={`/revenue?period=${option.value}`}
            className={`chip shrink-0 border ${
              period === option.value
                ? "border-brand-600 bg-brand-600 text-white"
                : "border-ink-200 bg-white text-ink-500"
            }`}
          >
            {option.label}
          </Link>
        ))}
        <Link
          href={`/revenue?period=custom&from=${from}&to=${to}`}
          className={`chip shrink-0 border ${
            period === "custom"
              ? "border-brand-600 bg-brand-600 text-white"
              : "border-ink-200 bg-white text-ink-500"
          }`}
        >
          เลือกช่วงเอง
        </Link>
      </div>

      {period === "custom" ? (
        <form
          method="get"
          className="card mb-3 flex flex-wrap items-end gap-2 p-3"
        >
          <input type="hidden" name="period" value="custom" />
          <div className="min-w-0 flex-1">
            <label className="label" htmlFor="revenue-from">
              ตั้งแต่
            </label>
            <input
              id="revenue-from"
              type="date"
              name="from"
              defaultValue={from}
              className="input py-2"
            />
          </div>
          <div className="min-w-0 flex-1">
            <label className="label" htmlFor="revenue-to">
              ถึง
            </label>
            <input
              id="revenue-to"
              type="date"
              name="to"
              defaultValue={to}
              className="input py-2"
            />
          </div>
          <button type="submit" className="btn-primary px-4 py-2.5 text-sm">
            ดู
          </button>
        </form>
      ) : null}

      <section className="card mb-4 overflow-hidden">
        <div className="bg-gradient-to-br from-brand-700 via-brand-600 to-brand-500 px-5 py-5 text-white">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold text-white/70">
              รายได้รวม
            </p>
            <span className="chip bg-white/15 text-[10px] text-white">
              <Icon name="calendar" size={11} /> {periodLabel}
            </span>
          </div>
          <p className="mt-1 text-4xl font-extrabold tracking-tight">
            {formatBaht(summary.revenueSatang)}
          </p>
          <p className="mt-1 text-[11px] text-white/75">
            {summary.sessionCount} คาบ · {formatHours(summary.minutes)} ·
            ยกเลิก {summary.cancelledCount} คาบ
          </p>
        </div>
        <div className="grid grid-cols-2 divide-x divide-ink-100">
          <div className="px-4 py-3">
            <p className="text-[10px] font-semibold text-ink-400">
              เฉลี่ยต่อชั่วโมง
            </p>
            <p className="mt-0.5 text-sm font-extrabold">
              {formatBaht(
                summary.minutes > 0
                  ? Math.round((summary.revenueSatang * 60) / summary.minutes)
                  : 0,
              )}
            </p>
          </div>
        </div>
      </section>

      <div className="mb-4 grid grid-cols-3 gap-2">
        <StatCard
          label="คาบที่สอน"
          value={`${summary.sessionCount}`}
          icon="calendar"
        />
        <StatCard
          label="ชั่วโมงรวม"
          value={formatHours(summary.minutes)}
          icon="clock"
          tone="sky"
        />
        <StatCard
          label="นักเรียน"
          value={`${summary.byStudent.length} คน`}
          icon="users"
          tone="amber"
        />
      </div>

      <section className="card mb-4 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="section-title">รายได้รายวัน</h2>
        </div>
        {summary.byDay.length === 0 ? (
          <p className="py-6 text-center text-xs text-ink-400">
            ยังไม่มีรายได้ในช่วงนี้
          </p>
        ) : (
          <div className="overflow-x-auto pb-1">
            <div
              className="flex h-40 items-end gap-1.5"
              style={{
                minWidth: `${Math.max(summary.byDay.length * 32, 280)}px`,
              }}
            >
              {summary.byDay.map((day) => {
                const height =
                  day.revenueSatang > 0
                    ? Math.max(
                        6,
                        (day.revenueSatang / maxDayRevenue) * 100,
                      )
                    : 0;
                return (
                  <div
                    key={day.date}
                    className="flex flex-1 flex-col items-center gap-1"
                    title={`${formatDateMedium(day.date)} · ${formatBaht(
                      day.revenueSatang,
                    )}`}
                  >
                    <div className="flex h-28 w-full items-end pt-3">
                      <div
                        className="relative w-full"
                        style={{ height: `${height}%` }}
                      >
                        <span className="absolute inset-x-0 -top-3 whitespace-nowrap text-center text-[9px] font-bold leading-none text-ink-500">
                          {formatBaht(day.revenueSatang, false)}
                        </span>
                        <div className="h-full w-full rounded-t-md bg-brand-400 transition-all hover:bg-brand-500" />
                      </div>
                    </div>
                    <span className="text-[9px] font-semibold text-ink-400">
                      {Number(day.date.slice(8, 10))}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <section className="card mb-4 p-4">
        <h2 className="section-title mb-3">แยกตามนักเรียน</h2>
        {summary.byStudent.length === 0 ? (
          <p className="py-4 text-center text-xs text-ink-400">
            ยังไม่มีข้อมูล
          </p>
        ) : (
          <div className="space-y-3">
            {summary.byStudent.map((student) => (
              <div key={student.studentId}>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-bold text-ink-700">
                    {student.studentName}
                  </span>
                  <span className="shrink-0 text-xs font-extrabold text-brand-700">
                    {formatBaht(student.revenueSatang)}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-ink-100">
                  <div
                    className="h-full rounded-full bg-brand-500"
                    style={{
                      width: `${Math.max(
                        4,
                        (student.revenueSatang / maxStudentRevenue) * 100,
                      )}%`,
                    }}
                  />
                </div>
                <p className="mt-0.5 text-[10px] text-ink-400">
                  {student.sessionCount} คาบ · {formatHours(student.minutes)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
