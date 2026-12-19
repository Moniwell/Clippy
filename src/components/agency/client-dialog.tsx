"use client";

import { useState } from "react";
import { db } from "@/lib/store/store";
import type { CaptionStyle, Client } from "@/lib/types";
import { CAPTION_STYLES } from "@/lib/captions";
import { isValidEmail } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Dialog, toast } from "@/components/ui/overlay";

const SWATCHES = ["#7c7ff5", "#3fb97c", "#5ea2ef", "#e2a64b", "#c8874a", "#d16ba5", "#e5484d", "#8b9bb4"];

export function ClientDialog({ open, onClose, client }: { open: boolean; onClose: () => void; client?: Client }) {
  if (!open) return null;
  return <Inner key={client?.id ?? "new"} onClose={onClose} client={client} />;
}

function Inner({ onClose, client }: { onClose: () => void; client?: Client }) {
  const [f, setF] = useState({
    name: client?.name ?? "",
    email: client?.email ?? "",
    company: client?.company ?? "",
    primaryColor: client?.brand.primaryColor ?? SWATCHES[0],
    tone: client?.brand.tone ?? "",
    captionStyle: client?.brand.captionStyle ?? ("bold" as CaptionStyle),
    notes: client?.brand.notes ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (f.company.trim().length < 2) errs.company = "Enter the company or channel name.";
    if (f.name.trim().length < 2) errs.name = "Enter a contact name.";
    if (!isValidEmail(f.email)) errs.email = "Enter a valid email address.";
    if (!/^#[0-9a-f]{6}$/i.test(f.primaryColor)) errs.primaryColor = "Use a hex colour like #7c7ff5.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    db.saveClient({
      id: client?.id,
      name: f.name.trim(),
      email: f.email.trim(),
      company: f.company.trim(),
      brand: { primaryColor: f.primaryColor, tone: f.tone.trim(), captionStyle: f.captionStyle, notes: f.notes.trim() },
    });
    toast(client ? "Client updated" : "Client added");
    onClose();
  };

  return (
    <Dialog open onClose={onClose} title={client ? "Edit client" : "Add client"} description={client ? undefined : "Store contact details and brand preferences for consistent edits."}>
      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Company name" error={errors.company} className="sm:col-span-2">
          {(id, d, inv) => <Input id={id} aria-describedby={d} aria-invalid={inv} value={f.company} onChange={(e) => set("company", e.target.value)} placeholder="Halcyon Fitness" />}
        </Field>
        <Field label="Contact name" error={errors.name}>
          {(id, d, inv) => <Input id={id} aria-describedby={d} aria-invalid={inv} value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Priya Raman" />}
        </Field>
        <Field label="Email" error={errors.email}>
          {(id, d, inv) => <Input id={id} type="email" aria-describedby={d} aria-invalid={inv} value={f.email} onChange={(e) => set("email", e.target.value)} placeholder="priya@company.com" />}
        </Field>

        <div className="border-t border-line pt-4 sm:col-span-2">
          <p className="text-xs font-medium tracking-wide text-fg-muted uppercase">Brand preferences</p>
        </div>
        <Field label="Brand colour" error={errors.primaryColor}>
          {(id, d, inv) => (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-1.5">
                {SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Use ${c}`}
                    onClick={() => set("primaryColor", c)}
                    className="size-6 rounded-md ring-offset-2 ring-offset-elevated transition-shadow"
                    style={{ background: c, boxShadow: f.primaryColor.toLowerCase() === c ? `0 0 0 2px #0b0b0d, 0 0 0 4px ${c}` : undefined }}
                  />
                ))}
              </div>
              <Input id={id} aria-describedby={d} aria-invalid={inv} value={f.primaryColor} onChange={(e) => set("primaryColor", e.target.value)} className="font-mono uppercase" />
            </div>
          )}
        </Field>
        <Field label="Default caption style">
          {(id) => (
            <Select id={id} value={f.captionStyle} onChange={(e) => set("captionStyle", e.target.value)}>
              {CAPTION_STYLES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Tone of voice" optional className="sm:col-span-2">
          {(id) => <Input id={id} value={f.tone} onChange={(e) => set("tone", e.target.value)} placeholder="e.g. Energetic, motivating" />}
        </Field>
        <Field label="Notes for editors" optional className="sm:col-span-2">
          {(id) => <Textarea id={id} rows={3} value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Do's and don'ts, CTAs, banned words…" />}
        </Field>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            {client ? "Save changes" : "Add client"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
