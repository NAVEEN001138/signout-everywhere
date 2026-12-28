import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { build } from '../src/build.ts';
import { DataError, latestToday, loadDataset } from '../src/load.ts';
import { makeService } from './fixtures.ts';

const ROOT = resolve(import.meta.dirname, '..');
let temporary = '';

before(async () => {
  temporary = await mkdtemp(join(tmpdir(), 'signout-everywhere-'));
});
after(async () => {
  await rm(temporary, { recursive: true, force: true });
});

/** Makes a small copy of the project with invented data in its own folder. */
async function makeProject(name: string, files: Record<string, string>): Promise<string> {
  const root = join(temporary, name);
  await mkdir(join(root, 'data', 'services'), { recursive: true });
  await Promise.all([
    cp(join(ROOT, 'schema'), join(root, 'schema'), { recursive: true }),
    cp(join(ROOT, 'site'), join(root, 'site'), { recursive: true }),
    cp(join(ROOT, 'extension'), join(root, 'extension'), { recursive: true }),
    cp(join(ROOT, 'package.json'), join(root, 'package.json')),
    cp(join(ROOT, 'data', 'guidance.json'), join(root, 'data', 'guidance.json')),
    writeFile(join(root, 'data', 'approved-domains.json'), '["example.com"]'),
    ...Object.entries(files).map(([file, text]) =>
      writeFile(join(root, 'data', 'services', file), text),
    ),
  ]);
  // The real list names real services, and this project has none of them.
  await writeFile(join(root, 'extension', 'config.json'), '{ "alsoOn": {} }');
  return root;
}

async function readTree(directory: string): Promise<Record<string, string>> {
  const names = await readdir(directory, { recursive: true, withFileTypes: true });
  const files = names.filter((entry) => entry.isFile());
  const pairs = files.map(async (entry): Promise<[string, string]> => {
    const path = join(entry.parentPath, entry.name);
    return [path.slice(directory.length), await readFile(path, 'utf8')];
  });
  return Object.fromEntries(await Promise.all(pairs));
}

