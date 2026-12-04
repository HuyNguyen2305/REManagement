"use client";

import { Pause, Pencil, Play, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useState, useTransition } from "react";
import { Avatar } from "@/components/avatar";
import { EmptyState } from "@/components/empty-state";
import { ROW, ROW_HOVER, ROW_LIST } from "@/components/row";
import { DeleteItem } from "@/components/delete-item";
import { Popover } from "@/components/popover";
import { QuestionDialog } from "@/components/checkins/question-dialog";
import { MenuDots } from "@/components/tool-menu";
import { MENU_ITEM, MENU_PANEL, MENU_TRIGGER } from "@/components/menu-styles";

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

type Dialog = "new" | QuestionRow | null;
const DialogContext = createContext<(d: Dialog) => void>(() => {});

// Holds the New and Edit dialog, so the toolbar's button and a row's menu can both open it.
export function QuestionsProvider({
  projectId,
  toolId,
  members,
  addOpen = false,
  children,
}: {
  projectId: string;
  toolId: string;
  members: Person[];
  addOpen?: boolean; // a project card's "Add a question" link opens the page with the dialog open
  children: React.ReactNode;
}) {
  const [dialog, setDialog] = useState<Dialog>(addOpen ? "new" : null);
  const editing = dialog && dialog !== "new" ? dialog : null;
  return (
    <DialogContext.Provider value={setDialog}>
      {children}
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
    </DialogContext.Provider>
  );
}

export function NewQuestionButton() {
  const open = useContext(DialogContext);
  return (
    <button type="button" onClick={() => open("new")} className={TOOLBAR_NEW}>
      <Plus aria-hidden className="size-4" />
      New question
    </button>
  );
}

const TAG = "rounded px-1.5 py-0.5 text-xs font-medium whitespace-nowrap";

// The questions of a Check-ins tool, one row each: the question and how often it is asked on the left; who is asked and how many answered
// on the right; a "…" menu (Edit, Pause or Resume, Delete). The whole row opens the question's page.
export function QuestionList({
  projectId,
  toolId,
  questions,
}: {
  projectId: string;
  toolId: string;
  questions: QuestionRow[];
}) {
  const router = useRouter();
  const open = useContext(DialogContext);
  const [error, setError] = useState("");
  const [, start] = useTransition();
  const here = `/projects/${projectId}/checkins/${toolId}`;
  const waiting = questions.filter((q) => q.open).length;

  return (
    <>
      {error && (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {error}
        </p>
      )}
      {waiting > 0 && (
        <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          You have {waiting} check-in{waiting === 1 ? "" : "s"} to answer.
        </p>
      )}
      {questions.length === 0 ? (
        <EmptyState
          title="No questions yet"
          text="Ask your team a question on a schedule to stay in touch. For example: “What did you work on today?” or “What is blocking you this week?”"
        />
      ) : (
        <ul className={ROW_LIST}>
          {questions.map((q) => (
            <li key={q.id} className={`${ROW} ${ROW_HOVER} relative`}>
              <div className="flex items-center gap-4 py-4 max-sm:flex-wrap max-sm:gap-y-2">
                <div className="min-w-0 flex-1 max-sm:basis-full">
                  <h2 className="font-semibold break-words">
                    <Link
                      href={`${here}/q/${q.id}`}
                      className="rounded-sm outline-none after:absolute after:inset-0 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {q.text}
                    </Link>
                  </h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {scheduleText(q)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3 text-sm">
                  {q.open && (
                    <span className={`${TAG} bg-amber-100 text-amber-900`}>
                      Waiting for your answer
                    </span>
                  )}
                  {q.paused ? (
                    <span className={`${TAG} bg-muted text-foreground`}>
                      Paused
                    </span>
                  ) : (
                    q.latest && (
                      <span className="whitespace-nowrap text-muted-foreground">
                        {q.answered} of {q.asked.length} answered
                      </span>
                    )
                  )}
                  <span
                    role="img"
                    aria-label={`Asking ${q.asked.map((p) => p.name).join(", ")}`}
                    className="flex items-center"
                  >
                    {q.asked.slice(0, 4).map((p, i) => (
                      <Avatar
                        key={p.id}
                        name={p.name}
                        className={`size-7 text-[0.6rem] ring-2 ring-paper ${i > 0 ? "-ml-2" : ""}`}
                      />
                    ))}
                    {q.asked.length > 4 && (
                      <span className="ml-1.5 text-xs text-muted-foreground">
                        +{q.asked.length - 4}
                      </span>
                    )}
                  </span>
                </div>
                <div className="relative z-10">
                  <Popover
                    label={`Menu for ${q.text}`}
                    trigger={<MenuDots />}
                    triggerClassName={MENU_TRIGGER}
                    panelClassName={MENU_PANEL}
                  >
                    <button
                      type="button"
                      data-close
                      onClick={() => open(q)}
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
                            (
                              await setQuestionPaused(
                                projectId,
                                q.id,
                                !q.paused,
                              )
                            ).error ?? "",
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
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
