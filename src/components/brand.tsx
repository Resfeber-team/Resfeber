import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("h-12 w-12", className)} aria-hidden="true">
      <rect width="48" height="48" rx="14" fill="#3730A3" />
      <path d="M24 10c-6.1 0-11 4.8-11 10.8C13 29 24 38 24 38s11-9 11-17.2C35 14.8 30.1 10 24 10z" fill="#A5B4FC" />
      <circle cx="24" cy="20.5" r="4.5" fill="#3730A3" />
      <circle cx="34" cy="12" r="3" fill="#F59E0B" />
    </svg>
  );
}
