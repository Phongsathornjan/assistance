import { Icon } from "@/components/icons";

export function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-8">
      <div className="animate-rise flex flex-1 flex-col">

        <div className="mb-6">
          {eyebrow ? (
            <span className="chip bg-brand-50 text-brand-700">
              <Icon name="sparkles" size={14} /> {eyebrow}
            </span>
          ) : null}
          <h1 className="mt-4 text-3xl font-extrabold leading-snug tracking-tight">
            {title}
          </h1>
          {description ? (
            <p className="mt-3 text-sm leading-relaxed text-ink-500">
              {description}
            </p>
          ) : null}
        </div>

        {children}

        {footer ? (
          <p className="mt-auto pt-8 text-center text-[11px] leading-relaxed text-ink-400">
            {footer}
          </p>
        ) : null}
      </div>
    </main>
  );
}
