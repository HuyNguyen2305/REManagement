import type { FormEvent, TransitionStartFunction } from "react";

// React 19 empties an uncontrolled form after its `action` finishes, even when the server refused it,
// so a typo wipes everything typed. Submitting by hand keeps the fields; the caller clears them on success.
export function submitKeeping(
  dispatch: (formData: FormData) => void,
  start: TransitionStartFunction,
) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    start(() => dispatch(formData));
  };
}
