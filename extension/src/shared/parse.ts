export type Parser<T> = (raw: unknown) => T | undefined;

export function isRecord(raw: unknown): raw is Record<string, unknown> {
  return typeof raw === "object" && raw !== null && !Array.isArray(raw);
}

export function parseString(raw: unknown): string | undefined {
  return typeof raw === "string" ? raw : undefined;
}

export function parseNumber(raw: unknown): number | undefined {
  return typeof raw === "number" && Number.isFinite(raw) ? raw : undefined;
}

export function parseBoolean(raw: unknown): boolean | undefined {
  return typeof raw === "boolean" ? raw : undefined;
}

export function parseNullable<T>(parser: Parser<T>): Parser<T | null> {
  return (raw) => (raw === null ? null : parser(raw));
}

export function parseOneOf<T extends string>(
  allowed: Record<T, true>,
): Parser<T> {
  return (raw) =>
    typeof raw === "string" && Object.hasOwn(allowed, raw)
      ? (raw as T)
      : undefined;
}

export function parseArray<T>(parser: Parser<T>): Parser<T[]> {
  return (raw) => {
    if (!Array.isArray(raw)) return undefined;
    const items: unknown[] = raw;
    const out: T[] = [];
    for (const item of items) {
      const parsed = parser(item);
      if (parsed !== undefined) out.push(parsed);
    }
    return out;
  };
}

export function parseAll<T>(parser: Parser<T>): Parser<T[]> {
  const parseItems = parseArray(parser);
  return (raw) => {
    const items = parseItems(raw);
    return Array.isArray(raw) && items?.length === raw.length
      ? items
      : undefined;
  };
}

export function parseStringArray(raw: unknown): string[] | undefined {
  return parseArray(parseString)(raw);
}

export function parseNumberRecord(
  raw: unknown,
): Record<string, number> | undefined {
  if (!isRecord(raw)) return undefined;
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw)) {
    const parsed = parseNumber(value);
    if (parsed !== undefined) out[key] = parsed;
  }
  return out;
}

const OPTIONAL = Symbol("optional");

export type FieldParser<T> = Parser<T> & { [OPTIONAL]?: true };

export function parseOptional<T>(
  parser: Parser<T>,
): FieldParser<T | undefined> {
  const optional: FieldParser<T | undefined> = (raw) => parser(raw);
  optional[OPTIONAL] = true;
  return optional;
}

type Shape<T> = { [K in keyof T]-?: FieldParser<T[K]> };

export function parseObject<T extends object>(
  shape: Shape<T>,
  defaults: { [K in keyof T]?: T[K] },
): Parser<T> {
  const fields = Object.entries<FieldParser<unknown>>(shape);
  const fallbacks: Record<string, unknown> = defaults;
  return (raw) => {
    if (!isRecord(raw)) return undefined;
    const out: Record<string, unknown> = {};
    for (const [key, parser] of fields) {
      const parsed = parser(raw[key]);
      if (parsed !== undefined) out[key] = parsed;
      else if (parser[OPTIONAL]) continue;
      else if (fallbacks[key] !== undefined) out[key] = fallbacks[key];
      else return undefined;
    }
    return out as T;
  };
}
