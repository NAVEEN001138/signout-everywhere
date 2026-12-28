import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { toCsv } from './csv.ts';
import { publish } from './dataset.ts';
import type { Translation } from './i18n.ts';
import { compareTranslations } from './i18n.ts';
import { type Dataset, loadDataset } from './load.ts';
import { renderPage } from './render.ts';
import { type PopupText, renderPopup } from './render-popup.ts';
import { checkLink } from './rules.ts';

export interface BuildOptions {
  root: string;
  outDir: string;
  today: string;
  /** Also build translations that a native speaker has not reviewed yet. */
  includeDrafts: boolean;
}

export interface BuildResult {
  services: number;
  files: string[];
  skippedDrafts: string[];
}

const COPIED = ['style.css', 'logic.js', 'list.js', 'app.js'];
const POPUP_SHARED = ['style.css', 'logic.js', 'list.js'];
const POPUP_OWN = ['popup.css', 'popup.js', 'match.js'];
const ICON_SIZES = [16, 32, 48, 128];

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, 'utf8')) as T;
}

/** Git may check text out with CRLF. Output must not depend on that. */
async function readText(path: string): Promise<string> {
  return (await readFile(path, 'utf8')).replaceAll('\r\n', '\n');
}

async function loadTranslations(directory: string): Promise<Translation[]> {
  const names = (await readdir(directory)).filter((name) => name.endsWith('.json')).sort();
  const all = await Promise.all(names.map((name) => readJson<Translation>(join(directory, name))));
  const english = all.find((entry) => entry.language.code === 'en');
  if (!english) throw new Error('site/i18n/en.json is missing');
  const problems = all.flatMap((entry) => compareTranslations(english, entry));
  if (problems.length > 0) throw new Error(`Translation problems:\n- ${problems.join('\n- ')}`);
  return all;
}

function serviceWorker(source: string, files: ReadonlyMap<string, string>): string {
  const hash = createHash('sha256');
  const names = [...files.keys()].sort();
  for (const name of names) hash.update(`${name}\0${files.get(name)}\0`);
  // './' is the address people open; index.html is the file behind it.
  const list = ['./', ...names].map((name) => JSON.stringify(name)).join(', ');
  return source
    .replace("'__FILES__'", list)
    .replace('__VERSION__', hash.digest('hex').slice(0, 16));
}

/** A browser accepts only numbers in a version, so 1.0.0-beta.1 cannot be packed. */
function extensionManifest(manifest: Record<string, unknown>, version: string): string {
  if (!/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error(`package.json: an extension cannot have the version "${version}"`);
  }
  return `${JSON.stringify({ ...manifest, version }, null, 2)}\n`;
}

/** Everything the browser extension needs, in one flat folder that can be loaded or zipped. */
async function buildExtension(
  root: string,
  version: string,
  content: Dataset & { translation: Translation },
): Promise<Map<string, string | Uint8Array>> {
  const folder = join(root, 'extension');
  const [manifest, popupText, { alsoOn }] = await Promise.all([
    readJson<Record<string, unknown>>(join(folder, 'manifest.json')),
    readJson<PopupText>(join(folder, 'text.json')),
    readJson<{ alsoOn: Record<string, string[]> }>(join(folder, 'config.json')),
  ]);
  const files = new Map<string, string | Uint8Array>([
    ['manifest.json', extensionManifest(manifest, version)],
    ['popup.html', renderPopup({ ...content, popupText, alsoOn })],
  ]);
  for (const name of POPUP_SHARED) files.set(name, await readText(join(root, 'site', name)));
  for (const name of POPUP_OWN) files.set(name, await readText(join(folder, name)));
  for (const size of ICON_SIZES) {
    const name = `icons/${size}.png`;
    files.set(name, await readFile(join(folder, name)));
  }
  return files;
}

/** Checks the data, then writes the dataset files, the page and the browser extension. Same input, same bytes. */
export async function build(options: BuildOptions): Promise<BuildResult> {
  const { root, outDir, today, includeDrafts } = options;
  const site = join(root, 'site');
  const { version } = await readJson<{ version: string }>(join(root, 'package.json'));
  const { reportUrl } = await readJson<{ reportUrl: string | null }>(join(site, 'config.json'));
  if (reportUrl) {
    const problems = checkLink(reportUrl, [new URL(reportUrl).hostname]);
    if (problems.length > 0) throw new Error(`site/config.json: reportUrl ${problems.join(', ')}`);
  }
  const [{ services, guidance }, translations] = await Promise.all([
    loadDataset(root, today),
    loadTranslations(join(site, 'i18n')),
  ]);

  const json = `${JSON.stringify(publish(services, version), null, 2)}\n`;
  const csv = toCsv(services);
  const pages = new Map<string, string>([
    ['services.json', json],
    ['services.csv', csv],
  ]);
  for (const name of COPIED) pages.set(name, await readText(join(site, name)));

  const skippedDrafts: string[] = [];
  for (const translation of translations) {
    const { code, status } = translation.language;
    if (status !== 'ready' && !includeDrafts) {
      skippedDrafts.push(code);
      continue;
    }
    const name = code === 'en' ? 'index.html' : `${code}.html`;
    pages.set(name, renderPage({ services, guidance, translation, version, reportUrl }));
  }
  pages.set('sw.js', serviceWorker(await readText(join(site, 'sw.js')), pages));

  const english = translations.find((entry) => entry.language.code === 'en');
  if (!english) throw new Error('site/i18n/en.json is missing');
  const extension = await buildExtension(root, version, {
    services,
    guidance,
    translation: english,
  });

  const outputs = new Map<string, string | Uint8Array>([
    ...[...extension].map(([name, content]) => [`extension/${name}`, content] as const),
    ['services.json', json],
    ['services.csv', csv],
    ...[...pages].map(([name, text]): [string, string] => [`site/${name}`, text]),
  ]);
  await rm(outDir, { recursive: true, force: true });
  const folders = new Set([...outputs.keys()].map((name) => dirname(join(outDir, name))));
  await Promise.all([...folders].map((folder) => mkdir(folder, { recursive: true })));
  await Promise.all([...outputs].map(([name, content]) => writeFile(join(outDir, name), content)));
  return { services: services.length, files: [...outputs.keys()].sort(), skippedDrafts };
}
