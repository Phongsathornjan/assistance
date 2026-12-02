import { parseInput } from "@/lib/validation/parse";
import { updateStudentSchema } from "@/lib/validation/student";
import { handleApi, jsonResponse, readJson } from "@/server/http";
import {
  deleteStudentForUser,
  updateStudentForUser,
} from "@/server/services/student-service";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  return handleApi(async (user) => {
    const { id } = await context.params;
    const input = parseInput(updateStudentSchema, await readJson(request));
    const student = await updateStudentForUser(user, id, input);
    return jsonResponse(student);
  });
}

export async function DELETE(_request: Request, context: Context) {
  return handleApi(async (user) => {
    const { id } = await context.params;
    await deleteStudentForUser(user, id);
    return jsonResponse({ ok: true });
  });
}
