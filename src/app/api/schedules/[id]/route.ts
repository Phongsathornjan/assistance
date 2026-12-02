import { parseInput } from "@/lib/validation/parse";
import { updateScheduleSchema } from "@/lib/validation/schedule";
import { handleApi, jsonResponse, readJson } from "@/server/http";
import {
  deleteScheduleForUser,
  getScheduleDetail,
  updateScheduleForUser,
} from "@/server/services/schedule-service";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  return handleApi(async (user) => {
    const { id } = await context.params;
    return jsonResponse(await getScheduleDetail(user, id));
  });
}

export async function PATCH(request: Request, context: Context) {
  return handleApi(async (user) => {
    const { id } = await context.params;
    const input = parseInput(updateScheduleSchema, await readJson(request));
    return jsonResponse(await updateScheduleForUser(user, id, input));
  });
}

export async function DELETE(_request: Request, context: Context) {
  return handleApi(async (user) => {
    const { id } = await context.params;
    await deleteScheduleForUser(user, id);
    return jsonResponse({ ok: true });
  });
}
