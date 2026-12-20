export function joinClasses(base: string, extra?: string): string {
  return extra ? `${base} ${extra}` : base;
}
