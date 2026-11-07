import * as React from "react";
import { cn } from "@/lib/utils";

export const fieldClass = "field";

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, type, ...props }, ref) => (
  <input type={type} ref={ref} className={cn("field", className)} {...props} />
));
Input.displayName = "Input";

const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn("field h-auto min-h-[96px] resize-none py-3.5 leading-relaxed", className)} {...props} />
));
Textarea.displayName = "Textarea";

const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...props }, ref) => (
  <select ref={ref} className={cn("field cursor-pointer", className)} {...props} />
));
Select.displayName = "Select";

function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("mb-2 block text-[13px] font-semibold text-ink-muted", className)} {...props} />;
}

/** 라벨 + 입력 + 도움말을 묶는 폼 행 */
function Field({ label, htmlFor, hint, error, className, children }: { label?: React.ReactNode; htmlFor?: string; hint?: React.ReactNode; error?: string | null; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex flex-col", className)}>
      {label && <Label htmlFor={htmlFor}>{label}</Label>}
      {children}
      {error ? <p className="mt-1.5 text-xs font-medium text-danger">{error}</p> : hint ? <p className="mt-1.5 text-xs text-ink-muted">{hint}</p> : null}
    </div>
  );
}

/** 폼 섹션 카드 (iOS 설정 화면처럼 묶어서 보여줌) */
function FormSection({ title, children, className }: { title?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("flex flex-col gap-4", className)}>
      {title && <h3 className="text-[13px] font-bold uppercase tracking-wide text-ink-subtle">{title}</h3>}
      {children}
    </section>
  );
}

/** 세그먼트 컨트롤 */
function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  size = "default",
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode }[];
  className?: string;
  size?: "default" | "sm";
}) {
  return (
    <div role="radiogroup" className={cn("relative flex rounded-xl bg-fill p-1", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-lg font-semibold transition-all duration-200 ease-spring [&_svg]:size-4",
              size === "sm" ? "h-8 text-[13px]" : "h-10 text-sm",
              active ? "bg-white text-ink shadow-[0_1px_3px_rgba(15,18,34,0.12)]" : "text-ink-muted"
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export { Input, Textarea, Select, Label, Field, FormSection, Segmented };
