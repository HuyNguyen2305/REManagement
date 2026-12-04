"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { copyCard, moveCardToTable } from "@/server/cards/actions";

export type CardTarget = {
  id: string;
  name: string;
  columns: { id: string; name: string }[];
};

// Basecamp's "Move…" and "Copy…" of a card: pick one of the project's Card Tables and a column, then Move or Copy.
// A move or copy lands on the card in its new place (a moved card gets a new address, because the table is in it).
export function CardTransferDialog({
  mode,
  projectId,
  cardId,
  targets,
  currentToolId,
  currentColumnId,
  onClose,
}: {
  mode: "move" | "copy" | null; // null = closed
  projectId: string;
  cardId: string;
  targets: CardTarget[];
  currentToolId: string;
  currentColumnId: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [toolId, setToolId] = useState(currentToolId);
  const [columnId, setColumnId] = useState(currentColumnId);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const table = targets.find((t) => t.id === toolId) ?? targets[0];

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (mode && !d.open) {
      setToolId(currentToolId);
      setColumnId(currentColumnId);
      setError("");
      d.showModal();
    }
    if (!mode && d.open) d.close();
  }, [mode, currentToolId, currentColumnId]);

  const field =
    "h-11 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring sm:h-9 sm:text-sm";
  const verb = mode === "copy" ? "Copy" : "Move";

  return (
    <dialog
      ref={dialog}
      aria-label={`${verb} this card`}
      onClose={onClose}
      className="m-auto w-[min(26rem,calc(100vw-1.5rem))] rounded-2xl border bg-card p-5 text-card-foreground shadow-xl backdrop:bg-black/40"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setError("");
          start(async () => {
            const result = await (mode === "copy" ? copyCard : moveCardToTable)(
              projectId,
              cardId,
              columnId,
            );
            if (result.error) return setError(result.error);
            dialog.current?.close();
            router.push(result.href!);
          });
        }}
        className="flex flex-col gap-4"
      >
        <div className="flex items-start gap-2">
          <h2 className="flex-1 text-lg font-semibold">{verb} this card to…</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
            className="flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Card Table
          <select
            value={toolId}
            onChange={(e) => {
              const next = targets.find((t) => t.id === e.target.value);
              setToolId(e.target.value);
              setColumnId(next?.columns[0]?.id ?? "");
            }}
            className={field}
          >
            {targets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Column
          <select
            value={columnId}
            onChange={(e) => setColumnId(e.target.value)}
            className={field}
          >
            {table?.columns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <Button
            type="submit"
            disabled={pending || !columnId}
            className="max-sm:h-11"
          >
            {pending ? `${verb === "Copy" ? "Copying" : "Moving"}…` : verb}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => dialog.current?.close()}
            className="max-sm:h-11"
          >
            Never mind
          </Button>
        </div>
      </form>
    </dialog>
  );
}
