import { describe, expect, it } from "vitest";
import {
  tutorTemplate,
  hasFeature,
} from "@/lib/templates/registry";
import {
  assertConfigFeature,
  assertFeature,
  getMyTemplate,
} from "@/server/services/template-service";
import type { TemplateKey } from "@/types";
import { errorCode, makeDb, makeUser } from "@/test/helpers";

describe("template guard", () => {
  it("tutor ได้ config ที่มีทุก feature", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const config = getMyTemplate(user);
    expect(config.key).toBe("tutor");
    expect(config.features).toContain("schedule.series");
    expect(assertFeature(user, "revenue.view").key).toBe("tutor");
  });

  it("template ที่ไม่รู้จัก → FORBIDDEN", async () => {
    const db = makeDb();
    const user = await makeUser(db);
    const unknown = { ...user, template: "barber" as unknown as TemplateKey };
    expect(
      await errorCode(async () => getMyTemplate(unknown)),
    ).toBe("FORBIDDEN");
  });

  it("feature ที่ไม่มีใน template → FEATURE_NOT_ALLOWED", async () => {
    const restricted = {
      ...tutorTemplate,
      features: tutorTemplate.features.filter(
        (feature) => feature !== "revenue.view",
      ),
    };
    expect(hasFeature(restricted, "revenue.view")).toBe(false);
    expect(
      await errorCode(async () => assertConfigFeature(restricted, "revenue.view")),
    ).toBe("FEATURE_NOT_ALLOWED");
  });
});
