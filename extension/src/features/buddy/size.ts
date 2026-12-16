import type { BuddySize } from "@/shared/types";

export const PLAYER_HEIGHT = 44;

export const PLAYER_SCALE: Record<BuddySize, number> = {
  small: 0.85,
  medium: 1,
  large: 1.25,
};

export function playerHeight(size: BuddySize): number {
  return Math.round(PLAYER_HEIGHT * PLAYER_SCALE[size]);
}

export function panelOffset(
  size: BuddySize,
  margin: number,
  gap: number,
  menuHeight: number,
): number {
  return margin + playerHeight(size) + gap + menuHeight + gap;
}
