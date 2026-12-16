export function httpHostname(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:")
      return null;
    return parsed.hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function hostMatchesDomain(host: string, domain: string): boolean {
  const name = host.replace(/\.$/, "");
  return name === domain || name.endsWith(`.${domain}`);
}
