import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <LogoMark size={28} />
      <h1 className="mt-6 text-lg font-semibold">This page doesn&apos;t exist</h1>
      <p className="mt-1 text-sm text-fg-muted">The link may be old, or the item was deleted.</p>
      <Link href="/dashboard" className="mt-6 text-sm font-medium text-accent hover:text-accent-hover">
        Back to Clippy
      </Link>
    </div>
  );
}
