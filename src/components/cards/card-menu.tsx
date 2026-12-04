"use client";

import {
  Copy,
  MessageSquareOff,
  MessageSquareText,
  MoveRight,
  Pause,
  Pencil,
  Play,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  CardTransferDialog,
  type CardTarget,
} from "@/components/cards/card-transfer-dialog";
import { DeleteItem } from "@/components/delete-item";
import { Popover } from "@/components/popover";
import { CopyLink, MenuDivider, MenuDots } from "@/components/tool-menu";
import { MENU_ITEM, MENU_PANEL, MENU_TRIGGER } from "@/components/menu-styles";

import {
  deleteCard,
  setCardHold,
  setCommentsClosed,
} from "@/server/cards/actions";

// The "…" on a card page, in Basecamp's order: Edit, put on hold (when its column has On hold), Copy link, Copy…, Move…,
// Close comments, Delete.
export function CardMenu({
  projectId,
  cardId,
  here,
  board,
  canHold,
  onHold,
  commentsClosed,
  targets,
  toolId,
  columnId,
}: {
  projectId: string;
  cardId: string;
  here: string;
  board: string;
  canHold: boolean;
  onHold: boolean;
  commentsClosed: boolean;
  targets: CardTarget[];
  toolId: string;
  columnId: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [transfer, setTransfer] = useState<"move" | "copy" | null>(null);
  return (
    <>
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
        {targets.length > 0 && (
          <>
            <button
              type="button"
              data-close
              onClick={() => setTransfer("copy")}
              className={MENU_ITEM}
            >
              <Copy aria-hidden className="absolute left-3 size-4" />
              Copy…
            </button>
            <button
              type="button"
              data-close
              onClick={() => setTransfer("move")}
              className={MENU_ITEM}
            >
              <MoveRight aria-hidden className="absolute left-3 size-4" />
              Move…
            </button>
          </>
        )}
        <button
          type="button"
          data-close
          disabled={pending}
          onClick={() =>
            start(async () => {
              await setCommentsClosed(projectId, cardId, !commentsClosed);
              router.refresh();
            })
          }
          className={MENU_ITEM}
        >
          {commentsClosed ? (
            <MessageSquareText aria-hidden className="absolute left-3 size-4" />
          ) : (
            <MessageSquareOff aria-hidden className="absolute left-3 size-4" />
          )}
          {commentsClosed ? "Open comments" : "Close comments"}
        </button>
        <MenuDivider />
        <DeleteItem
          label="Delete this card"
          question="Delete this card for good?"
          onDelete={() => deleteCard(projectId, cardId)}
          goTo={board}
        />
      </Popover>
      <CardTransferDialog
        mode={transfer}
        projectId={projectId}
        cardId={cardId}
        targets={targets}
        currentToolId={toolId}
        currentColumnId={columnId}
        onClose={() => setTransfer(null)}
      />
    </>
  );
}
