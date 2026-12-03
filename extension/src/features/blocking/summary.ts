export function blockingSummary(blocklist: string[]): string {
  return blocklist.length <= 2
    ? `Blocking ${blocklist.join(", ")}`
    : `Blocking ${blocklist.length} sites`;
}
