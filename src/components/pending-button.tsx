"use client";

import { useFormStatus } from "react-dom";

// A submit button that switches itself off while its form is being sent, so a double click cannot send it twice.
export function PendingButton({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={className}
    >
      {children}
    </button>
  );
}