describe('build', () => {
  it('gives the same files twice', async () => {
    const options = { root: ROOT, today: latestToday(), includeDrafts: true };
    await build({ ...options, outDir: join(temporary, 'one') });
    await build({ ...options, outDir: join(temporary, 'two') });
    const [one, two] = await Promise.all([
      readTree(join(temporary, 'one')),
      readTree(join(temporary, 'two')),
    ]);
    assert.ok(Object.keys(one).length >= 9);
    assert.deepEqual(one, two);
  });

  it('gives the same files after a checkout with Windows line endings', async () => {
    const text = JSON.stringify(makeService());
    const unix = await makeProject('unix', { 'example-chat.json': text });
    const windows = await makeProject('windows', { 'example-chat.json': text });
    for (const folder of ['site', 'extension']) {
      for (const name of await readdir(join(windows, folder), { recursive: true })) {
        if (!/\.(?:css|js|json)$/.test(name)) continue;
        const path = join(windows, folder, name);
        const content = (await readFile(path, 'utf8')).replaceAll('\r\n', '\n');
        await writeFile(path, content.replaceAll('\n', '\r\n'));
      }
    }
    const today = latestToday();
    for (const root of [unix, windows]) {
      await build({ root, outDir: join(root, 'dist'), today, includeDrafts: true });
    }
    assert.deepEqual(await readTree(join(windows, 'dist')), await readTree(join(unix, 'dist')));
  });

  it('leaves out a draft translation and says so', async () => {
    const outDir = join(temporary, 'ready-only');
    const result = await build({ root: ROOT, outDir, today: latestToday(), includeDrafts: false });
    assert.deepEqual(result.skippedDrafts, ['hi']);
    assert.ok(!result.files.includes('site/hi.html'));
  });

  it('builds an extension with the project version and every file it loads', async () => {
    const outDir = join(temporary, 'extension');
    await build({ root: ROOT, outDir, today: latestToday(), includeDrafts: false });
    const files = await readTree(join(outDir, 'extension'));
    const names = Object.keys(files).map((name) => name.slice(1).replaceAll('\\', '/'));
    const text = (name: string): string => files[join('/', name)] ?? '';
    const { version } = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8'));
    assert.equal(JSON.parse(text('manifest.json')).version, version);
    const loaded = [...text('popup.html').matchAll(/<(?:script|link)[^>]*(?:src|href)="([^"]+)"/g)];
    const imported = names
      .filter((name) => name.endsWith('.js'))
      .flatMap((name) => [...text(name).matchAll(/from '\.\/([^']+)'/g)]);
    assert.ok(loaded.length === 3 && imported.length >= 4);
    for (const [, name = ''] of [...loaded, ...imported]) assert.ok(names.includes(name), name);
  });

  it('refuses a version that a browser cannot read', async () => {
    const root = await makeProject('beta', { 'example-chat.json': JSON.stringify(makeService()) });
    await writeFile(join(root, 'package.json'), '{ "version": "1.0.0-beta.1" }');
    const options = {
      root,
      outDir: join(root, 'dist'),
      today: latestToday(),
      includeDrafts: false,
    };
    await assert.rejects(build(options), /cannot have the version "1\.0\.0-beta\.1"/);
  });

  it('gives the offline copy a list that matches the built files', async () => {
    const outDir = join(temporary, 'offline');
    const result = await build({ root: ROOT, outDir, today: latestToday(), includeDrafts: false });
    const worker = await readFile(join(outDir, 'site', 'sw.js'), 'utf8');
    assert.doesNotMatch(worker, /__/);
    const found = worker.match(/const FILES = (\[.*?\]);/s)?.[1] ?? '';
    const listed = (JSON.parse(found) as string[]).filter((name) => name !== './');
    const built = result.files.filter((name) => name.startsWith('site/') && name !== 'site/sw.js');
    assert.deepEqual(listed.map((name) => `site/${name}`).sort(), built);
  });
});

describe('loadDataset', () => {
  it('accepts the real data', async () => {
    const { services } = await loadDataset(ROOT, latestToday());
    assert.ok(services.length > 0);
  });

  it('reports every problem at once, with the file name', async () => {
    const good = makeService();
    const { evidence: _evidence, ...noEvidence } = good.signOutEverywhere;
    const root = await makeProject('broken', {
      'example-chat.json': JSON.stringify({ ...good, signOutEverywhere: noEvidence }),
      'broken.json': '{ not json',
      'extra.json': JSON.stringify({ ...good, id: 'extra', name: 'Extra', surprise: true }),
      'huge.json': JSON.stringify({ text: 'x'.repeat(70_000) }),
      'notes.txt': 'hello',
    });
    await assert.rejects(loadDataset(root, latestToday()), (error: unknown) => {
      assert.ok(error instanceof DataError);
      const text = error.problems.join('\n');
      assert.match(text, /example-chat\.json: \/signOutEverywhere .*evidence/);
      assert.match(text, /broken\.json: /);
      assert.match(text, /extra\.json: .*additional properties/);
      assert.match(text, /huge\.json: file is \d+ bytes; the limit is/);
      assert.match(text, /notes\.txt: only \.json/);
      return true;
    });
  });

  it('needs a reason for "unknown", and steps for "yes"', async () => {
    const good = makeService();
    const { evidence, summary } = good.signOutEverywhere;
    const root = await makeProject('rules', {
      'one.json': JSON.stringify({
        ...good,
        id: 'one',
        name: 'One',
        signOutEverywhere: { support: 'unknown', summary, evidence },
      }),
      'two.json': JSON.stringify({
        ...good,
        id: 'two',
        name: 'Two',
        signOutEverywhere: { support: 'yes', summary, evidence },
      }),
    });
    await assert.rejects(loadDataset(root, latestToday()), (error: unknown) => {
      assert.ok(error instanceof DataError);
      const text = error.problems.join('\n');
      assert.match(text, /one\.json: .*'reason'/);
      assert.match(text, /two\.json: .*'web'/);
      return true;
    });
  });
});

describe('latestToday', () => {
  it('accepts the date in the earliest time zone', () => {
    assert.equal(latestToday(new Date('2026-03-01T11:00:00Z')), '2026-03-02');
    assert.equal(latestToday(new Date('2026-03-01T09:00:00Z')), '2026-03-01');
  });
});
