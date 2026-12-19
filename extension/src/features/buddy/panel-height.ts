export const DEFAULT_PANEL_HEIGHT = 480;
const MIN_PANEL_SCALE = 0.5;

export function panelScale(
  content: number,
  viewportHeight: number,
  offset: number,
  margin: number,
): number {
  const available = viewportHeight - offset - margin;
  return Math.max(MIN_PANEL_SCALE, Math.min(1, available / content));
}
