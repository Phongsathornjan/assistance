import { parseInput } from "@/lib/validation/parse";
import { createSeriesSchema } from "@/lib/validation/series";
import { handleApi, jsonResponse, readJson } from "@/server/http";
import { createSeriesForUser } from "@/server/services/series-service";

export async function POST(request: Request) {
  return handleApi(async (user) => {
    const input = parseInput(createSeriesSchema, await readJson(request));
    const detail = await createSeriesForUser(user, input);
    return jsonResponse(detail, 201);
  });
}
