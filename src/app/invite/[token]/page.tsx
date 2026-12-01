import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { INVITE_PROBLEMS } from "@/lib/invite";
import { createClient } from "@/lib/supabase/server";
import { getInvitePreview } from "@/server/invites/queries";
import { AcceptForm } from "./accept-form";

// Public page: the link is the proof. Shows what the invite is for, then one button to join.
export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const invite = await getInvitePreview(token);
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  const problem = invite ? invite.problem : "invalid";

  return (
    <main className="mx-auto w-full max-w-lg px-4 py-12 sm:px-8">
      {invite && !problem ? (
        <>
          <p className="text-sm text-muted-foreground">You&apos;re invited</p>
          <h1 className="mt-1 text-2xl font-semibold break-words sm:text-3xl">
            {invite.projectName}
          </h1>
          <p className="mt-3 leading-relaxed text-muted-foreground">
            This invite is for{" "}
            <span className="font-medium break-all text-foreground">
              {invite.email}
            </span>
            .
          </p>
          <AcceptForm token={token} needsPassword={!user} />
        </>
      ) : (
        <>
          <h1 className="text-2xl font-semibold sm:text-3xl">
            Can&apos;t use this invite
          </h1>
          <p
            role="alert"
            className="mt-3 leading-relaxed text-muted-foreground"
          >
            {INVITE_PROBLEMS[problem!]}
          </p>
          <Link
            href="/"
            className={buttonVariants({
              variant: "outline",
              size: "lg",
              className: "mt-6 max-sm:h-11",
            })}
          >
            Go to REManagement
          </Link>
        </>
      )}
    </main>
  );
}
