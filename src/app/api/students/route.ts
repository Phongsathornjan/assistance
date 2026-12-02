import { parseInput } from "@/lib/validation/parse";
import { studentSchema } from "@/lib/validation/student";
import { handleApi, jsonResponse, readJson } from "@/server/http";
import {
  createStudentForUser,
  listStudentsWithStats,
} from "@/server/services/student-service";

export async function GET() {
  return handleApi(async (user) =>
    jsonResponse({ students: await listStudentsWithStats(user) }),
  );
}

export async function POST(request: Request) {
  return handleApi(async (user) => {
    const input = parseInput(studentSchema, await readJson(request));
    const student = await createStudentForUser(user, input);
    return jsonResponse(student, 201);
  });
}
