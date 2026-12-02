import Link from "next/link";
import type { Metadata } from "next";
import { Icon } from "@/components/icons";
import { MonthCalendar } from "@/components/month-calendar";
import { ScheduleCard } from "@/components/schedule-card";
import { EmptyState, PageHeader } from "@/components/ui";
import {
  addDays,
  addMonths,
  calendarGrid,
  endOfMonth,
  endOfWeek,
  formatDateKeyInTimezone,
  formatDateMedium,
  formatDateShort,
  formatDateWeekday,
  formatHours,
  formatMonthHeading,
  isDateString,
  relativeDayLabel,
  startOfMonth,
  startOfWeek,
  todayInTimezone,
} from "@/lib/datetime";
import { formatBaht } from "@/lib/money";
import { requirePageUser } from "@/server/auth/page-auth";
import { listStudents } from "@/server/repositories/student-repository";
import { listSchedulesForUser } from "@/server/services/schedule-service";

export const metadata: Metadata = { title: "ตารางสอน" };
export const dynamic = "force-dynamic";

type ViewMode = "day" | "week" | "month" | "calendar";

const VIEW_LABELS: Record<ViewMode, string> = {
  day: "วัน",
  week: "สัปดาห์",
  month: "เดือน",
  calendar: "ปฏิทิน",
};

function resolveRange(view: ViewMode, date: string) {
  if (view === "calendar") {
    return { from: startOfMonth(date), to: endOfMonth(date) };
  }
  if (view === "week") {
    return { from: startOfWeek(date), to: endOfWeek(date) };
  }
  if (view === "month") {
    return { from: startOfMonth(date), to: endOfMonth(date) };
  }
  return { from: date, to: date };
}

function shiftDate(view: ViewMode, date: string, direction: 1 | -1): string {
  if (view === "week") return addDays(date, direction * 7);
  if (view === "month") return addMonths(date, direction);
  if (view === "calendar") return addMonths(date, direction);
  return addDays(date, direction);
}

