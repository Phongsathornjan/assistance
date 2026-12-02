import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { StudentManager } from "@/components/student-manager";
import { formatBaht } from "@/lib/money";
import { requirePageUser } from "@/server/auth/page-auth";
import { listStudentsWithStats } from "@/server/services/student-service";

export const metadata: Metadata = { title: "นักเรียน" };
export const dynamic = "force-dynamic";

export default async function StudentsPage() {
  const user = await requirePageUser();
  const students = await listStudentsWithStats(user);

  const totalSessions = students.reduce(
    (sum, student) => sum + student.sessionCount,
    0,
  );
  const totalRevenue = students.reduce(
    (sum, student) => sum + student.revenueSatang,
    0,
  );

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="นักเรียน"
        title={`นักเรียน ${students.length} คน`}
        description={`${totalSessions} คาบ · ${formatBaht(totalRevenue)} (ไม่นับที่ยกเลิก)`}
      />
      <StudentManager students={students} />
    </div>
  );
}
