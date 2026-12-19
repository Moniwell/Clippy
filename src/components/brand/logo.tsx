import { cn } from "@/lib/utils";

export function LogoMark({ size = 22, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <rect width="24" height="24" rx="6.5" fill="#7c7ff5" />
      <rect width="24" height="24" rx="6.5" fill="url(#clippy-sheen)" />
      <path d="M8 6.5H6.5v11H8" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 6.5h1.5v11H16" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10.5 9.2v5.6c0 .4.45.65.8.43l4.3-2.8a.5.5 0 0 0 0-.86l-4.3-2.8a.5.5 0 0 0-.8.43Z" fill="white" />
      <defs>
        <linearGradient id="clippy-sheen" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
          <stop stopColor="white" stopOpacity="0.18" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span className="text-[15px] font-semibold tracking-tight text-fg">Clippy</span>
    </span>
  );
}
