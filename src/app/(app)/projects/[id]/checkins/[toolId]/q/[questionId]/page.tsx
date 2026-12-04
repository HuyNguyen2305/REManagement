import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { AnswerItem } from "@/components/checkins/answer-item";
import { BackLink } from "@/components/back-link";
import { CommentForm } from "@/components/comment-form";
import { ToolMenu } from "@/components/tool-menu";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { scheduleText } from "@/lib/checkins";
import { formatDay, formatShortDate, formatTime } from "@/lib/format";
import { requireTool } from "@/server/access";
import { answerQuestion } from "@/server/checkins/actions";
import { listReactions } from "@/server/reactions/queries";
import { getQuestion } from "@/server/checkins/queries";

// One question: the form to answer its latest asking (when it is open for you), who has not answered yet, and every answer by day.
export default async function QuestionPage({
  params,
}: {
  params: Promise<{ id: string; toolId: string; questionId: string }>;
}) {
  const { id, toolId, questionId } = await params;
  const { project, tool, user } = await requireTool(id, toolId, "checkins");
  const q = await getQuestion(project.id, questionId, user.id);
  if (!q || q.toolId !== tool.id) notFound();
  const answers = q.days.flatMap((d) => d.answers);
  const [answerBoosts, replyBoosts] = await Promise.all([
    listReactions(
      "checkin_answer",
      answers.map((a) => a.id),
    ),
    listReactions(
      "checkin_answer_reply",
      answers.flatMap((a) => a.replies.map((r) => r.id)),
    ),
  ]);

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink
            href={`/projects/${project.id}/checkins/${tool.id}`}
            label={tool.name}
          />
          <ToolMenu />
        </PanelBar>
        <h1 className="display-title mt-8 text-2xl break-words sm:text-3xl">
          {q.text}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {scheduleText(q)}
          {q.paused && " · Paused"}
        </p>

        {q.open && q.latest && (
          <section
            aria-label="Your answer"
            className="mt-6 rounded-xl border bg-card p-4"
          >
            <p className="text-sm text-muted-foreground">
              Asked on {formatDay(new Date(`${q.latest}T00:00:00Z`))}
            </p>
            <CommentForm
              post={answerQuestion.bind(null, project.id, q.id)}
              label="Your answer"
              button="Post answer"
            />
          </section>
        )}

        {q.latest && !q.paused && q.waiting.length > 0 && (
          <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span className="text-muted-foreground">Still waiting on</span>
            {q.waiting.map((p) => (
              <span key={p.id} className="inline-flex items-center gap-1.5">
                <Avatar name={p.name} className="size-5 text-[0.55rem]" />
                {p.name}
              </span>
            ))}
          </p>
        )}

        <section aria-label="Answers" className="mt-8">
          {q.days.length === 0 ? (
            <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
              No answers yet.
            </p>
          ) : (
            q.days.map((d) => (
              <div key={d.day} className="mt-6 first:mt-0">
                <h2 className="border-b pb-1 text-sm font-semibold">
                  {formatDay(new Date(`${d.day}T00:00:00Z`))}
                </h2>
                <ul className="mt-3 flex flex-col gap-4">
                  {d.answers.map((a) => (
                    <li key={a.id} className="flex gap-3">
                      <Avatar name={a.name} className="size-8" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm">
                          <span className="font-semibold">{a.name}</span>
                          <span className="text-muted-foreground">
                            {" "}
                            · {formatTime(a.createdAt)}
                          </span>
                        </p>
                        <AnswerItem
                          projectId={project.id}
                          id={a.id}
                          body={a.body}
                          edited={a.edited}
                          mine={a.userId === user.id}
                          myId={user.id}
                          boosts={answerBoosts.get(a.id) ?? []}
                          replies={a.replies.map((r) => ({
                            ...r,
                            when: formatShortDate(r.createdAt),
                            boosts: replyBoosts.get(r.id) ?? [],
                          }))}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </section>
      </Workspace>
    </PageFrame>
  );
}
