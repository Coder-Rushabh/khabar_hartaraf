"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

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
