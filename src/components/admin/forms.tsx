"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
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
        "mt-3 rounded-md px-3 py-2 text-sm font-semibold",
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

/** A form that asks for confirmation before running a destructive action. */
export function ConfirmForm({
  action,
  id,
  label = "Delete",
  message = "Are you sure you want to delete this?",
}: {
  action: (fd: FormData) => Promise<void>;
  id: string;
  label?: string;
  message?: string;
}) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(message)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <SubmitButton variant="danger" className="px-3 py-1.5 text-xs">
        {label}
      </SubmitButton>
    </form>
  );
}
