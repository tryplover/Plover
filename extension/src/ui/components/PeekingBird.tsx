import type { BuddyAnimationState } from "@/shared/types";
import { BUDDY_LABEL } from "@/ui/components/buddy-label";
import { SandyBird } from "@/ui/components/SandyBird";

export function PeekingBird({ state }: { state: BuddyAnimationState }) {
  return (
    <div
      className={
        "plover-peek-bird" + (state === "celebrating" ? " is-celebrating" : "")
      }
      role="img"
      aria-label={BUDDY_LABEL[state]}
      title={BUDDY_LABEL[state]}
    >
      <SandyBird />
    </div>
  );
}
