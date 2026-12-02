export const dynamic = "force-dynamic";

const HTML = `<!doctype html>
<html lang="th">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Sindy API — Swagger UI</title>
    <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
    <style>
      body { margin: 0; background: #f4f6f5; font-family: ui-sans-serif, system-ui, sans-serif; }
      .topbar { display: none; }
      .wrap { max-width: 1100px; margin: 0 auto; padding: 16px; }
      .head { display: flex; align-items: center; gap: 10px; margin: 8px 0 16px; }
      .logo { display: flex; height: 38px; width: 38px; align-items: center; justify-content: center; border-radius: 12px; background: #0a8f6d; color: #fff; font-weight: 900; }
      .head h1 { font-size: 18px; margin: 0; }
      .head p { margin: 2px 0 0; color: #5d6b66; font-size: 12px; }
      .swagger-ui .info { margin: 16px 0; }
    </style>
  </head>
  <body>
    <div class="wrap">
      <div class="head">
        <div class="logo">S</div>
        <div>
          <h1>Sindy API</h1>
          <p>OpenAPI 3.1 · ต้องมี session cookie จากหน้าเว็บก่อนเรียก endpoint ที่ต้องล็อกอิน</p>
        </div>
      </div>
      <div id="swagger"></div>
    </div>
    <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
    <script>
      window.ui = SwaggerUIBundle({
        url: "/api/openapi",
        dom_id: "#swagger",
        deepLinking: true,
        persistAuthorization: true,
        tryItOutEnabled: true,
        displayRequestDuration: true,
      });
    </script>
  </body>
</html>`;

export async function GET() {
  return new Response(HTML, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
