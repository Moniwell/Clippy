"use client";

import { useEffect, type ReactNode } from "react";
import { loadState } from "@/lib/store/store";
import { Toaster } from "@/components/ui/overlay";

export function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    loadState();
  }, []);
  return (
    <>
      {children}
      <Toaster />
    </>
  );
}
