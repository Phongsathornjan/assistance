import { handleApi, jsonResponse } from "@/server/http";
import { getPricePrefill } from "@/server/services/prefill-service";

export async function GET(request: Request) {
  return handleApi(async (user) => {
    const url = new URL(request.url);
    const studentId = url.searchParams.get("studentId") || undefined;
    return jsonResponse(await getPricePrefill(user, studentId));
  });
}
