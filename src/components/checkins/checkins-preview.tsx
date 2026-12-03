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
  return (
    <ul className={cn(PREVIEW_CARD, "flex flex-col gap-3 p-3")}>
      {questions.slice(0, 4).map((q) => (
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
