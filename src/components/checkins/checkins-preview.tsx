import { CardEmpty } from "@/components/card-empty";
import { PREVIEW_CARD } from "@/components/preview-card";
import { scheduleText } from "@/lib/checkins";
import { cn } from "@/lib/utils";
import type { QuestionRow } from "@/server/checkins/queries";

// The Check-ins card on the project home: the first questions with how often each is asked.
export function CheckinsPreview({ questions }: { questions: QuestionRow[] }) {
  if (questions.length === 0)
    return (
      <CardEmpty
        kind="checkins"
        title="No questions yet"
        hint="Ask your team a recurring question"
      />
    );
  const waiting = questions.filter((q) => q.open).length;
  return (
    <ul className={cn(PREVIEW_CARD, "flex flex-col gap-3 p-3")}>
      {waiting > 0 && (
        <li className="rounded-md bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900">
          {waiting} waiting for your answer
        </li>
      )}
      {questions.slice(0, waiting > 0 ? 3 : 4).map((q) => (
        <li key={q.id} className="min-w-0">
          <p className="truncate text-sm font-medium">{q.text}</p>
          <p className="truncate text-xs text-muted-foreground">
            {scheduleText(q)}
            {q.paused ? " · Paused" : ""}
          </p>
        </li>
      ))}
    </ul>
  );
}
