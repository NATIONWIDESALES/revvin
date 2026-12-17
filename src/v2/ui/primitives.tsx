import { useEffect, useId, useRef, useState, type ReactNode, type SelectHTMLAttributes } from "react";
import { Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

export function Tag({ children, tone, className }: { children: ReactNode; tone?: "sample" | "verified" | "featured"; className?: string }) {
  return <span className={cn("r2-tag", tone && `r2-tag-${tone}`, className)}>{children}</span>;
}

/** Shown on every sample photo, company and number. */
export function SampleBadge({ children = "Sample" }: { children?: ReactNode }) {
  return <Tag tone="sample">{children}</Tag>;
}

export function VerifiedTag() {
  return <Tag tone="verified"><Check aria-hidden="true" strokeWidth={2.5} />Verified on REVVIN</Tag>;
}

type Ratio = "3/2" | "4/3" | "4/5" | "1/1";

/** A photo with a quiet tone while loading and a plain fallback if the file fails. */
export function Photo({ src, alt, ratio = "3/2", eager, sample = true, className, small, sizes = "(min-width: 960px) 34vw, (min-width: 640px) 50vw, 100vw" }: { src: string; alt: string; ratio?: Ratio; eager?: boolean; sample?: boolean; className?: string; /** An 840 px wide copy. The browser picks it on small screens. */ small?: string; sizes?: string }) {
  const [failed, setFailed] = useState(!src);
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    setFailed(!src);
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0 && src) setFailed(true);
  }, [src]);
  return (
    <span className={cn("r2-photo", className)} data-ratio={ratio}>
      {failed
        ? <span className="r2-photo-missing" role="img" aria-label={alt}>Photo unavailable</span>
        : <img ref={ref} src={src} srcSet={small ? `${small} 840w, ${src} 1400w` : undefined} sizes={small ? sizes : undefined} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" {...(eager ? { fetchpriority: "high" } : {})} onError={() => setFailed(true)} />}
      {sample && <SampleBadge>Sample photo</SampleBadge>}
    </span>
  );
}

export function EmptyState({ title, children, action, as: Heading = "h2" }: { title: string; children?: ReactNode; action?: ReactNode; as?: "h2" | "h3" }) {
  return (
    <div className="r2-empty">
      <Heading>{title}</Heading>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

interface FieldShell { label: string; optional?: boolean; hint?: string; error?: string }

function useFieldIds(error?: string, hint?: string) {
  const id = useId();
  const describedBy = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;
  return { id, describedBy };
}

function FieldFrame({ id, label, optional, hint, error, children }: FieldShell & { id: string; children: ReactNode }) {
  return (
    <div className="r2-field">
      <label className="r2-label" htmlFor={id}>{label}{optional && <span className="r2-optional"> (optional)</span>}</label>
      {children}
      {hint && !error && <p className="r2-hint" id={`${id}-hint`}>{hint}</p>}
      {error && <p className="r2-error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}

const CONTROL = "r2-control h-auto rounded-[6px] md:text-base focus-visible:ring-offset-0";

export function TextField({ label, optional, hint, error, value, onChange, ...rest }: FieldShell & { value: string; onChange: (value: string) => void } & Omit<React.ComponentProps<"input">, "value" | "onChange">) {
  const { id, describedBy } = useFieldIds(error, hint);
  return (
    <FieldFrame id={id} label={label} optional={optional} hint={hint} error={error}>
      <Input id={id} className={CONTROL} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...rest} />
    </FieldFrame>
  );
}

export function TextAreaField({ label, optional, hint, error, value, onChange, ...rest }: FieldShell & { value: string; onChange: (value: string) => void } & Omit<React.ComponentProps<"textarea">, "value" | "onChange">) {
  const { id, describedBy } = useFieldIds(error, hint);
  return (
    <FieldFrame id={id} label={label} optional={optional} hint={hint} error={error}>
      <Textarea id={id} className={CONTROL} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...rest} />
    </FieldFrame>
  );
}

/** A native select: the right control on a phone, and it needs no extra code to be accessible. */
export function SelectField({ label, hint, error, value, onChange, children, ...rest }: FieldShell & { value: string; onChange: (value: string) => void; children: ReactNode } & Omit<SelectHTMLAttributes<HTMLSelectElement>, "value" | "onChange">) {
  const { id, describedBy } = useFieldIds(error, hint);
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error}>
      <select id={id} className="r2-select" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...rest}>{children}</select>
    </FieldFrame>
  );
}

export function CheckField({ label, checked, onChange, error }: { label: ReactNode; checked: boolean; onChange: (checked: boolean) => void; error?: string }) {
  const id = useId();
  return (
    <div>
      <div className="r2-check">
        <Checkbox id={id} className="h-6 w-6 rounded-[4px] border-[hsl(var(--r2-line-strong))] bg-white" checked={checked} onCheckedChange={(v) => onChange(v === true)}
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} />
        <label htmlFor={id}>{label}</label>
      </div>
      {error && <p className="r2-error" id={`${id}-error`}>{error}</p>}
    </div>
  );
}

/** Shown when data could not be read. The page offers one way forward: try again. */
export function LoadError({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="r2-section"><div className="r2-wrap r2-narrow">
      <div className="r2-empty" role="alert">
        <h1 className="r2-h3">This page could not load.</h1>
        <p>Something went wrong reading the data. Nothing was lost.</p>
        <button type="button" className="r2-btn r2-btn-secondary" onClick={() => (onRetry ? onRetry() : window.location.reload())}>Try again</button>
      </div>
    </div></div>
  );
}
