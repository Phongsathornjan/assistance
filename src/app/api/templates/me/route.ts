import { handleApi, jsonResponse } from "@/server/http";
import { getMyTemplate } from "@/server/services/template-service";

export async function GET() {
  return handleApi((user) => {
    const template = getMyTemplate(user);
    return jsonResponse({
      user: {
        id: user.id,
        displayName: user.displayName,
        timezone: user.timezone,
      },
      template,
    });
  });
}
