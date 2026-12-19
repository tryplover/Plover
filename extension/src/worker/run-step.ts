export async function runStep(
  name: string,
  step: () => Promise<unknown>,
): Promise<void> {
  try {
    await step();
  } catch (error) {
    console.error(`Plover step failed: ${name}`, error);
  }
}
