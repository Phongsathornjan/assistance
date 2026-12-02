import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { ScheduleCard } from "@/components/schedule-card";
import { SeriesActions } from "@/components/series-actions";
import { PageHeader, StatCard } from "@/components/ui";
import {
  formatDateMedium,
  formatHours,
  weekdayFull,
} from "@/lib/datetime";
import { formatBaht } from "@/lib/money";
import { isAppError } from "@/lib/errors";
import { requirePageUser } from "@/server/auth/page-auth";
import { getSeriesDetail } from "@/server/services/series-service";

export const metadata: Metadata = { title: "รายละเอียดคลาส" };
export const dynamic = "force-dynamic";

export default async function SeriesDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageUser();
  const { id } = await params;

  let detail;
  try {
    detail = await getSeriesDetail(user, id);
  } catch (error) {
    if (isAppError(error) && error.code === "NOT_FOUND") notFound();
    throw error;
  }

  const { series, occurrences } = detail;
  const cancelled = occurrences.filter((item) => item.status === "cancelled");
  const activeRevenue = occurrences
    .filter((item) => item.status === "scheduled")
    .reduce((sum, item) => sum + item.revenueSatang, 0);
  const activeMinutes = occurrences
    .filter((item) => item.status === "scheduled")
    .reduce((sum, item) => sum + item.minutes, 0);

  return (
    <div className="animate-rise">
      <Link
        href="/schedules"
        className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-ink-400"
      >
        <Icon name="chevron-left" size={15} /> กลับไปตารางสอน
      </Link>
      <PageHeader
        eyebrow="คลาสต่อเนื่อง"
        title={series.title}
        description={`${weekdayFull(series.weekday)} · ${series.startTime}–${series.endTime} · ${formatDateMedium(
          series.startDate,
        )} – ${formatDateMedium(series.endDate)}`}
        action={
          <Link
            href={`/series/${series.id}/edit`}
            className="btn-secondary shrink-0 px-3 py-2 text-sm"
          >
            <Icon name="edit" size={15} /> แก้ไข
          </Link>
        }
      />

      <div className="mb-3 grid grid-cols-3 gap-2">
        <StatCard
          label="ครั้งทั้งหมด"
          value={`${series.occurrenceCount} ครั้ง`}
          hint={`ยกเลิก ${cancelled.length}`}
          icon="repeat"
        />
        <StatCard
          label="รายได้คงเหลือ"
          value={formatBaht(activeRevenue)}
          hint={formatHours(activeMinutes)}
          icon="wallet"
          tone="amber"
        />
        <StatCard
          label="ราคาต่อชั่วโมง"
          value={formatBaht(series.pricePerHourSatang)}
          hint={
            series.priceType === "package" ? "คำนวณจากเหมา" : "ต่อชั่วโมง"
          }
          icon="chart"
          tone="sky"
        />
      </div>

      <section className="card mb-4 p-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-[11px] text-ink-400">นักเรียน</p>
            <p className="mt-0.5 text-sm font-bold">{series.studentName}</p>
          </div>
          <div>
            <p className="text-[11px] text-ink-400">รูปแบบราคา</p>
            <p className="mt-0.5 text-sm font-bold">
              {series.priceType === "package" ? "เหมาทั้งคลาส" : "ต่อชั่วโมง"}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-ink-400">ราคาที่ตั้งไว้</p>
            <p className="mt-0.5 text-sm font-bold">
              {formatBaht(series.priceAmountSatang)}
              {series.priceType === "per_hour" ? " / ชม." : " / คลาส"}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-ink-400">ชั่วโมงต่อครั้ง</p>
            <p className="mt-0.5 text-sm font-bold">
              {formatHours(series.hoursPerSession * 60)}
            </p>
          </div>
        </div>
        {series.priceType === "package" ? (
          <p className="mt-3 rounded-xl bg-brand-50 px-3 py-2 text-[11px] leading-relaxed text-brand-800">
            ราคาเหมาถูกกระจายให้แต่ละครั้งโดยยอดรวมยังเท่ากับ{" "}
            {formatBaht(series.priceAmountSatang)} เป๊ะ
            และการยกเลิกครั้งใดครั้งหนึ่งจะไม่เปลี่ยนราคาของครั้งอื่น
          </p>
        ) : null}
      </section>

      <div className="mb-2 flex items-center justify-between">
        <h2 className="section-title">ตารางทุกครั้ง ({occurrences.length})</h2>
        <span className="text-[11px] text-ink-400">
          ยกเลิก {cancelled.length} ครั้ง
        </span>
      </div>
      <div className="mb-5 space-y-2.5">
        {occurrences.map((occurrence) => (
          <ScheduleCard
            key={occurrence.id}
            schedule={occurrence}
            timezone={user.timezone}
          />
        ))}
      </div>

      <SeriesActions seriesId={series.id} />
      <p className="mt-2 text-center text-[11px] text-ink-400">
        การลบคลาสจะลบตารางทุกครั้งอย่างถาวร
      </p>
    </div>
  );
}
