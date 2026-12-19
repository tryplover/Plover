import { hostMatchesDomain, httpHostname } from "@/shared/host";
import type { Settings } from "@/shared/types";

export function isBuddyVisible(
  url: string | undefined,
  settings: Settings,
): boolean {
  if (!url || settings.hideEverywhere) return false;
  const host = httpHostname(url);
  if (!host) return false;
  return !settings.hiddenSites.some((site) => hostMatchesDomain(host, site));
}

export function nearestCorner(
  pointX: number,
  pointY: number,
  width: number,
  height: number,
): Settings["buddyCorner"] {
  const vertical = pointY < height / 2 ? "top" : "bottom";
  const horizontal = pointX < width / 2 ? "left" : "right";
  return `${vertical}-${horizontal}`;
}

export function showDragHint(
  open: boolean,
  seen: boolean,
  shownThisOpen: boolean,
): boolean {
  return open && (!seen || shownThisOpen);
}
