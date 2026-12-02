import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Icon } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import { ScheduleForm } from "@/components/schedule-form";
import {
  formatDateKeyInTimezone,
  formatTimeInTimezone,
  todayInTimezone,
} from "@/lib/datetime";
import { isAppError } from "@/lib/errors";
import { requirePageUser } from "@/server/auth/page-auth";
import { listStudents } from "@/server/repositories/student-repository";
import { getScheduleDetail } from "@/server/services/schedule-service";

export const metadata: Metadata = { title: "แก้ไขตารางสอน" };
export const dynamic = "force-dynamic";

export default async function EditSchedulePage({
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

  if (schedule.status === "cancelled") {
    redirect(`/schedules/${schedule.id}`);
  }

  const today = todayInTimezone(user.timezone);
  const students = await listStudents(user.id);
  const priceType =
    schedule.priceType === "per_session" ? "per_session" : "per_hour";

  return (
    <div className="animate-rise">
      <Link
        href={`/schedules/${schedule.id}`}
        className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-ink-400"
      >
        <Icon name="chevron-left" size={15} /> กลับไปรายละเอียด
      </Link>
      <PageHeader
        eyebrow="แก้ไขตาราง"
        title={schedule.studentName}
        description="แก้วันเวลา ราคา หรือหมายเหตุ แล้วบันทึก"
      />
      <ScheduleForm
        mode="edit"
        scheduleId={schedule.id}
        students={students.map((student) => ({
          id: student.id,
          name: student.name,
        }))}
        initial={{
          studentId: schedule.studentId,
          date: formatDateKeyInTimezone(schedule.startAt, user.timezone),
          startTime: formatTimeInTimezone(schedule.startAt, user.timezone),
          endTime: formatTimeInTimezone(schedule.endAt, user.timezone),
          priceType,
          priceAmountSatang: schedule.priceAmountSatang,
          note: schedule.note,
        }}
        today={today}
      />
    </div>
  );
}
