import { oldestCheck } from './dataset.ts';
import type { Service } from './model.ts';

/** One column per field that fits in a flat table. Limits and extra sources are only in the JSON. */
const COLUMNS: readonly [string, (service: Service) => string | undefined][] = [
  ['id', (s) => s.id],
  ['name', (s) => s.name],
  ['categories', (s) => s.categories.join('; ')],
  ['regions', (s) => s.regions?.join('; ')],
  ['domains', (s) => s.domains.join('; ')],
  ['sign_out_support', (s) => s.signOutEverywhere.support],
  ['sign_out_url', (s) => s.signOutEverywhere.url],
  ['sign_out_web_steps', (s) => s.signOutEverywhere.web?.join(' > ')],
  ['sign_out_app_steps', (s) => s.signOutEverywhere.app?.join(' > ')],
  ['sign_out_limits', (s) => s.signOutEverywhere.limits?.map((limit) => limit.text).join(' ')],
  ['password_change_signs_out_others', (s) => s.passwordChange.signsOutOthers],
  ['password_url', (s) => s.pages.password?.url],
  ['two_step_url', (s) => s.pages.twoStep?.url],
  ['connected_apps_url', (s) => s.pages.connectedApps?.url],
  ['recovery_url', (s) => s.pages.recovery?.url],
  ['source', (s) => s.signOutEverywhere.evidence.source],
  ['method', (s) => s.signOutEverywhere.evidence.method],
  ['oldest_check', oldestCheck],
];

/** Quotes a value for CSV. A leading formula character is neutralised for spreadsheet programs. */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function toCsv(services: readonly Service[]): string {
  const rows = [
    COLUMNS.map(([name]) => name),
    ...services.map((service) => COLUMNS.map(([, read]) => csvCell(read(service) ?? ''))),
  ];
  return `${rows.map((row) => row.join(',')).join('\r\n')}\r\n`;
}
