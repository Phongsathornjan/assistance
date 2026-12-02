import { readFile } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const file = await readFile(
      path.join(process.cwd(), "docs", "openapi.yaml"),
      "utf8",
    );
    return new Response(file, {
      headers: {
        "content-type": "application/yaml; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  } catch {
    return new Response("openapi.yaml not found", { status: 404 });
  }
}
