export const DEFAULT_PANEL_HEIGHT = 480;

export function panelScale(
  content: number,
  viewportHeight: number,
  offset: number,
  margin: number,
): number {
  const available = viewportHeight - offset - margin;
  return Math.min(1, Math.max(0, available) / content);
}
