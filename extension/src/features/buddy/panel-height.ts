export const DEFAULT_PANEL_HEIGHT = 480;

export function panelSpace(
  viewportHeight: number,
  offset: number,
  margin: number,
): number {
  return Math.max(0, viewportHeight - offset - margin);
}

export function panelScale(content: number, space: number): number {
  return Math.min(1, space / content);
}
