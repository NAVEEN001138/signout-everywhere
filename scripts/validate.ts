import { resolve } from 'node:path';
import { runCli } from '../src/args.ts';
import { countSupport } from '../src/dataset.ts';
import { loadDataset, latestToday } from '../src/load.ts';
import { listEvidence } from '../src/model.ts';

await runCli(async () => {
  const root = resolve(import.meta.dirname, '..');
  const { services, guidance } = await loadDataset(root, latestToday());
  const claims = services.reduce((sum, service) => sum + listEvidence(service).length, 0);
  const counts = Object.entries(countSupport(services))
    .map(([support, count]) => `${support} ${count}`)
    .join(', ');
  console.log(`${services.length} services are valid (${counts}).`);
  console.log(`${claims} sourced claims, ${guidance.length} guidance links.`);
  return 0;
});
