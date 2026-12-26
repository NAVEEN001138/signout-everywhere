import { listLinks, type GuidanceLink, type Service } from './model.ts';
import { hostBelongsTo } from './rules.ts';

/**
 * Checks links politely and says honestly what a script can and cannot tell.
 * It sends one plain request at a time to each site. If a site refuses, it stops there:
 * it never changes its name, adds browser headers, or tries to look like a person.
 */

export const OUTCOMES = ['ok', 'moved', 'login', 'blocked', 'gone', 'unreachable'] as const;
export type Outcome = (typeof OUTCOMES)[number];

export interface LinkTarget {
  url: string;
  /** Where the link is used, for example `github: pages.recovery.url`. */
  usedBy: string[];
  domains: readonly string[];
}

export interface LinkResult extends LinkTarget {
  outcome: Outcome;
  detail: string;
}

export interface CheckOptions {
  userAgent: string;
  timeoutMs: number;
  /** Pause between two requests to the same site. */
  delayMs: number;
  /** Extra attempts after a timeout, a network error, or a 5xx or 429 answer. */
  retries: number;
  /** Sites checked at the same time. Each site still gets one request at a time. */
  parallelSites: number;
}

export const DEFAULT_OPTIONS: CheckOptions = {
  userAgent: 'link-checker/0.1 (automated link check)',
  timeoutMs: 20_000,
  delayMs: 1_500,
  retries: 2,
  parallelSites: 8,
};

/** The outside world, passed in so that tests need no network and no waiting. */
export interface CheckIo {
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  sleep: (ms: number) => Promise<void>;
}

const MAX_REDIRECTS = 6;
const MAX_WAIT_MS = 60_000;
const LOGIN_PATH =
  /(?:^|[/_.-])(?:log-?in|sign-?in|sso|auth|oauth2?|authorize|authenticate|identifier|servicelogin|checkpoint)(?:$|[/_.?-])/i;
const LOGIN_HOST = /^(?:login|signin|auth|accounts?|sso|id|idmsa|profile)\./;

/** Joins repeated links so that each address is requested once. */
export function collectTargets(
  services: readonly Service[],
  guidance: readonly GuidanceLink[],
): LinkTarget[] {
  const targets = new Map<string, LinkTarget>();
  const add = (url: string, usedBy: string, domains: readonly string[]): void => {
    const known = targets.get(url);
    if (known) known.usedBy.push(usedBy);
    else targets.set(url, { url, usedBy: [usedBy], domains });
  };
  for (const service of services) {
    for (const { path, url } of listLinks(service)) {
      add(url, `${service.id}: ${path}`, service.domains);
    }
  }
  for (const link of guidance) add(link.url, `guidance: ${link.id}`, [link.host]);
  return [...targets.values()];
}

type Verdict = Pick<LinkResult, 'outcome' | 'detail'>;

/** Reads a final (non-redirect) answer. `finalUrl` is where the redirects ended. */
export function classify(
  status: number,
  finalUrl: string,
  original: string,
  isPermanentMove: boolean,
  isChallenge = false,
): Verdict {
  if (isChallenge) return { outcome: 'blocked', detail: `HTTP ${status}, bot check` };
  if (status === 401) return { outcome: 'login', detail: 'HTTP 401' };
  if (status === 404 || status === 410) return { outcome: 'gone', detail: `HTTP ${status}` };
  // Codes above 599 are not real HTTP: LinkedIn, for example, answers scripts with 999.
  if (status >= 500 && status < 600 && status !== 503)
    return { outcome: 'unreachable', detail: `HTTP ${status}` };
  if (status >= 400) return { outcome: 'blocked', detail: `HTTP ${status}` };
  if (finalUrl === original) return { outcome: 'ok', detail: `HTTP ${status}` };
  if (looksLikeLogin(finalUrl) && !looksLikeLogin(original)) {
    return { outcome: 'login', detail: `asks for sign-in at ${withoutQuery(finalUrl)}` };
  }
  if (isPermanentMove) return { outcome: 'moved', detail: `now at ${withoutQuery(finalUrl)}` };
  return { outcome: 'ok', detail: `HTTP ${status}, shown at ${withoutQuery(finalUrl)}` };
}

function looksLikeLogin(raw: string): boolean {
  const { hostname, pathname } = new URL(raw);
  return LOGIN_PATH.test(pathname) || LOGIN_HOST.test(hostname);
}

/** Query strings of login pages are long and can hold one-time values, so reports drop them. */
function withoutQuery(raw: string): string {
  const { origin, pathname } = new URL(raw);
  return origin + pathname;
}

function isChallenge(response: Response): boolean {
  return response.headers.get('cf-mitigated') === 'challenge';
}

function retryAfterMs(response: Response): number | null {
  const seconds = Number(response.headers.get('retry-after') ?? Number.NaN);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : null;
}

function describeError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  if (error.name === 'TimeoutError') return 'no answer in time';
  const { cause } = error;
  if (cause instanceof Error) return 'code' in cause ? String(cause.code) : cause.message;
  return error.message;
}

