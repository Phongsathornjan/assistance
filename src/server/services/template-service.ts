import { AppError } from "@/lib/errors";
import { getTemplate } from "@/lib/templates/registry";
import type { Feature, TemplateConfig, User } from "@/types";

export function getMyTemplate(user: User): TemplateConfig {
  const config = getTemplate(user.template);
  if (!config) {
    throw new AppError("FORBIDDEN", "ไม่พบ template ของบัญชีนี้");
  }
  return config;
}

export function assertFeature(user: User, feature: Feature): TemplateConfig {
  const config = getMyTemplate(user);
  assertConfigFeature(config, feature);
  return config;
}

export function assertConfigFeature(
  config: TemplateConfig,
  feature: Feature,
): void {
  if (!config.features.includes(feature)) {
    throw new AppError("FEATURE_NOT_ALLOWED", "บัญชีนี้ไม่มีสิทธิ์ใช้งานฟีเจอร์นี้", {
      feature,
    });
  }
}
