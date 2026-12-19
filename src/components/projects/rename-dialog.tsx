"use client";

import { useState } from "react";
import { db, useAppState, useWorkspace } from "@/lib/store/store";
import type { Project } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { Dialog, toast } from "@/components/ui/overlay";

export function RenameProjectDialog({ project, onClose }: { project: Project | null; onClose: () => void }) {
  return project ? <RenameInner key={project.id} project={project} onClose={onClose} /> : null;
}

function RenameInner({ project, onClose }: { project: Project; onClose: () => void }) {
  const s = useAppState();
  const ws = useWorkspace();
  const [name, setName] = useState(project.name);
  const [clientId, setClientId] = useState(project.clientId ?? "");
  const [error, setError] = useState<string | null>(null);
  const clients = s.clients.filter((c) => c.workspaceId === ws.id);
  return (
    <Dialog open onClose={onClose} size="sm" title="Project details">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim().length < 2) return setError("Name must be at least 2 characters.");
          db.updateProject(project.id, { name: name.trim(), clientId: clientId || undefined });
          toast("Project updated");
          onClose();
        }}
      >
        <Field label="Project name" error={error}>
          {(id, d, inv) => <Input id={id} aria-describedby={d} aria-invalid={inv} value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
        {ws.type === "agency" && (
          <Field label="Client" optional>
            {(id) => (
              <Select id={id} value={clientId} onChange={(e) => setClientId(e.target.value)}>
                <option value="">No client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.company}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Save
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
