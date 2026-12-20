export function needsEmailConfirmation(data: unknown): boolean {
  return (
    typeof data === "object" &&
    data !== null &&
    "confirmEmail" in data &&
    data.confirmEmail === true
  );
}
