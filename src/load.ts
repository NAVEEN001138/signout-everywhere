import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';
import type { GuidanceLink, Service } from './model.ts';
import { checkCollection, checkGuidance, checkService } from './rules.ts';

/** Contributed files are small. A larger one is a mistake or an attack. */
const MAX_FILE_BYTES = 64 * 1024;

export interface Dataset {
  services: Service[];
  guidance: GuidanceLink[];
}

export class DataError extends Error {
  readonly problems: readonly string[];

  constructor(problems: readonly string[]) {
    super(
      `The data has ${problems.length} problem(s):\n${problems.map((p) => `- ${p}`).join('\n')}`,
    );
    this.name = 'DataError';
    this.problems = problems;
  }
}

async function readJson(path: string): Promise<unknown> {
  const { size } = await stat(path);
  if (size > MAX_FILE_BYTES) {
    throw new Error(`file is ${size} bytes; the limit is ${MAX_FILE_BYTES}`);
  }
  return JSON.parse(await readFile(path, 'utf8'));
}

/** Reads and checks every data file. Throws one DataError that lists every problem found. */
export async function loadDataset(root: string, today: string): Promise<Dataset> {
  const ajv = new Ajv2020({ allErrors: true });
  const [serviceSchema, guidanceSchema] = await Promise.all([
    readJson(join(root, 'schema', 'service.schema.json')),
    readJson(join(root, 'schema', 'guidance.schema.json')),
  ]);
  const isService = ajv.compile<Service>(serviceSchema as object);
  const isGuidance = ajv.compile<{ links: GuidanceLink[] }>(guidanceSchema as object);

  const problems: string[] = [];
  const approved = (await readJson(join(root, 'data', 'approved-domains.json'))) as string[];
  const guidance = await readJson(join(root, 'data', 'guidance.json'));
  if (isGuidance(guidance)) {
    problems.push(...checkGuidance(guidance.links, today));
  } else {
    problems.push(`data/guidance.json: ${ajv.errorsText(isGuidance.errors)}`);
  }

  const directory = join(root, 'data', 'services');
  const services: Service[] = [];
  for (const fileName of (await readdir(directory)).sort()) {
    if (!fileName.endsWith('.json')) {
      problems.push(`${fileName}: only .json files belong in data/services`);
      continue;
    }
    try {
      const service = await readJson(join(directory, fileName));
      if (isService(service)) {
        services.push(service);
        const context = { fileName, approvedDomains: approved, today };
        problems.push(...checkService(service, context).map((p) => `${fileName}: ${p}`));
      } else {
        for (const error of isService.errors ?? []) {
          problems.push(`${fileName}: ${error.instancePath || '/'} ${error.message}`);
        }
      }
    } catch (error) {
      problems.push(`${fileName}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  problems.push(...checkCollection(services, approved));
  if (problems.length > 0 || !isGuidance(guidance)) throw new DataError(problems);
  services.sort((a, b) => (a.id < b.id ? -1 : 1));
  return { services, guidance: guidance.links };
}

/**
 * The latest date that is "today" anywhere on Earth (UTC+14). A contributor in India may write a
 * date that a server on UTC has not reached yet, and that is not a mistake.
 */
export function latestToday(now: Date = new Date()): string {
  return new Date(now.getTime() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
