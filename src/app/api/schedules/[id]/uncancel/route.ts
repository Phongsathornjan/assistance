import { handleApi, jsonResponse } from "@/server/http";
import { uncancelScheduleForUser } from "@/server/services/schedule-service";

type Context = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: Context) {
  return handleApi(async (user) => {
    const { id } = await context.params;
    return jsonResponse(await uncancelScheduleForUser(user, id));
  });
}
