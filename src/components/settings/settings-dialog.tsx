"use client";

import { X } from "lucide-react";
import { type RefObject, useState } from "react";
import { PasswordForm } from "@/components/settings/password-form";
import { ProfileForm } from "@/components/settings/profile-form";

// "Account & Settings": one small popup with two parts, Profile and Password. The menu that opens it owns the ref.
export function SettingsDialog({
  dialogRef,
  name,
  jobTitle,
  email,
  round,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  name: string;
  jobTitle: string;
  email: string;
  round: number; // a new number each time it opens, so the forms start fresh
}) {
  const [closed, setClosed] = useState(0);
  return (
    <dialog
      ref={dialogRef}
      aria-label="Account & Settings"
      onClose={() => setClosed((n) => n + 1)}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(30rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border bg-card p-5 text-card-foreground shadow-xl backdrop:bg-black/40"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="display-title text-xl">Account &amp; Settings</h2>
        <button
          type="button"
          aria-label="Close"
          onClick={() => dialogRef.current?.close()}
          className="-mt-1 -mr-1 flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 sm:size-9"
        >
          <X aria-hidden className="size-5" />
        </button>
      </div>
      <section aria-labelledby="settings-profile" className="mt-4">
        <h3 id="settings-profile" className="font-semibold">
          My Profile
        </h3>
        <ProfileForm
          key={`p${round}-${closed}`}
          name={name}
          jobTitle={jobTitle}
          email={email}
        />
      </section>
      <section
        aria-labelledby="settings-password"
        className="mt-6 border-t pt-5"
      >
        <h3 id="settings-password" className="font-semibold">
          Change password
        </h3>
        <PasswordForm key={`w${round}-${closed}`} />
      </section>
    </dialog>
  );
}
