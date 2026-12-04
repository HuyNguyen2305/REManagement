"use client";

import { useState } from "react";
import { MENU_ITEM, MENU_PANEL } from "@/components/menu-styles";
import { PendingButton } from "@/components/pending-button";
import { Popover } from "@/components/popover";
import { MenuDots } from "@/components/tool-menu";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// A "..." menu whose last item is red and asks again inside the menu before it acts. `children` are the menu's other
// items. The question is forgotten when the menu closes. Leave `danger` out for a menu with nothing to confirm.
export function ConfirmMenu({
  label,
  danger,
  panelClassName,
  triggerClassName,
  children,
}: {
  label: string;
  danger?: {
    icon: React.ReactNode; // placed with `absolute left-3`
    text: string; // the menu item
    question: string;
    yes: string; // the red button
    onConfirm: () => Promise<unknown>;
  };
  panelClassName?: string; // placement, e.g. "right-0 origin-top-right"
  triggerClassName?: string;
  children?: React.ReactNode; // items to show before the red one
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <Popover
      label={label}
      onOpenChange={(open) => !open && setConfirming(false)}
      trigger={<MenuDots />}
      triggerClassName={cn(
        "size-6 min-h-0 min-w-0 shrink-0 justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground group-open/pop:bg-muted max-sm:size-11",
        triggerClassName,
      )}
      panelClassName={cn(MENU_PANEL, "mt-1 w-64", panelClassName)}
    >
      {confirming && danger ? (
        <form
          action={async () => {
            await danger.onConfirm();
          }}
          className="flex flex-col gap-2 p-1.5"
        >
          <p className="text-sm">{danger.question}</p>
          <PendingButton
            className={`${buttonVariants({ variant: "destructive" })} max-sm:h-11`}
          >
            {danger.yes}
          </PendingButton>
          <Button
            type="button"
            variant="secondary"
            data-close
            onClick={() => setConfirming(false)}
            className="max-sm:h-11"
          >
            Never mind
          </Button>
        </form>
      ) : (
        <>
          {children}
          {danger && (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className={`${MENU_ITEM} text-destructive`}
            >
              {danger.icon}
              {danger.text}
            </button>
          )}
        </>
      )}
    </Popover>
  );
}
