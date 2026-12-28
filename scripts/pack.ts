import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { runCli } from '../src/args.ts';
import { makeZip } from '../src/zip.ts';

const HELP = `Packs dist/extension into one ZIP file for the browser stores. Run "npm run build" first.

Usage: npm run pack

Exit codes: 0 packed, 1 dist/extension is missing, 2 wrong option.`;

await runCli(async () => {
  const { values } = parseArgs({ options: { help: { type: 'boolean' } } });
  if (values.help) {
    console.log(HELP);
    return 0;
  }
  const dist = resolve(import.meta.dirname, '..', 'dist');
  const folder = join(dist, 'extension');
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const paths = entries.filter((entry) => entry.isFile()).map((e) => join(e.parentPath, e.name));
  const files = await Promise.all(
    paths.map(async (path): Promise<[string, Uint8Array]> => {
      return [relative(folder, path).replaceAll('\\', '/'), await readFile(path)];
    }),
  );
  const { version } = JSON.parse(await readFile(join(folder, 'manifest.json'), 'utf8'));
  const name = `signout-everywhere-extension-${version}.zip`;
  const zip = makeZip(new Map(files));
  await writeFile(join(dist, name), zip);
  console.log(`Packed ${files.length} files into dist/${name} (${zip.length} bytes)`);
  return 0;
});
