import { endOfMonth, startOfMonth, todayInTimezone } from "@/lib/datetime";
import { parseInput } from "@/lib/validation/parse";
import { revenueQuerySchema } from "@/lib/validation/schedule";
import { handleApi, jsonResponse } from "@/server/http";
import { getRevenueSummary } from "@/server/services/revenue-service";
import { assertFeature } from "@/server/services/template-service";

export async function GET(request: Request) {
  return handleApi(async (user) => {
    assertFeature(user, "revenue.view");
    const url = new URL(request.url);
    const today = todayInTimezone(user.timezone);
    const from = url.searchParams.get("from") || startOfMonth(today);
    const to = url.searchParams.get("to") || endOfMonth(today);
    const query = parseInput(revenueQuerySchema, {
      from,
      to,
      studentId: url.searchParams.get("studentId") || undefined,
    });
    const summary = await getRevenueSummary(
      user.id,
      { from: query.from!, to: query.to!, studentId: query.studentId },
      user.timezone,
    );
    return jsonResponse(summary);
  });
}
