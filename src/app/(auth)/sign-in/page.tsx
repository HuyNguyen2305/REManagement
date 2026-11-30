import { Wordmark } from "@/components/wordmark";
import { SignInForm } from "./sign-in-form";

const ERRORS: Record<string, string> = {
  deactivated: "This account has been deactivated. Ask an Admin to restore it.",
  link: "That sign-in link has expired or was already used. Request a new one.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <div className="hero-gradient min-h-dvh">
      <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 p-6">
        <Wordmark tone="light" className="h-5 self-start" />
        <h1 className="display-title text-3xl text-white">Sign in</h1>
        <div className="flex flex-col gap-4 rounded-lg border bg-card p-5 text-card-foreground">
          {error && ERRORS[error] && (
            <p role="alert" className="text-sm text-destructive">
              {ERRORS[error]}
            </p>
          )}
          <SignInForm />
        </div>
      </main>
    </div>
  );
}
