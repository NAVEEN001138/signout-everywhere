import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { EXIT, runCli } from '../src/args.ts';
import { countSupport } from '../src/dataset.ts';
import { loadDataset, latestToday } from '../src/load.ts';
import { listEvidence } from '../src/model.ts';

const HELP = `Checks every service file against the schema and the safety rules.

Usage: npm run validate

Exit codes: 0 all valid, 1 a file has a problem, 2 wrong option.`;

await runCli(async () => {
  const { values } = parseArgs({ options: { help: { type: 'boolean' } } });
  if (values.help) {
    console.log(HELP);
    return EXIT.ok;
  }
  const root = resolve(import.meta.dirname, '..');
  const { services, guidance } = await loadDataset(root, latestToday());
  const claims = services.reduce((sum, service) => sum + listEvidence(service).length, 0);
  const counts = Object.entries(countSupport(services))
    .map(([support, count]) => `${support} ${count}`)
    .join(', ');
  console.log(`${services.length} services are valid (${counts}).`);
  console.log(`${claims} sourced claims, ${guidance.length} guidance links.`);
  return EXIT.ok;
});