/** Follows redirects by hand, so that a link can never lead the checker off the service. */
async function visit(
  target: LinkTarget,
  options: CheckOptions,
  io: CheckIo,
): Promise<Verdict & { retryMs?: number | null }> {
  let current = target.url;
  let isPermanentMove = true;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (hop > 0) await io.sleep(options.delayMs);
    const response = await io.fetch(current, {
      redirect: 'manual',
      headers: { 'user-agent': options.userAgent, accept: 'text/html,*/*;q=0.5' },
      signal: AbortSignal.timeout(options.timeoutMs),
    });
    // Only the status and headers matter, so do not download the page.
    await response.body?.cancel();
    const location = response.headers.get('location');
    if (response.status < 300 || response.status >= 400 || !location) {
      const verdict = classify(
        response.status,
        current,
        target.url,
        isPermanentMove,
        isChallenge(response),
      );
      const isTemporary =
        response.status === 429 || (response.status >= 500 && response.status < 600);
      return isTemporary ? { ...verdict, retryMs: retryAfterMs(response) } : verdict;
    }
    isPermanentMove &&= response.status === 301 || response.status === 308;
    const next = new URL(location, current);
    if (next.protocol !== 'https:' || !hostBelongsTo(next.hostname, target.domains)) {
      const where = `${next.protocol}//${next.host}`;
      const isLogin = looksLikeLogin(next.href);
      return {
        outcome: isLogin ? 'login' : 'moved',
        detail: `leaves the service's listed domains for ${where} (not followed)`,
      };
    }
    current = next.href;
  }
  return { outcome: 'unreachable', detail: 'too many redirects' };
}

/** Checks one link, and tries again only after a temporary failure. */
export async function checkTarget(
  target: LinkTarget,
  options: CheckOptions,
  io: CheckIo,
): Promise<LinkResult> {
  for (let attempt = 0; ; attempt += 1) {
    let verdict: Verdict;
    let retryMs: number | null | undefined;
    try {
      ({ retryMs, ...verdict } = await visit(target, options, io));
    } catch (error) {
      verdict = { outcome: 'unreachable', detail: describeError(error) };
      retryMs = null;
    }
    const waitMs = retryMs ?? options.delayMs * 2 ** (attempt + 1);
    // A site that asks for a long wait gets left alone, not asked again early.
    if (retryMs === undefined || attempt >= options.retries || waitMs > MAX_WAIT_MS) {
      return { ...target, ...verdict };
    }
    await io.sleep(waitMs);
  }
}

/** Groups by listed domain, because a site's subdomains often share servers and limits. */
function siteOf({ url, domains }: LinkTarget): string {
  const { hostname } = new URL(url);
  return domains.find((domain) => hostBelongsTo(hostname, [domain])) ?? hostname;
}

/** Checks all links: several sites at once, but one request at a time for each site. */
export async function checkAll(
  targets: readonly LinkTarget[],
  options: CheckOptions,
  io: CheckIo,
  onResult: (result: LinkResult) => void = () => {},
): Promise<LinkResult[]> {
  const queues = [...Map.groupBy(targets, siteOf).values()];
  // Longest queue first, so one busy site does not run alone at the end.
  queues.sort((a, b) => b.length - a.length);
  const results: LinkResult[] = [];
  const work = async (): Promise<void> => {
    for (let queue = queues.shift(); queue; queue = queues.shift()) {
      for (const [index, target] of queue.entries()) {
        if (index > 0) await io.sleep(options.delayMs);
        const result = await checkTarget(target, options, io);
        results.push(result);
        onResult(result);
      }
    }
  };
  await Promise.all(Array.from({ length: options.parallelSites }, work));
  return results.sort((a, b) => (a.url < b.url ? -1 : 1));
}

const MEANING: Record<Outcome, string> = {
  ok: 'The page answered.',
  moved: 'The address has changed. Compare the new page, then update the link.',
  login: 'The page asks for a sign-in, which is normal for account settings.',
  blocked: 'The site refuses scripts. This says nothing about the link: open it by hand.',
  gone: 'The page is missing. Find the new one or mark the claim as unknown.',
  unreachable: 'No usable answer from this network. Try again later or open it by hand.',
};

/** Writes the summary as Markdown, which also reads well as plain text in a log. */
export function formatReport(results: readonly LinkResult[]): string {
  const lines = ['# Link check', '', '| Result | Links | Meaning |', '| --- | ---: | --- |'];
  for (const outcome of OUTCOMES) {
    const count = results.filter((result) => result.outcome === outcome).length;
    lines.push(`| ${outcome} | ${count} | ${MEANING[outcome]} |`);
  }
  lines.push(
    '',
    `${results.length} different links. "ok" does not prove that the steps are right.`,
  );
  for (const outcome of ['gone', 'moved', 'unreachable', 'blocked'] as const) {
    const found = results.filter((result) => result.outcome === outcome);
    if (found.length === 0) continue;
    lines.push('', `## ${outcome}`, '');
    for (const { url, detail, usedBy } of found) {
      lines.push(`- <${url}>: ${detail}. Used by ${usedBy.join('; ')}`);
    }
  }
  return `${lines.join('\n')}\n`;
}
