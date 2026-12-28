import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { runCli } from '../src/args.ts';
import { build } from '../src/build.ts';
import { latestToday } from '../src/load.ts';

const HELP = `Checks the data and writes dist/services.json, dist/services.csv, dist/site/ and
dist/extension/.

Usage: npm run build -- [--drafts]

  --drafts  Also build translations that still need review (for example hi.html).
  --help    Show this text.

Exit codes: 0 built, 1 the data or a file has a problem, 2 wrong option.`;

await runCli(async () => {
  const { values } = parseArgs({
    options: { drafts: { type: 'boolean', default: false }, help: { type: 'boolean' } },
  });
  if (values.help) {
    console.log(HELP);
    return 0;
  }
  const root = resolve(import.meta.dirname, '..');
  const result = await build({
    root,
    outDir: join(root, 'dist'),
    today: latestToday(),
    includeDrafts: values.drafts,
  });
  console.log(`Built ${result.services} services into dist/:`);
  for (const file of result.files) console.log(`  ${file}`);
  if (result.skippedDrafts.length > 0) {
    console.log(`Left out draft translations: ${result.skippedDrafts.join(', ')} (use --drafts)`);
  }
  return 0;
});
