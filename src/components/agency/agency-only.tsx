"use client";

import { useState, type ReactNode } from "react";
import { Briefcase } from "lucide-react";
import { db, useAppState, useWorkspace } from "@/lib/store/store";
import { Button } from "@/components/ui/button";
import { EmptyState, Panel } from "@/components/ui/misc";
import { NewWorkspaceDialog } from "@/components/shell/sidebar";

/** Agency pages render their content only inside agency workspaces. */
export function AgencyOnly({ feature, children }: { feature: string; children: ReactNode }) {
  const ws = useWorkspace();
  const s = useAppState();
  const [creating, setCreating] = useState(false);
  if (ws.type === "agency") return <>{children}</>;
  const existing = s.workspaces.find((w) => w.type === "agency");
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-8">
      <Panel>
        <EmptyState
          icon={Briefcase}
          title={`${feature} is an agency feature`}
          description="Agency workspaces add clients, team members, production jobs and client approvals on top of everything creators get."
          action={
            existing ? (
              <Button
                variant="primary"
                onClick={() => db.switchWorkspace(existing.id)}
              >
                Switch to {existing.name}
              </Button>
            ) : (
              <Button variant="primary" onClick={() => setCreating(true)}>
                Create an agency workspace
              </Button>
            )
          }
        />
      </Panel>
      <NewWorkspaceDialog type={creating ? "agency" : null} onClose={() => setCreating(false)} redirectTo={null} />
    </div>
  );
}
