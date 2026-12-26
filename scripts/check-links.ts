import { appendFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { EXIT, runCli } from '../src/args.ts';
import { checkAll, collectTargets, DEFAULT_OPTIONS, formatReport } from '../src/links.ts';
import { latestToday, loadDataset } from '../src/load.ts';

const HELP = `Requests every link in the data and reports what answered. It changes nothing.

Usage: npm run links -- [options]

  --only <id>          Check one service, for example --only github
  --json <file>        Also write all results to a file
  --user-agent <text>  Name sent to the sites (default: ${DEFAULT_OPTIONS.userAgent})
  --fail-on-gone       Exit with 1 when a link is gone
  --help               Show this text

In GitHub Actions the report is also added to the job summary.
Exit codes: 0 finished, 1 the data is invalid or (with --fail-on-gone) a link is gone, 2 wrong option.`;

await runCli(async () => {
  const { values } = parseArgs({
    options: {
      only: { type: 'string' },
      json: { type: 'string' },
      'user-agent': { type: 'string', default: DEFAULT_OPTIONS.userAgent },
      'fail-on-gone': { type: 'boolean', default: false },
      help: { type: 'boolean' },
    },
  });
  if (values.help) {
    console.log(HELP);
    return EXIT.ok;
  }
  // Loading runs every data rule, so only HTTPS links on approved domains are requested.
  const { services, guidance } = await loadDataset(
    resolve(import.meta.dirname, '..'),
    latestToday(),
  );
  const chosen = values.only ? services.filter(({ id }) => id === values.only) : services;
  if (chosen.length === 0) {
    console.error(`No service has the id "${values.only}". Look in data/services for the names.`);
    return EXIT.usage;
  }
  const targets = collectTargets(chosen, values.only ? [] : guidance);
  console.log(`Checking ${targets.length} links, one at a time for each site.`);
  let finished = 0;
  const results = await checkAll(
    targets,
    { ...DEFAULT_OPTIONS, userAgent: values['user-agent'] },
    { fetch, sleep: (ms) => sleep(ms) },
    ({ outcome, url }) => {
      finished += 1;
      console.log(`${finished}/${targets.length} ${outcome} ${url}`);
    },
  );
  const report = formatReport(results);
  console.log(`\n${report}`);
  if (values.json) await writeFile(values.json, `${JSON.stringify(results, null, 2)}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, report);
  const hasGone = results.some(({ outcome }) => outcome === 'gone');
  return hasGone && values['fail-on-gone'] ? EXIT.failed : EXIT.ok;
});
