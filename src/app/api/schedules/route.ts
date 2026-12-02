import {
  createScheduleSchema,
  scheduleListQuerySchema,
} from "@/lib/validation/schedule";
import { parseInput } from "@/lib/validation/parse";
import { handleApi, jsonResponse, readJson } from "@/server/http";
import {
  createScheduleForUser,
  listSchedulesForUser,
} from "@/server/services/schedule-service";

export async function GET(request: Request) {
  return handleApi(async (user) => {
    const url = new URL(request.url);
    const query = parseInput(scheduleListQuerySchema, {
      from: url.searchParams.get("from") || undefined,
      to: url.searchParams.get("to") || undefined,
      studentId: url.searchParams.get("studentId") || undefined,
      status: url.searchParams.get("status") || undefined,
    });
    return jsonResponse(await listSchedulesForUser(user, query));
  });
}

export async function POST(request: Request) {
  return handleApi(async (user) => {
    const input = parseInput(createScheduleSchema, await readJson(request));
    const schedule = await createScheduleForUser(user, input);
    return jsonResponse(schedule, 201);
  });
}
