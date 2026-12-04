"use client";

import { FileText, LogOut, Palette, Settings } from "lucide-react";
import { useRef, useState } from "react";
import { Avatar } from "@/components/avatar";
import { HueSlider } from "@/components/hue-slider";
import { Popover } from "@/components/popover";
import { SettingsDialog } from "@/components/settings/settings-dialog";
import { signOut } from "@/server/auth/sign-out";

const ROW =
  "flex min-h-10 w-full items-center gap-3 rounded-md px-2 text-left text-sm outline-none";

// The avatar at the left of the bottom bar: background colour, Account & Settings (a popup), Log out.
export function AccountMenu({
  name,
  hue,
  jobTitle,
  email,
}: {
  name: string;
  hue: number;
  jobTitle: string;
  email: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [round, setRound] = useState(0);
  return (
    <>
      <Popover
        label={`Account: ${name}`}
        trigger={<Avatar name={name} className="size-8" />}
        triggerClassName="min-h-8 rounded-full hover:opacity-80"
        panelClassName="bottom-full -left-1 mt-0 mb-3 w-[270px] origin-bottom-left p-2"
      >
        <div className={ROW}>
          <Palette aria-hidden className="size-4 shrink-0" />
          <HueSlider initial={hue} />
        </div>
        <button
          type="button"
          data-close
          onClick={() =>
            window.dispatchEvent(
              new CustomEvent("open-footer-panel", { detail: "drafts" }),
            )
          }
          className={`${ROW} font-medium hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50`}
        >
          <FileText aria-hidden className="size-4 shrink-0" />
          My Drafts
        </button>
        <button
          type="button"
          data-close
          onClick={() => {
            if (dialog.current?.open) return; // showModal on an open dialog throws
            setRound((n) => n + 1);
            dialog.current?.showModal();
          }}
          className={`${ROW} font-medium hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50`}
        >
          <Settings aria-hidden className="size-4 shrink-0" />
          Account &amp; Settings
        </button>
        <form action={signOut}>
          <button
            type="submit"
            className={`${ROW} font-medium hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50`}
          >
            <LogOut aria-hidden className="size-4 shrink-0" />
            Log out
          </button>
        </form>
      </Popover>
      <SettingsDialog
        dialogRef={dialog}
        name={name}
        jobTitle={jobTitle}
        email={email}
        round={round}
      />
    </>
  );
}
