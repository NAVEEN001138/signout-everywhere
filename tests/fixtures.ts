import type { Evidence, Service } from '../src/model.ts';

/** Invented data. "Example Chat" does not exist. */
export const EVIDENCE: Evidence = {
  source: 'https://help.example.com/sessions',
  checked: '2026-01-10',
  method: 'official-docs',
};

export function makeService(changes: Partial<Service> = {}): Service {
  return {
    id: 'example-chat',
    name: 'Example Chat',
    covers: 'Accounts for an invented chat app',
    domains: ['example.com'],
    categories: ['chat'],
    signOutEverywhere: {
      support: 'yes',
      summary: 'One button ends every session.',
      url: 'https://www.example.com/devices',
      web: ['Open Settings', 'Choose Sign out everywhere'],
      evidence: EVIDENCE,
    },
    passwordChange: { signsOutOthers: 'unknown', evidence: EVIDENCE },
    pages: {},
    ...changes,
  };
}
