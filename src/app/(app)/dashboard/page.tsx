import Link from "next/link";
import { Icon } from "@/components/icons";
import { MonthCalendar } from "@/components/month-calendar";
import { ScheduleCard } from "@/components/schedule-card";
import {
  PageHeader,
  SectionHeading,
  StatCard,
} from "@/components/ui";
import {
  addDays,
  calendarGrid,
  endOfMonth,
  endOfWeek,
  formatDateHeading,
  formatDateKeyInTimezone,
  formatDateMedium,
  formatDateWeekday,
  formatHours,
  formatTimeRange,
  getZonedParts,
  relativeDayLabel,
  startOfMonth,
  startOfWeek,
  todayInTimezone,
} from "@/lib/datetime";
import { formatBaht } from "@/lib/money";
import { requirePageUser } from "@/server/auth/page-auth";
import { listSchedulesForUser } from "@/server/services/schedule-service";
import { getRevenueSummary } from "@/server/services/revenue-service";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const user = await requirePageUser();
  const params = await searchParams;
  const today = todayInTimezone(user.timezone);
  const weekStart = startOfWeek(today);
  const weekEnd = endOfWeek(today);
  const monthStart = startOfMonth(today);
  const monthEnd = endOfMonth(today);
  const calendarMonth =
    params.month && /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month)
      ? `${params.month}-01`
      : monthStart;

  const todayData = await listSchedulesForUser(user, { from: today, to: today });
  const weekData = await listSchedulesForUser(user, { from: weekStart, to: weekEnd });
  const calendarRange = calendarGrid(calendarMonth);
  const calendarData = await listSchedulesForUser(user, {
    from: calendarRange.from,
    to: calendarRange.to,
  });
  const monthRevenue = await getRevenueSummary(
    user.id,
    { from: monthStart, to: monthEnd },
    user.timezone,
  );

  const nowIso = new Date().toISOString();
  const nextClass =
    weekData.schedules.find(
      (item) => item.status === "scheduled" && item.startAt >= nowIso,
    ) ?? null;

  const weekBars = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(weekStart, index);
    const daySchedules = weekData.schedules.filter(
      (item) =>
        item.status === "scheduled" &&
        formatDateKeyInTimezone(item.startAt, user.timezone) === date,
    );
    const revenue = daySchedules.reduce(
      (sum, item) => sum + item.revenueSatang,
      0,
    );
    return { date, revenue, count: daySchedules.length };
  });
  const maxWeekRevenue = Math.max(...weekBars.map((item) => item.revenue), 1);

  const hourNow = getZonedParts(new Date(), user.timezone).hour;

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow={formatDateHeading(today)}
        title={`Hello👋 ${user.displayName}`}
        description="ภาพรวมการสอนของคุณ"
        action={
          <Link
            href="/schedules/new"
            className="btn-primary hidden shrink-0 px-3.5 py-2.5 text-sm sm:inline-flex"
          >
            <Icon name="plus" size={17} /> ลงตาราง
          </Link>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatCard
          label="คาบวันนี้"
          value={`${todayData.summary.sessionCount} คาบ`}
          hint={formatHours(todayData.summary.minutes)}
          icon="calendar"
        />
        <StatCard
          label="รายได้วันนี้"
          value={formatBaht(todayData.summary.revenueSatang)}
          icon="wallet"
          tone="amber"
        />
        <StatCard
          label="คาบเดือนนี้"
          value={`${monthRevenue.sessionCount} คาบ`}
          hint={formatHours(monthRevenue.minutes)}
          icon="calendar"
          tone="sky"
        />
        <StatCard
          label="รายได้เดือนนี้"
          value={formatBaht(monthRevenue.revenueSatang)}
          icon="chart"
        />
      </div>

      <div className="mb-5 grid grid-cols-3 gap-2">
        <Link
          href="/schedules/new"
          className="card flex flex-col items-center gap-1.5 px-2 py-3 text-center transition hover:border-brand-300"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <Icon name="calendar" size={18} />
          </span>
          <span className="text-xs font-bold text-ink-700">ลงตาราง</span>
        </Link>
        <Link
          href="/schedules/new-series"
          className="card flex flex-col items-center gap-1.5 px-2 py-3 text-center transition hover:border-brand-300"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <Icon name="repeat" size={18} />
          </span>
          <span className="text-xs font-bold text-ink-700">ลงคลาส</span>
        </Link>
        <Link
          href="/students"
          className="card flex flex-col items-center gap-1.5 px-2 py-3 text-center transition hover:border-brand-300"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
            <Icon name="users" size={18} />
          </span>
          <span className="text-xs font-bold text-ink-700">นักเรียน</span>
        </Link>
      </div>

      {nextClass ? (
        <Link
          href={`/schedules/${nextClass.id}`}
          className="mb-5 block overflow-hidden rounded-2xl bg-gradient-to-br from-brand-700 via-brand-600 to-brand-500 p-4 text-white shadow-lg shadow-brand-600/20 transition active:scale-[0.99]"
        >
          <div className="flex items-center justify-between">
            <span className="chip bg-white/15 text-[11px] text-white">
              <Icon name="clock" size={12} /> คาบถัดไป
            </span>
            <span className="text-[11px] font-semibold text-white/80">
              {relativeDayLabel(
                formatDateKeyInTimezone(nextClass.startAt, user.timezone),
                today,
              ) ??
                formatDateWeekday(
                  formatDateKeyInTimezone(nextClass.startAt, user.timezone),
                )}
            </span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-3">
            <div>
              <p className="text-xl font-extrabold leading-tight">
                {nextClass.studentName}
              </p>
              <p className="mt-1 text-xs font-medium text-white/80">
                {formatTimeRange(
                  nextClass.startAt,
                  nextClass.endAt,
                  user.timezone,
                )}{" "}
                · {formatHours(nextClass.minutes)}
              </p>
            </div>
            <div className="flex items-center gap-1 text-white/80">
              <span className="text-xs font-semibold">ดูรายละเอียด</span>
              <Icon name="chevron-right" size={18} />
            </div>
          </div>
        </Link>
      ) : null}

      <section className="mb-5">
        <SectionHeading
          title="ตารางวันนี้"
          action={
            <Link
              href={`/schedules?view=day&date=${today}`}
              className="text-xs font-bold text-brand-700"
            >
              ดูทั้งหมด
            </Link>
          }
        />
        {todayData.schedules.length === 0 ? (
          <div className="card flex flex-col items-center px-4 py-8 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
              <Icon name="sparkles" size={22} />
            </span>
            <p className="mt-2 text-sm font-bold">วันนี้ยังไม่มีตารางสอน</p>
            <p className="mt-1 text-xs text-ink-400">
              เพิ่มตารางใช้เวลาไม่ถึง 15 วินาที
            </p>
            <Link href="/schedules/new" className="btn-primary mt-3 px-4 py-2 text-sm">
              <Icon name="plus" size={16} /> เพิ่มตารางวันนี้
            </Link>
          </div>
        ) : (
          <div className="space-y-2.5">
            {todayData.schedules.map((schedule) => (
              <ScheduleCard
                key={schedule.id}
                schedule={schedule}
                timezone={user.timezone}
              />
            ))}
          </div>
        )}
      </section>

      <section className="mb-5">
        <SectionHeading
          title="ปฏิทินการสอน"
          action={
            <Link
              href={`/schedules?view=month&date=${calendarMonth}`}
              className="text-xs font-bold text-brand-700"
            >
              เปิดตาราง
            </Link>
          }
        />
        <MonthCalendar
          month={calendarMonth}
          today={today}
          timezone={user.timezone}
          schedules={calendarData.schedules}
          dayHref={(day) => `/schedules?view=day&date=${day}`}
          monthHref={(monthKey) => `/dashboard?month=${monthKey}`}
        />
      </section>

      <section className="mb-5">
        <SectionHeading
          title="รายได้สัปดาห์นี้"
          action={
            <Link href="/revenue" className="text-xs font-bold text-brand-700">
              ดูรายงาน
            </Link>
          }
        />
        <div className="card p-4">
          <div className="mb-3 flex items-end justify-between">
            <div>
              <p className="text-2xl font-extrabold text-brand-700">
                {formatBaht(weekData.summary.revenueSatang)}
              </p>
              <p className="mt-0.5 text-[11px] text-ink-400">
                {formatDateMedium(weekStart)} – {formatDateMedium(weekEnd)} ·{" "}
                {formatHours(weekData.summary.minutes)}
              </p>
            </div>
            <span className="chip bg-brand-50 text-brand-700">
              {weekData.summary.sessionCount} คาบ
            </span>
          </div>
          <div className="flex h-24 items-end justify-between gap-1.5">
            {weekBars.map((day) => {
              const height =
                day.revenue > 0
                  ? Math.max(8, (day.revenue / maxWeekRevenue) * 100)
                  : 4;
              const isToday = day.date === today;
              return (
                <div key={day.date} className="flex flex-1 flex-col items-center gap-1">
                  <div className="flex h-16 w-full items-end">
                    <div
                      className={`w-full rounded-md transition-all ${
                        day.revenue > 0
                          ? isToday
                            ? "bg-brand-600"
                            : "bg-brand-300"
                          : "bg-ink-100"
                      }`}
                      style={{ height: `${height}%` }}
                    />
                  </div>
                  <span
                    className={`text-[10px] font-semibold ${
                      isToday ? "text-brand-700" : "text-ink-400"
                    }`}
                  >
                    {new Date(`${day.date}T12:00:00Z`).toLocaleDateString(
                      "th-TH",
                      { weekday: "short", timeZone: "UTC" },
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

    </div>
  );
}
