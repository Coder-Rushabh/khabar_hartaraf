"use client";

import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
import { dismissToast, toast } from "@/components/ui/Toaster";
import { useFormStatus } from "react-dom";
import type { FormState } from "@/lib/form";
import { cn } from "@/lib/utils";

export const inputCls =
  "w-full rounded-md border border-line bg-surface px-3 py-2 text-[15px] outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20";
export const labelCls = "mb-1 block text-sm font-semibold";

export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form ref={ref} action={formAction} className={className}>
      {children}
      <FormMessage state={state} />
    </form>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (!state?.error && !state?.message) return null;
  return (
    <p
      role="status"
      className={cn(
        "mt-3 whitespace-pre-line rounded-md px-3 py-2 text-sm font-semibold",
        state.error ? "bg-red-500/10 text-red-600" : "bg-green-500/10 text-green-700 dark:text-green-400",
      )}
    >
      {state.error ?? state.message}
    </p>
  );
}

export function SubmitButton({
  children,
  className,
  name,
  value,
  variant = "primary",
}: {
  children: ReactNode;
  className?: string;
  name?: string;
  value?: string;
  variant?: "primary" | "secondary" | "danger";
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      className={cn(
        "inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-bold transition disabled:opacity-60",
        variant === "primary" && "bg-brand text-white hover:bg-brand-dark",
        variant === "secondary" && "border border-line bg-surface hover:border-brand",
        variant === "danger" && "bg-red-600 text-white hover:bg-red-700",
        className,
      )}
    >
      {pending ? "Please wait…" : children}
    </button>
  );
}

/**
 * A destructive button with an undo toast instead of a "Are you sure?" dialog.
 *
 * Clicking hides the row at once (the nearest tr / li / [data-row]) and shows
 * "Deleted · Undo". Nothing reaches the server until the toast runs out, is
 * closed, or the page is left; Undo just brings the row back. If the delete
 * fails, the row reappears with an error.
 */
export function ConfirmForm({
  action,
  id,
  label = "Delete",
}: {
  action: (fd: FormData) => Promise<void>;
  id: string;
  label?: string;
  /** Old confirm-dialog text. Kept so callers compile; the undo toast replaces it. */
  message?: string;
}) {
  const form = useRef<HTMLFormElement>(null);
  const pendingCommit = useRef<(() => void) | null>(null);

  // Leaving the page (or this row unmounting) commits right away.
  useEffect(() => () => pendingCommit.current?.(), []);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pendingCommit.current) return;
    const el = form.current!;
    const row = el.closest<HTMLElement>("tr, li, [data-row]");
    const fd = new FormData(el);
    const past = label.toLowerCase().startsWith("remove") ? "Removed" : "Deleted";
    if (row) row.hidden = true;
    el.querySelector("button")?.setAttribute("disabled", "");

    let settled = false;
    const restore = () => {
      if (row) row.hidden = false;
      el.querySelector("button")?.removeAttribute("disabled");
    };
    const commit = () => {
      if (settled) return;
      settled = true;
      cleanup();
      dismissToast(toastId, false);
      startTransition(async () => {
        try {
          await action(fd);
        } catch (err) {
          // redirect() after a delete is the router's job, not a failure
          if ((err as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) return;
          restore();
          toast({ message: `Couldn't ${label.toLowerCase()}. Please try again.` });
        }
      });
    };
    const undo = () => {
      if (settled) return;
      settled = true;
      cleanup();
      restore();
    };
    const cleanup = () => {
      pendingCommit.current = null;
      window.removeEventListener("pagehide", commit);
    };

    const toastId = toast({
      message: row ? past : `${past} in a few seconds`,
      action: { label: "Undo", onClick: undo },
      onDismiss: commit,
      duration: 5000,
    });
    pendingCommit.current = commit;
    window.addEventListener("pagehide", commit);
  }

  return (
    <form ref={form} action={() => {}} onSubmit={onSubmit}>
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        className="inline-flex items-center justify-center rounded-md bg-red-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-red-700 disabled:opacity-60"
      >
        {label}
      </button>
    </form>
  );
}
