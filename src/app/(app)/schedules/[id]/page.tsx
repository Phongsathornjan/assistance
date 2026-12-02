import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { ScheduleActions } from "@/components/schedule-actions";
import { PageHeader, StatusBadge } from "@/components/ui";
import {
  formatDateHeading,
  formatDateKeyInTimezone,
  formatHours,
  formatTimeRange,
} from "@/lib/datetime";
import { formatBaht } from "@/lib/money";
import { isAppError } from "@/lib/errors";
import { requirePageUser } from "@/server/auth/page-auth";
import { getScheduleDetail } from "@/server/services/schedule-service";

export const metadata: Metadata = { title: "รายละเอียดตาราง" };
export const dynamic = "force-dynamic";

const PRICE_TYPE_LABEL = {
  per_hour: "ต่อชั่วโมง",
  per_session: "ต่อครั้ง",
  package: "เหมาคลาส",
} as const;

export default async function ScheduleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageUser();
  const { id } = await params;

  let schedule;
  try {
    schedule = await getScheduleDetail(user, id);
  } catch (error) {
    if (isAppError(error) && error.code === "NOT_FOUND") notFound();
    throw error;
  }

  const dateKey = formatDateKeyInTimezone(schedule.startAt, user.timezone);
  const cancelled = schedule.status === "cancelled";

  return (
    <div className="animate-rise">
      <Link
        href={`/schedules?view=day&date=${dateKey}`}
        className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-ink-400"
      >
        <Icon name="chevron-left" size={15} /> กลับไปตารางสอน
      </Link>
      <PageHeader
        eyebrow={PRICE_TYPE_LABEL[schedule.priceType]}
        title={schedule.studentName}
        description={`${formatDateHeading(dateKey)} · ${formatTimeRange(
          schedule.startAt,
          schedule.endAt,
          user.timezone,
        )}`}
        action={<StatusBadge status={schedule.status} />}
      />

      <section className="card mb-3 overflow-hidden">
        <div className="bg-gradient-to-br from-brand-700 to-brand-500 px-5 py-4 text-white">
          <p className="text-[11px] font-semibold text-white/70">
            รายได้ของคาบนี้
          </p>
          <p className="mt-0.5 text-3xl font-extrabold tracking-tight">
            {cancelled ? "—" : formatBaht(schedule.revenueSatang)}
          </p>
          <p className="mt-1 text-[11px] text-white/75">
            {cancelled
              ? "ตารางนี้ถูกยกเลิก จึงไม่ถูกนับในรายได้"
              : `${formatHours(schedule.minutes)} · ${PRICE_TYPE_LABEL[schedule.priceType]}`}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4 p-4">
          <div>
            <p className="text-[11px] text-ink-400">วันที่</p>
            <p className="mt-0.5 text-sm font-bold">{formatDateHeading(dateKey)}</p>
          </div>
          <div>
            <p className="text-[11px] text-ink-400">เวลา</p>
            <p className="mt-0.5 text-sm font-bold">
              {formatTimeRange(schedule.startAt, schedule.endAt, user.timezone)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-ink-400">ระยะเวลา</p>
            <p className="mt-0.5 text-sm font-bold">
              {formatHours(schedule.minutes)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-ink-400">ราคาที่ตั้งไว้</p>
            <p className="mt-0.5 text-sm font-bold">
              {formatBaht(schedule.priceAmountSatang)}
              {schedule.priceType === "per_hour" ? " / ชม." : " / ครั้ง"}
            </p>
          </div>
          {schedule.seriesId ? (
            <div className="col-span-2">
              <p className="text-[11px] text-ink-400">อยู่ในคลาส</p>
              <Link
                href={`/series/${schedule.seriesId}`}
                className="mt-0.5 inline-flex items-center gap-1 text-sm font-bold text-brand-700"
              >
                <Icon name="repeat" size={14} />
                {schedule.seriesTitle ?? "คลาสต่อเนื่อง"}
              </Link>
            </div>
          ) : null}
          {schedule.note ? (
            <div className="col-span-2">
              <p className="text-[11px] text-ink-400">หมายเหตุ</p>
              <p className="mt-0.5 whitespace-pre-wrap text-sm text-ink-700">
                {schedule.note}
              </p>
            </div>
          ) : null}
          {cancelled && schedule.cancelledAt ? (
            <div className="col-span-2 rounded-xl bg-rose-50 px-3 py-2 text-[11px] text-rose-700">
              ยกเลิกเมื่อ{" "}
              {new Date(schedule.cancelledAt).toLocaleString("th-TH", {
                timeZone: user.timezone,
                dateStyle: "medium",
                timeStyle: "short",
              })}
              {schedule.cancelReason ? ` · ${schedule.cancelReason}` : ""}
            </div>
          ) : null}
        </div>
      </section>

      {!cancelled ? (
        <Link
          href={`/schedules/${schedule.id}/edit`}
          className="btn-secondary mb-3 w-full"
        >
          <Icon name="edit" size={17} /> แก้ไขเวลา / ราคา
        </Link>
      ) : (
        <p className="mb-3 rounded-xl bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-800">
          ตารางที่ยกเลิกแล้วแก้เวลา/ราคาไม่ได้ กรุณากด “เลิกยกเลิก” ก่อนแก้ไข
        </p>
      )}

      <ScheduleActions
        scheduleId={schedule.id}
        status={schedule.status}
        variant="detail"
        redirectAfterDelete="/schedules"
      />
    </div>
  );
}
