import type { Service, Support } from './model.ts';
import { listEvidence, SUPPORT_VALUES } from './model.ts';

export const DATA_LICENCE = {
  id: 'CC0-1.0',
  url: 'https://creativecommons.org/publicdomain/zero/1.0/',
} as const;

export interface PublishedDataset {
  name: string;
  version: string;
  date: string;
  licence: typeof DATA_LICENCE;
  disclaimer: string;
  count: number;
  services: Omit<Service, '$schema'>[];
}

/** All check dates in an entry, oldest first. YYYY-MM-DD dates sort as text. */
function checkDates(service: Service): string[] {
  return listEvidence(service)
    .map(({ evidence }) => evidence.checked)
    .sort();
}

/** The oldest date in an entry: an entry is only as fresh as its oldest check. */
export function oldestCheck(service: Service): string {
  return checkDates(service)[0] ?? '';
}

/** The newest check date. Used as the dataset date so that a rebuild gives identical files. */
export function datasetDate(services: readonly Service[]): string {
  return services.flatMap(checkDates).sort().at(-1) ?? '';
}

export function countSupport(services: readonly Service[]): Record<Support, number> {
  const counts = Object.fromEntries(SUPPORT_VALUES.map((value) => [value, 0])) as Record<
    Support,
    number
  >;
  for (const service of services) counts[service.signOutEverywhere.support] += 1;
  return counts;
}

/** Makes the single-file dataset. Inherited evidence is written out so readers need no rule. */
export function publish(services: readonly Service[], version: string): PublishedDataset {
  return {
    name: 'signout-everywhere',
    version,
    date: datasetDate(services),
    licence: DATA_LICENCE,
    disclaimer:
      'Unofficial. Taken from public help pages on the dates shown. Services change without notice. Signing out does not prove that an account is safe.',
    count: services.length,
    services: services.map(({ $schema: _schema, ...service }) => {
      const { limits, evidence } = service.signOutEverywhere;
      if (!limits) return service;
      return {
        ...service,
        signOutEverywhere: {
          ...service.signOutEverywhere,
          limits: limits.map((limit) => ({ ...limit, evidence: limit.evidence ?? evidence })),
        },
      };
    }),
  };
}
