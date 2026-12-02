import { parseInput } from "@/lib/validation/parse";
import { meSettingsSchema } from "@/lib/validation/student";
import { handleApi, jsonResponse, readJson } from "@/server/http";
import {
  updateUser,
} from "@/server/repositories/user-repository";
import { getDb } from "@/server/db/schema";

export async function GET() {
  return handleApi((user) => jsonResponse({ user }));
}

export async function PATCH(request: Request) {
  return handleApi(async (user) => {
    const input = parseInput(meSettingsSchema, await readJson(request));
    const updated = await updateUser(
      user.id,
      {
        displayName: input.displayName,
        defaultPriceType: input.defaultPriceType,
        defaultPriceAmountSatang: input.defaultPriceAmountSatang,
      },
      getDb(),
    );
    return jsonResponse({ user: updated });
  });
}
