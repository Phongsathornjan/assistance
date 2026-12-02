import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex items-start justify-between gap-3">
      <div>
        {eyebrow ? (
          <p className="mb-1 text-xs font-bold uppercase tracking-wider text-brand-600">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-[22px] font-extrabold leading-tight tracking-tight">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 text-[13px] leading-relaxed text-ink-500">
            {description}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

const TONES = {
  brand: "bg-brand-50 text-brand-700",
  amber: "bg-amber-50 text-amber-700",
  sky: "bg-sky-50 text-sky-700",
  rose: "bg-rose-50 text-rose-700",
} as const;

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "brand",
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: IconName;
  tone?: keyof typeof TONES;
}) {
  return (
    <div className="card p-3.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold text-ink-400">{label}</p>
        {icon ? (
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-lg ${TONES[tone]}`}
          >
            <Icon name={icon} size={15} />
          </span>
        ) : null}
      </div>
      <p className="mt-1.5 text-xl font-extrabold tracking-tight">{value}</p>
      {hint ? <p className="mt-0.5 text-[11px] text-ink-400">{hint}</p> : null}
    </div>
  );
}

export function EmptyState({
  icon = "sparkles",
  title,
  description,
  action,
}: {
  icon?: IconName;
  title: string;
  description?: string;
  action?: { label: string; href: string };
}) {
  return (
    <div className="card flex flex-col items-center px-6 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <Icon name={icon} size={24} />
      </span>
      <p className="mt-3 text-sm font-bold text-ink-800">{title}</p>
      {description ? (
        <p className="mt-1 text-[13px] leading-relaxed text-ink-400">
          {description}
        </p>
      ) : null}
      {action ? (
        <Link href={action.href} className="btn-primary mt-4 px-4 py-2.5 text-sm">
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}

export function StatusBadge({ status }: { status: "scheduled" | "cancelled" }) {
  if (status === "cancelled") {
    return (
      <span className="chip bg-rose-50 text-rose-600">
        <Icon name="close" size={12} /> ยกเลิกแล้ว
      </span>
    );
  }
  return (
    <span className="chip bg-brand-50 text-brand-700">
      <Icon name="check" size={12} /> ตามแผน
    </span>
  );
}

export function SectionHeading({
  title,
  action,
}: {
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-2.5 flex items-center justify-between">
      <h2 className="section-title">{title}</h2>
      {action}
    </div>
  );
}

export function Divider() {
  return <div className="h-px w-full bg-ink-100" />;
}
