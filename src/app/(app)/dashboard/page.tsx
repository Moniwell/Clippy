"use client";

import { useWorkspace } from "@/lib/store/store";
import { AgencyDashboard } from "@/components/dashboard/agency-dashboard";
import { CreatorDashboard } from "@/components/dashboard/creator-dashboard";

export default function DashboardPage() {
  const ws = useWorkspace();
  return ws.type === "agency" ? <AgencyDashboard /> : <CreatorDashboard />;
}
