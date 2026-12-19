"use client";

import { useEffect, useState } from "react";
import type { Project } from "@/lib/types";
import { storage } from "@/lib/services/storage";

export type VideoState = { status: "loading" } | { status: "ready"; url: string } | { status: "missing" };

/** Resolves a playable URL for a project's source video. */
export function useProjectVideo(project: Project | undefined): VideoState {
  const src = project?.source;
  const key = src?.kind === "upload" ? src.storageKey : src?.kind === "demo" ? src.url : null;
  const [state, setState] = useState<{ key: string | null; value: VideoState }>({ key: null, value: { status: "loading" } });

  useEffect(() => {
    if (!src || src.kind === "demo") return;
    let cancelled = false;
    storage
      .getUrl(src.storageKey)
      .then((url) => !cancelled && setState({ key: src.storageKey, value: url ? { status: "ready", url } : { status: "missing" } }))
      .catch(() => !cancelled && setState({ key: src.storageKey, value: { status: "missing" } }));
    return () => {
      cancelled = true;
    };
  }, [src]);

  if (!src) return { status: "loading" };
  if (src.kind === "demo") return { status: "ready", url: src.url };
  return state.key === key ? state.value : { status: "loading" };
}
