import { parseInput } from "@/lib/validation/parse";
import { updateSeriesSchema } from "@/lib/validation/series";
import { handleApi, jsonResponse, readJson } from "@/server/http";
import {
  deleteSeriesForUser,
  getSeriesDetail,
  updateSeriesForUser,
} from "@/server/services/series-service";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  return handleApi(async (user) => {
    const { id } = await context.params;
    return jsonResponse(await getSeriesDetail(user, id));
  });
}

export async function PATCH(request: Request, context: Context) {
  return handleApi(async (user) => {
    const { id } = await context.params;
    const input = parseInput(updateSeriesSchema, await readJson(request));
    return jsonResponse(await updateSeriesForUser(user, id, input));
  });
}

export async function DELETE(_request: Request, context: Context) {
  return handleApi(async (user) => {
    const { id } = await context.params;
    await deleteSeriesForUser(user, id);
    return jsonResponse({ ok: true });
  });
}
