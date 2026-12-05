export function tabKeyTarget(
  key: string,
  index: number,
  count: number,
): number | null {
  const last = count - 1;
  switch (key) {
    case "ArrowLeft":
      return index === 0 ? last : index - 1;
    case "ArrowRight":
      return index === last ? 0 : index + 1;
    case "Home":
      return 0;
    case "End":
      return last;
    default:
      return null;
  }
}
