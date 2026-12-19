"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAppStateOrNull } from "@/lib/store/store";
import { LoadingScreen } from "@/components/loading-screen";

export default function Home() {
  const state = useAppStateOrNull();
  const router = useRouter();
  useEffect(() => {
    if (!state) return;
    router.replace(state.onboarded ? "/dashboard" : "/onboarding");
  }, [state, router]);
  return <LoadingScreen />;
}
