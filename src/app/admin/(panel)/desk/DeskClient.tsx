"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useOptimistic, type ReactNode } from "react";

const HiddenRows = createContext<ReadonlySet<string>>(new Set());

/**
 * The bulk review form. Every decision moves the selected items out of the
 * current tab, so they are hidden optimistically the moment the editor clicks;
 * the server refresh then replaces the list (or brings rows back on failure).
 */
export function ReviewForm({
  id,
  action,
  className,
  children,
}: {
  id: string;
  action: (fd: FormData) => Promise<void>;
  className?: string;
  children: ReactNode;
}) {
  const [hidden, hide] = useOptimistic<ReadonlySet<string>, string[]>(new Set(), (cur, ids) => new Set([...cur, ...ids]));
  return (
    <HiddenRows.Provider value={hidden}>
      <form
        id={id}
        className={className}
        action={async (fd) => {
          const ids = fd.getAll("ids").filter((v): v is string => typeof v === "string");
          if (ids.length && fd.get("decision")) hide(ids);
          await action(fd);
        }}
      >
        {children}
      </form>
    </HiddenRows.Provider>
  );
}

/** A list row that disappears while its review decision is in flight. */
export function OptimisticRow({ id, children }: { id: string; children: ReactNode }) {
  return useContext(HiddenRows).has(id) ? null : children;
}

/** Re-render the page every few seconds while the worker has stories in hand. */
export function AutoRefresh({ active, seconds = 8 }: { active: boolean; seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(t);
  }, [active, seconds, router]);
  return null;
}

/** Toggles every enabled checkbox named "ids" inside the form with the given id. */
export function SelectAll({ formId }: { formId: string }) {
  return (
    <label className="inline-flex items-center gap-2 text-sm font-semibold">
      <input
        type="checkbox"
        className="size-4 accent-brand"
        onChange={(e) => {
          const form = document.getElementById(formId);
          form?.querySelectorAll<HTMLInputElement>('input[name="ids"]:not(:disabled)').forEach((box) => {
            box.checked = e.currentTarget.checked;
          });
        }}
      />
      Select all
    </label>
  );
}
