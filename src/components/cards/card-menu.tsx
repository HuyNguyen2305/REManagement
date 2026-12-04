"use client";

import { Pause, Pencil, Play } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { DeleteItem } from "@/components/delete-item";
import { Popover } from "@/components/popover";
import { CopyLink, MenuDivider, MenuDots } from "@/components/tool-menu";
import { MENU_ITEM, MENU_PANEL, MENU_TRIGGER } from "@/components/menu-styles";

import { deleteCard, setCardHold } from "@/server/cards/actions";

// The "…" on a card page: Edit, put on hold (when its column has On hold), Copy link, Delete.
export function CardMenu({
  projectId,
  cardId,
  here,
  board,
  canHold,
  onHold,
}: {
  projectId: string;
  cardId: string;
  here: string;
  board: string;
  canHold: boolean;
  onHold: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Popover
      label="Card menu"
      trigger={<MenuDots />}
      triggerClassName={MENU_TRIGGER}
      panelClassName={MENU_PANEL}
    >
      <Link href={`${here}?edit=1`} className={MENU_ITEM}>
        <Pencil aria-hidden className="absolute left-3 size-4" />
        Edit card…
      </Link>
      {canHold && (
        <button
          type="button"
          data-close
          disabled={pending}
          onClick={() =>
            start(async () => {
              await setCardHold(projectId, cardId, !onHold);
              router.refresh();
            })
          }
          className={MENU_ITEM}
        >
          {onHold ? (
            <Play aria-hidden className="absolute left-3 size-4" />
          ) : (
            <Pause aria-hidden className="absolute left-3 size-4" />
          )}
          {onHold ? "Take off hold" : "Put on hold"}
        </button>
      )}
      <MenuDivider />
      <CopyLink />
      <MenuDivider />
      <DeleteItem
        label="Delete this card"
        question="Delete this card for good?"
        onDelete={() => deleteCard(projectId, cardId)}
        goTo={board}
      />
    </Popover>
  );
}
