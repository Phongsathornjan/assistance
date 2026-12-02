import { parseInput } from "@/lib/validation/parse";
import { cancelScheduleSchema } from "@/lib/validation/schedule";
import { handleApi, jsonResponse } from "@/server/http";
import { cancelScheduleForUser } from "@/server/services/schedule-service";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  return handleApi(async (user) => {
    const { id } = await context.params;
    const text = await request.text();
    let body: unknown = {};
    if (text.trim()) {
      try {
        body = JSON.parse(text);
      } catch {
        body = {};
      }
    }
    const input = parseInput(cancelScheduleSchema, body);
    const schedule = await cancelScheduleForUser(user, id, input.reason);
    return jsonResponse(schedule);
  });
}
