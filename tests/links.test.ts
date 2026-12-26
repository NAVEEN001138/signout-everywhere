import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  type CheckIo,
  checkAll,
  checkTarget,
  classify,
  collectTargets,
  DEFAULT_OPTIONS,
  formatReport,
  type LinkTarget,
} from '../src/links.ts';
import { makeService } from './fixtures.ts';

const target = (url: string): LinkTarget => ({ url, usedBy: ['x: y'], domains: ['example.com'] });

/** Answers from a list instead of the network, and records requests and waits. */
function fakeIo(answers: Record<string, (Response | Error)[]>): CheckIo & {
  requests: string[];
  waits: number[];
} {
  const requests: string[] = [];
  const waits: number[] = [];
  return {
    requests,
    waits,
    fetch: async (url) => {
      requests.push(url);
      const answer = answers[url]?.shift();
      if (!answer) throw new Error(`Unexpected request: ${url}`);
      if (answer instanceof Error) throw answer;
      return answer;
    },
    sleep: async (ms) => {
      waits.push(ms);
    },
  };
}

const answer = (status: number, headers: Record<string, string> = {}): Response =>
  new Response(null, { status, headers });
const URL_A = 'https://example.com/a';

describe('classify', () => {
  it('never calls a refusal "gone"', () => {
    for (const status of [400, 403, 405, 429, 451, 503, 999]) {
      assert.equal(classify(status, URL_A, URL_A, false).outcome, 'blocked');
    }
    assert.equal(classify(404, URL_A, URL_A, false, true).outcome, 'blocked');
  });

  it('knows a missing page and a sign-in', () => {
    assert.equal(classify(404, URL_A, URL_A, false).outcome, 'gone');
    assert.equal(classify(410, URL_A, URL_A, false).outcome, 'gone');
    assert.equal(classify(401, URL_A, URL_A, false).outcome, 'login');
    assert.equal(classify(200, 'https://example.com/login?next=1', URL_A, true).outcome, 'login');
  });

  it('does not mistake words such as "author" or "blogging" for a sign-in', () => {
    for (const path of ['author', 'blogging-in', 'designing']) {
      assert.equal(classify(200, `https://example.com/${path}`, URL_A, true).outcome, 'moved');
    }
  });

  it('reports a move only when every redirect was permanent', () => {
    assert.equal(classify(200, 'https://example.com/b', URL_A, true).outcome, 'moved');
    assert.equal(classify(200, 'https://example.com/b', URL_A, false).outcome, 'ok');
  });
});

describe('checkTarget', () => {
  it('follows redirects inside the service', async () => {
    const io = fakeIo({
      [URL_A]: [answer(301, { location: '/b' })],
      'https://example.com/b': [answer(200)],
    });
    const result = await checkTarget(target(URL_A), DEFAULT_OPTIONS, io);
    assert.equal(result.outcome, 'moved');
    assert.match(result.detail, /example\.com\/b/);
  });

  it('never follows a redirect away from the service or to plain HTTP', async () => {
    for (const location of [
      'https://attacker.test/',
      'http://example.com/',
      'https://127.0.0.1/',
    ]) {
      const io = fakeIo({ [URL_A]: [answer(302, { location })] });
      const result = await checkTarget(target(URL_A), DEFAULT_OPTIONS, io);
      assert.equal(result.outcome, 'moved');
      assert.match(result.detail, /not followed/);
      assert.deepEqual(io.requests, [URL_A]);
    }
  });

  it('stops after too many redirects', async () => {
    const loop = Array.from({ length: 20 }, () => answer(302, { location: URL_A }));
    const result = await checkTarget(target(URL_A), DEFAULT_OPTIONS, fakeIo({ [URL_A]: loop }));
    assert.equal(result.outcome, 'unreachable');
  });

  it('waits longer each time after a temporary failure', async () => {
    const io = fakeIo({ [URL_A]: [answer(500), new Error('reset'), answer(200)] });
    const result = await checkTarget(target(URL_A), DEFAULT_OPTIONS, io);
    assert.equal(result.outcome, 'ok');
    assert.deepEqual(io.waits, [3_000, 6_000]);
  });

  it('waits as long as the site asks, and gives up when that is too long', async () => {
    const short = fakeIo({ [URL_A]: [answer(429, { 'retry-after': '7' }), answer(200)] });
    assert.equal((await checkTarget(target(URL_A), DEFAULT_OPTIONS, short)).outcome, 'ok');
    assert.deepEqual(short.waits, [7_000]);
    const long = fakeIo({ [URL_A]: [answer(429, { 'retry-after': '3600' })] });
    assert.equal((await checkTarget(target(URL_A), DEFAULT_OPTIONS, long)).outcome, 'blocked');
    assert.equal(long.requests.length, 1);
  });

  it('does not ask again after a plain refusal', async () => {
    const io = fakeIo({ [URL_A]: [answer(403)] });
    assert.equal((await checkTarget(target(URL_A), DEFAULT_OPTIONS, io)).outcome, 'blocked');
    assert.equal(io.requests.length, 1);
  });

  it('reports a network failure as unreachable', async () => {
    const io = fakeIo({ [URL_A]: [new Error('a'), new Error('b'), new Error('no route')] });
    const result = await checkTarget(target(URL_A), DEFAULT_OPTIONS, io);
    assert.deepEqual([result.outcome, result.detail], ['unreachable', 'no route']);
  });
});

describe('checkAll', () => {
  it('sends one request at a time to each site, across its subdomains', async () => {
    const targets = [
      'https://example.com/1',
      'https://help.example.com/2',
      'https://example.com/3',
    ];
    let active = 0;
    let most = 0;
    const io: CheckIo = {
      fetch: async () => {
        active += 1;
        most = Math.max(most, active);
        await new Promise((done) => setImmediate(done));
        active -= 1;
        return answer(200);
      },
      sleep: async () => {},
    };
    const results = await checkAll(targets.map(target), DEFAULT_OPTIONS, io);
    assert.equal(results.length, 3);
    assert.equal(most, 1);
  });
});

describe('collectTargets and formatReport', () => {
  it('requests a shared link once and names every use', () => {
    const targets = collectTargets([makeService()], []);
    assert.equal(targets.length, 2);
    assert.equal(targets.find(({ url }) => url.includes('help.'))?.usedBy.length, 2);
  });

  it('counts every result and explains problems', () => {
    const report = formatReport([
      { ...target(URL_A), outcome: 'ok', detail: 'HTTP 200' },
      { ...target('https://example.com/b'), outcome: 'gone', detail: 'HTTP 404' },
    ]);
    assert.match(report, /\| ok \| 1 \|/);
    assert.match(report, /\| gone \| 1 \|/);
    assert.match(report, /## gone\n\n- <https:\/\/example\.com\/b>: HTTP 404/);
  });
});
