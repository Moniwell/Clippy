"use client";

import { Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { ClipWorkspace } from "@/components/editor/clip-workspace";
import { LoadingScreen } from "@/components/loading-screen";

function Workspace() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  return <ClipWorkspace key={id} projectId={id} initialClipId={search.get("clip")} />;
}

export default function ProjectPage() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Workspace />
    </Suspense>
  );
}
