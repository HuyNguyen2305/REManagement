"use client";

import { Pause, Pencil, Play, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Avatar } from "@/components/avatar";
import { DeleteItem } from "@/components/delete-item";
import { Popover } from "@/components/popover";
import { QuestionDialog } from "@/components/checkins/question-dialog";
import {
  MENU_ITEM,
  MENU_PANEL,
  MENU_TRIGGER,
  MenuDots,
} from "@/components/tool-menu";
import { TOOLBAR_NEW } from "@/components/toolbar";
import { scheduleText } from "@/lib/checkins";
import {
  createQuestion,
  deleteQuestion,
  setQuestionPaused,
  updateQuestion,
} from "@/server/checkins/actions";
import type { QuestionRow } from "@/server/checkins/queries";

type Person = { id: string; name: string };

// The questions of a Check-ins tool, each with how often it is asked and of whom, and a "…" menu (Edit, Pause or Resume, Delete).
export function QuestionList({
  projectId,
  toolId,
  members,
  questions,
  addOpen = false,
}: {
  projectId: string;
  toolId: string;
  members: Person[];
  questions: QuestionRow[];
  addOpen?: boolean; // a project card's "Add a question" link opens the page with the dialog open
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<"new" | QuestionRow | null>(
    addOpen ? "new" : null,
  );
  const [error, setError] = useState("");
  const [, start] = useTransition();
  const here = `/projects/${projectId}/checkins/${toolId}`;
  const editing = dialog && dialog !== "new" ? dialog : null;

  return (
    <div className="mt-6 flex flex-col gap-4">
      <div>
        <button
          type="button"
          onClick={() => setDialog("new")}
          className={TOOLBAR_NEW}
        >
          <Plus aria-hidden className="size-4" />
          New question
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {questions.some((q) => q.open) && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          You have {questions.filter((q) => q.open).length} check-in
          {questions.filter((q) => q.open).length === 1 ? "" : "s"} to answer.
        </p>
      )}
      {questions.length === 0 ? (
        <div className="rounded-xl border border-dashed p-6 text-center">
          <p className="font-medium">No questions yet</p>
          <p className="mt-1 text-muted-foreground">
            Ask your team a question on a schedule to stay in touch. For
            example: &ldquo;What did you work on today?&rdquo; or &ldquo;What is
            blocking you this week?&rdquo;
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {questions.map((q) => (
            <li
              key={q.id}
              className="flex items-start gap-3 rounded-xl border bg-card p-4"
            >
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-semibold break-words">
                  <Link
                    href={`${here}/q/${q.id}`}
                    className="rounded-sm outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {q.text}
                  </Link>
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {scheduleText(q)}
                  {q.latest && !q.paused && (
                    <span className="ml-2">
                      {q.answered} of {q.asked.length} answered
                    </span>
                  )}
                  {q.open && (
                    <Link
                      href={`${here}/q/${q.id}`}
                      className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-900"
                    >
                      Waiting for your answer
                    </Link>
                  )}
                  {q.paused && (
                    <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground">
                      Paused
                    </span>
                  )}
                </p>
                <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="text-muted-foreground">Asking</span>
                  {q.asked.map((p) => (
                    <span
                      key={p.id}
                      className="inline-flex items-center gap-1.5"
                    >
                      <Avatar name={p.name} className="size-5 text-[0.55rem]" />
                      {p.name}
                    </span>
                  ))}
                </p>
              </div>
              <Popover
                label={`Menu for ${q.text}`}
                trigger={<MenuDots />}
                triggerClassName={MENU_TRIGGER}
                panelClassName={MENU_PANEL}
              >
                <button
                  type="button"
                  data-close
                  onClick={() => setDialog(q)}
                  className={MENU_ITEM}
                >
                  <Pencil aria-hidden className="absolute left-3 size-4" />
                  Edit…
                </button>
                <button
                  type="button"
                  data-close
                  onClick={() =>
                    start(async () => {
                      setError(
                        (await setQuestionPaused(projectId, q.id, !q.paused))
                          .error ?? "",
                      );
                      router.refresh();
                    })
                  }
                  className={MENU_ITEM}
                >
                  {q.paused ? (
                    <Play aria-hidden className="absolute left-3 size-4" />
                  ) : (
                    <Pause aria-hidden className="absolute left-3 size-4" />
                  )}
                  {q.paused ? "Resume asking" : "Pause asking"}
                </button>
                <DeleteItem
                  label="Delete question"
                  question="Delete this question for good?"
                  onDelete={deleteQuestion.bind(null, projectId, q.id)}
                  goTo={here}
                />
              </Popover>
            </li>
          ))}
        </ul>
      )}
      <QuestionDialog
        heading={editing ? "Edit question" : "New question"}
        action={
          editing
            ? updateQuestion.bind(null, projectId, editing.id)
            : createQuestion.bind(null, projectId, toolId)
        }
        members={members}
        initial={
          editing
            ? {
                text: editing.text,
                frequency: editing.frequency,
                weekdays: editing.weekdays,
                atTime: editing.atTime,
                askedIds: editing.asked.map((p) => p.id),
              }
            : undefined
        }
        open={dialog !== null}
        onClose={() => setDialog(null)}
      />
    </div>
  );
}
