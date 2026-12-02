import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { PageHeader } from "@/components/ui";
import { SeriesForm } from "@/components/series-form";
import { addDays, todayInTimezone, weekdayOf } from "@/lib/datetime";
import { requirePageUser } from "@/server/auth/page-auth";
import { listStudents } from "@/server/repositories/student-repository";

export const metadata: Metadata = { title: "สร้างคลาสต่อเนื่อง" };
export const dynamic = "force-dynamic";

export default async function NewSeriesPage({
  searchParams,
}: {
  searchParams: Promise<{ studentId?: string }>;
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
        eyebrow="คลาสต่อเนื่อง"
        title="สร้างคลาส / Series"
        description="เลือกวันในสัปดาห์และช่วงวันที่ ระบบสร้างตารางให้ทุกครั้ง"
        action={
          <Link
            href="/schedules/new"
            className="chip shrink-0 border border-ink-200 bg-white text-ink-500"
          >
            <Icon name="calendar" size={13} /> ลงเดี่ยว
          </Link>
        }
      />
      <SeriesForm
        mode="create"
        students={students.map((student) => ({
          id: student.id,
          name: student.name,
        }))}
        initial={{
          studentId: params.studentId ?? "",
          title: "",
          weekday: weekdayOf(today),
          startDate: today,
          endDate: addDays(today, 55),
          startTime: "16:00",
          endTime: "17:30",
          priceType: "per_hour",
          priceAmountSatang: 0,
        }}
      />
    </div>
  );
}