export default async function SchedulesPage({
  searchParams,
}: {
  searchParams: Promise<{
    view?: string;
    date?: string;
    studentId?: string;
  }>;
}) {
  const user = await requirePageUser();
  const params = await searchParams;
  const today = todayInTimezone(user.timezone);
  const view: ViewMode =
    params.view === "week" ||
    params.view === "month" ||
    params.view === "calendar"
      ? params.view
      : "day";
  const date =
    params.date && isDateString(params.date) ? params.date : today;
  const studentId = params.studentId || undefined;

  const range = resolveRange(view, date);
  const data = await listSchedulesForUser(user, {
    from: range.from,
    to: range.to,
    studentId,
  });
  const calendarRange = view === "calendar" ? calendarGrid(date) : null;
  const calendarData = calendarRange
    ? await listSchedulesForUser(user, {
        from: calendarRange.from,
        to: calendarRange.to,
        studentId,
      })
    : null;
  const students = await listStudents(user.id, undefined);

  const grouped = new Map<string, typeof data.schedules>();
  for (const schedule of data.schedules) {
    const key = formatDateKeyInTimezone(schedule.startAt, user.timezone);
    const list = grouped.get(key) ?? [];
    list.push(schedule);
    grouped.set(key, list);
  }

  const buildHref = (overrides: {
    view?: ViewMode;
    date?: string;
    studentId?: string | null;
  }) => {
    const search = new URLSearchParams();
    search.set("view", overrides.view ?? view);
    search.set("date", overrides.date ?? date);
    const nextStudent =
      overrides.studentId === null ? undefined : overrides.studentId ?? studentId;
    if (nextStudent) search.set("studentId", nextStudent);
    return `/schedules?${search.toString()}`;
  };

  const rangeLabel =
    view === "day"
      ? relativeDayLabel(date, today) ?? formatDateWeekday(date)
      : view === "week"
        ? `${formatDateMedium(range.from)} – ${formatDateShort(range.to)}`
        : formatMonthHeading(date);

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="ตารางสอน"
        title="ตารางของคุณ"
        description="ดูรายวัน สัปดาห์ เดือน หรือปฏิทิน และยกเลิกได้ทันที"
        action={
          <Link
            href="/schedules/new"
            className="btn-primary shrink-0 px-3 py-2 text-sm"
          >
            <Icon name="plus" size={16} /> เพิ่ม
          </Link>
        }
      />

      <div className="mb-3 flex rounded-xl bg-ink-100/80 p-1">
        {(Object.keys(VIEW_LABELS) as ViewMode[]).map((mode) => (
          <Link
            key={mode}
            href={buildHref({ view: mode, date: today })}
            className={`flex-1 rounded-lg py-2 text-center text-xs font-bold transition ${
              view === mode
                ? "bg-white text-ink-900 shadow-sm"
                : "text-ink-500"
            }`}
          >
            {VIEW_LABELS[mode]}
          </Link>
        ))}
      </div>

      <div className="mb-3 flex items-center justify-between gap-2">
        <Link
          href={buildHref({ date: shiftDate(view, date, -1) })}
          aria-label="ก่อนหน้า"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-ink-200 bg-white text-ink-500"
        >
          <Icon name="chevron-left" size={18} />
        </Link>
        <div className="text-center">
          <p className="text-sm font-extrabold">{rangeLabel}</p>
          <p className="text-[11px] text-ink-400">
            {data.summary.sessionCount} คาบ · {formatHours(data.summary.minutes)}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {date !== today ? (
            <Link
              href={buildHref({ date: today })}
              className="rounded-full border border-ink-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-ink-500"
            >
              วันนี้
            </Link>
          ) : null}
          <Link
            href={buildHref({ date: shiftDate(view, date, 1) })}
            aria-label="ถัดไป"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-ink-200 bg-white text-ink-500"
          >
            <Icon name="chevron-right" size={18} />
          </Link>
        </div>
      </div>

      <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
        <Link
          href={buildHref({ studentId: null })}
          className={`chip shrink-0 border ${
            !studentId
              ? "border-brand-600 bg-brand-600 text-white"
              : "border-ink-200 bg-white text-ink-500"
          }`}
        >
          ทุกคน
        </Link>
        {students.map((student) => (
          <Link
            key={student.id}
            href={buildHref({ studentId: student.id })}
            className={`chip shrink-0 border ${
              studentId === student.id
                ? "border-brand-600 bg-brand-600 text-white"
                : "border-ink-200 bg-white text-ink-500"
            }`}
          >
            {student.name}
          </Link>
        ))}
      </div>

      <div className="mb-4 grid grid-cols-3 gap-2">
        <div className="card px-3 py-2.5 text-center">
          <p className="text-[10px] font-semibold text-ink-400">รายได้รวม</p>
          <p className="mt-0.5 text-sm font-extrabold text-brand-700">
            {formatBaht(data.summary.revenueSatang)}
          </p>
        </div>
        <div className="card px-3 py-2.5 text-center">
          <p className="text-[10px] font-semibold text-ink-400">ชั่วโมงรวม</p>
          <p className="mt-0.5 text-sm font-extrabold">
            {formatHours(data.summary.minutes)}
          </p>
        </div>
        <div className="card px-3 py-2.5 text-center">
          <p className="text-[10px] font-semibold text-ink-400">ยกเลิก</p>
          <p className="mt-0.5 text-sm font-extrabold text-rose-600">
            {data.summary.cancelledCount} คาบ
          </p>
        </div>
      </div>

      {view === "calendar" && calendarData ? (
        <MonthCalendar
          month={date}
          today={today}
          timezone={user.timezone}
          schedules={calendarData.schedules}
          dayHref={(day) => buildHref({ view: "day", date: day })}
          monthHref={(monthKey) =>
            buildHref({ view: "calendar", date: `${monthKey}-01` })
          }
          showHeader={false}
        />
      ) : data.schedules.length === 0 ? (
        <EmptyState
          icon="calendar"
          title="ไม่มีตารางในช่วงนี้"
          description="เพิ่มตารางสอนหรือสร้างคลาสต่อเนื่องได้เลย"
          action={{ label: "+ เพิ่มตารางสอน", href: "/schedules/new" }}
        />
      ) : view === "day" ? (
        <div className="space-y-2.5">
          {data.schedules.map((schedule) => (
            <ScheduleCard
              key={schedule.id}
              schedule={schedule}
              timezone={user.timezone}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-5">
          {[...grouped.entries()].map(([day, items]) => {
            const active = items.filter((item) => item.status === "scheduled");
            const revenue = active.reduce(
              (sum, item) => sum + item.revenueSatang,
              0,
            );
            return (
              <section key={day}>
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-baseline gap-2">
                    <h2 className="text-[13px] font-extrabold">
                      {relativeDayLabel(day, today) ?? formatDateWeekday(day)}
                    </h2>
                    <span className="text-[11px] text-ink-400">
                      {items.length} คาบ
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-brand-700">
                    {formatBaht(revenue)}
                  </span>
                </div>
                <div className="space-y-2">
                  {items.map((schedule) => (
                    <ScheduleCard
                      key={schedule.id}
                      schedule={schedule}
                      timezone={user.timezone}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
