import { LogoMark } from "@/components/brand/logo";

export function LoadingScreen({ label = "Loading Clippy" }: { label?: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center" role="status" aria-label={label}>
      <LogoMark size={28} className="animate-pulse" />
    </div>
  );
}
