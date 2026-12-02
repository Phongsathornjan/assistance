import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import { SeriesForm } from "@/components/series-form";
import { isAppError } from "@/lib/errors";
import { requirePageUser } from "@/server/auth/page-auth";
import { listStudents } from "@/server/repositories/student-repository";
import { getSeriesDetail } from "@/server/services/series-service";

export const metadata: Metadata = { title: "แก้ไขคลาส" };
export const dynamic = "force-dynamic";

export default async function EditSeriesPage({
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

  const { series } = detail;
  const students = await listStudents(user.id);

  return (
    <div className="animate-rise">
      <Link
        href={`/series/${series.id}`}
        className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-ink-400"
      >
        <Icon name="chevron-left" size={15} /> กลับไปรายละเอียดคลาส
      </Link>
      <PageHeader
        eyebrow="แก้ไขทั้งคลาส"
        title={series.title}
        description="ระบบจะสร้างตารางใหม่ทั้งชุด และคงสถานะยกเลิกของครั้งที่เวลาไม่เปลี่ยน"
      />
      <SeriesForm
        mode="edit"
        seriesId={series.id}
        students={students.map((student) => ({
          id: student.id,
          name: student.name,
        }))}
        initial={{
          studentId: series.studentId,
          title: series.title,
          weekday: series.weekday,
          startDate: series.startDate,
          endDate: series.endDate,
          startTime: series.startTime,
          endTime: series.endTime,
          priceType: series.priceType === "package" ? "package" : "per_hour",
          priceAmountSatang: series.priceAmountSatang,
        }}
      />
    </div>
  );
}
