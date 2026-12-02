import type { Feature, TemplateConfig, TemplateKey } from "@/types";

export const tutorTemplate: TemplateConfig = {
  key: "tutor",
  name: "Tutor",
  description: "ครูสอนพิเศษ — จัดตารางสอนและดูรายได้",
  features: [
    "schedule.create",
    "schedule.view",
    "schedule.edit",
    "schedule.cancel",
    "schedule.series",
    "revenue.view",
  ],
  menus: [
    { label: "ตารางสอน", href: "/schedules", feature: "schedule.view" },
    { label: "รายได้", href: "/revenue", feature: "revenue.view" },
    { label: "นักเรียน", href: "/students", feature: "schedule.create" },
  ],
  routes: ["/schedules", "/revenue", "/students"],
};

export const templates: Record<TemplateKey, TemplateConfig> = {
  tutor: tutorTemplate,
};

export function isTemplateKey(value: string): value is TemplateKey {
  return Object.prototype.hasOwnProperty.call(templates, value);
}

export function getTemplate(key: string): TemplateConfig | null {
  return isTemplateKey(key) ? templates[key] : null;
}

export function hasFeature(config: TemplateConfig, feature: Feature): boolean {
  return config.features.includes(feature);
}
