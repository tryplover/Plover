import { cleanBlocklist } from "@/features/blocking/domains";
import { enforcedBlocklist, type Plan } from "@/features/plan/limits";

function union(first: string[], second: string[]): string[] {
  return [...new Set([...first, ...second])];
}

export function sitesToBlock(
  plan: Plan,
  heldSites: string[],
  blocklist: string[],
): string[] {
  return enforcedBlocklist(plan, union(heldSites, cleanBlocklist(blocklist)));
}

export function holdSites(heldSites: string[], blocked: string[]): string[] {
  return union(heldSites, blocked);
}

export function removedButBlocked(
  plan: Plan,
  heldSites: string[],
  blocklist: string[],
): string[] {
  const listed = cleanBlocklist(blocklist);
  return sitesToBlock(plan, heldSites, blocklist).filter(
    (site) => !listed.includes(site),
  );
}
