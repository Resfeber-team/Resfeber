import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("h-12 w-12", className)} aria-hidden="true">
      <defs>
        <linearGradient id="rf-g" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F46E5" />
          <stop offset="0.6" stopColor="#3B82F6" />
          <stop offset="1" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="14" fill="url(#rf-g)" />
      <path d="M12 33c5-1 7-6 11-9s9-2 13-8" fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="0.5 4.5" />
      <path d="M24 11c-5.5 0-10 4.3-10 9.7C14 28 24 36 24 36s10-8 10-15.3C34 15.3 29.5 11 24 11z" fill="#fff" />
      <circle cx="24" cy="20.5" r="4" fill="#4F46E5" />
      <circle cx="35.5" cy="12.5" r="2.6" fill="#FF6B4A" />
    </svg>
  );
}
