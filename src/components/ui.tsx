import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Icon } from "@/components/icons";

/* ---------------------------------------------------------------- helpers */
export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

type Variant = "primary" | "secondary" | "ghost" | "danger";
const variants: Record<Variant, string> = {
  primary: "bg-white text-black hover:bg-neutral-200 border border-white shadow-[0_1px_0_rgba(255,255,255,0.4)_inset,0_8px_24px_-12px_rgba(255,255,255,0.35)]",
  secondary: "border border-white/25 text-white hover:border-white hover:bg-white/5",
  ghost: "text-white/70 hover:text-white hover:bg-white/5",
  // danger is still monochrome: inverted outline with a heavier border
  danger: "border-2 border-white text-white hover:bg-white hover:text-black",
};

export function btn(variant: Variant = "primary", size: "sm" | "md" = "md") {
  return cn(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition-[color,background-color,border-color,transform] duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 select-none",
    size === "sm" ? "h-9 px-4 text-sm" : "h-11 px-5 text-sm",
    variants[variant]
  );
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: "sm" | "md" }) {
  return <button className={cn(btn(variant, size), className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: "sm" | "md" }) {
  return <Link className={cn(btn(variant, size), className)} {...props} />;
}

/* ---------------------------------------------------------------- layout */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        {eyebrow && <p className="text-xs uppercase tracking-[0.2em] text-white/45">{eyebrow}</p>}
        <h1 className="mt-2 text-balance text-3xl font-semibold tracking-tight md:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm leading-6 text-white/60">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.045] to-white/[0.015] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] md:p-6", className)} {...props} />;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-4">
      <h2 className="text-sm font-medium uppercase tracking-[0.18em] text-white/55">{children}</h2>
      {action}
    </div>
  );
}

export function Badge({ children, tone = "default" }: { children: ReactNode; tone?: "default" | "solid" | "muted" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider",
        tone === "solid" && "bg-white text-black",
        tone === "default" && "border border-white/30 text-white",
        tone === "muted" && "border border-white/10 text-white/50"
      )}
    >
      {children}
    </span>
  );
}

export function EmptyState({
  icon = "spark",
  title,
  description,
  action,
}: {
  icon?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/15 px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20">
        <Icon name={icon} />
      </div>
      <h3 className="mt-4 text-lg font-medium">{title}</h3>
      {description && <p className="mt-2 max-w-md text-sm text-white/55">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function Alert({
  title,
  children,
  tone = "info",
}: {
  title?: string;
  children: ReactNode;
  tone?: "info" | "warning" | "critical";
}) {
  return (
    <div
      role={tone === "critical" ? "alert" : "status"}
      className={cn(
        "rounded-xl p-4 text-sm leading-6",
        tone === "info" && "border border-white/15 text-white/75",
        tone === "warning" && "border border-white/40 text-white",
        tone === "critical" && "border-2 border-white bg-white text-black"
      )}
    >
      {title && <p className="mb-1 font-semibold">{title}</p>}
      <div>{children}</div>
    </div>
  );
}

/* ---------------------------------------------------------------- forms */
const fieldBase =
  "w-full rounded-xl border border-white/15 bg-white/[0.02] px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 transition-[border-color,box-shadow] hover:border-white/30 focus:border-white focus:shadow-[0_0_0_3px_rgba(255,255,255,0.12)] focus:outline-none disabled:opacity-50";

export function Label({ htmlFor, children, hint }: { htmlFor?: string; children: ReactNode; hint?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm text-white/80">
      {children}
      {hint && <span className="ml-1 text-white/35">{hint}</span>}
    </label>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(fieldBase, "h-11", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(fieldBase, "min-h-24", className)} {...props} />;
}

export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <select className={cn(fieldBase, "h-11 appearance-none bg-black pr-8", className)} {...props}>
      {children}
    </select>
  );
}

export function Field({
  label,
  name,
  hint,
  error,
  children,
}: {
  label: string;
  name: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <Label htmlFor={name} hint={hint}>
        {label}
      </Label>
      {children}
      {error && (
        <p className="mt-1.5 text-xs text-white underline decoration-white/40 underline-offset-2" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function FormMessage({ state }: { state?: { error?: string; message?: string } }) {
  if (!state?.error && !state?.message) return null;
  return state.error ? (
    <Alert tone="warning">{state.error}</Alert>
  ) : (
    <Alert tone="info">{state.message}</Alert>
  );
}

export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block animate-spin rounded-full border-2 border-current border-t-transparent", className)}
    />
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} />;
}

export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="space-y-6">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-10 w-72" />
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-2xl border border-white/12 p-5">
      <p className="text-xs uppercase tracking-[0.18em] text-white/45">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
      {hint && <p className="mt-1 text-xs text-white/45">{hint}</p>}
    </div>
  );
}

export function formatDate(iso: string | null | undefined) {
  if (!iso) return "—";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function formatKm(n: number | null | undefined) {
  if (n == null) return "—";
  return `${n.toLocaleString("en-IN")} km`;
}

export function formatMoney(n: number | null | undefined, currency = "INR") {
  if (n == null) return "—";
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(n);
  } catch {
    return `${currency} ${n}`;
  }
}
