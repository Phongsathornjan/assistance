import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import { ScheduleForm } from "@/components/schedule-form";
import { todayInTimezone } from "@/lib/datetime";
import { requirePageUser } from "@/server/auth/page-auth";
import { listStudents } from "@/server/repositories/student-repository";

export const metadata: Metadata = { title: "เพิ่มตารางสอน" };
export const dynamic = "force-dynamic";

export default async function NewSchedulePage({
  searchParams,
}: {
  searchParams: Promise<{ studentId?: string; date?: string }>;
}) {
  const user = await requirePageUser();
  const params = await searchParams;
  const today = todayInTimezone(user.timezone);
  const students = await listStudents(user.id);

  return (
    <div className="animate-rise">
      <Link
        href="/schedules"
        className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-ink-400"
      >
        <Icon name="chevron-left" size={15} /> กลับไปตารางสอน
      </Link>
      <PageHeader
        eyebrow="ตารางเดี่ยว"
        title="ลงตารางสอน"
        description="เลือกนักเรียน ใส่เวลาและราคา แล้วบันทึกได้ทันที"
        action={
          <Link
            href="/schedules/new-series"
            className="chip shrink-0 border border-ink-200 bg-white text-ink-500"
          >
            <Icon name="repeat" size={13} /> ลงคลาส
          </Link>
        }
      />
      <ScheduleForm
        mode="create"
        students={students.map((student) => ({
          id: student.id,
          name: student.name,
        }))}
        initial={{
          studentId: params.studentId ?? "",
          date:
            params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
              ? params.date
              : today,
          startTime: "17:00",
          endTime: "18:30",
          priceType:
            user.defaultPriceType === "per_session" ? "per_session" : "per_hour",
          priceAmountSatang: user.defaultPriceAmountSatang ?? 0,
          note: "",
        }}
        today={today}
      />
    </div>
  );
}
