import { getAdSlots } from "@/lib/data";
import { cn } from "@/lib/utils";
import { AdCode } from "./ClientCode";

/**
 * A fixed-size ad space. The box is always reserved (so the page never jumps);
 * it shows the code pasted in Admin → Ad slots when that slot is switched on.
 */
export async function Ad({ slot, className }: { slot: string; className?: string }) {
  const slots = await getAdSlots();
  const ad = slots[slot];
  const live = ad?.is_active && ad.code?.trim();
  return (
    <div
      className={cn(
        "grid place-items-center overflow-hidden rounded-md text-xs text-muted",
        !live && "border border-dashed border-line bg-surface",
        className,
      )}
      data-ad-slot={slot}
    >
      {live ? <AdCode html={ad.code!} /> : <span>विज्ञापन</span>}
    </div>
  );
}
