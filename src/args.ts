/** Exit codes used by every script. */
export const EXIT = { ok: 0, failed: 1, usage: 2 } as const;

/** Runs a script body and turns any error into a clear message and the right exit code. */
export async function runCli(main: () => Promise<number>): Promise<void> {
  try {
    process.exitCode = await main();
  } catch (error) {
    const isUsage =
      error instanceof TypeError && 'code' in error && String(error.code).startsWith('ERR_PARSE');
    console.error(error instanceof Error ? error.message : String(error));
    if (isUsage) console.error('Run the command with --help to see the options.');
    process.exitCode = isUsage ? EXIT.usage : EXIT.failed;
  }
}
