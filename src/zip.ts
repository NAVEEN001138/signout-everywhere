import { crc32 } from 'node:zlib';

/** Midnight on 1 January 1980, the first date that a ZIP file can hold. */
const DOS_DATE = 0x0021;
/** Says that file names are UTF-8. */
const UTF8_FLAG = 0x0800;
const VERSION = 20;

/**
 * Packs files into a ZIP without compression. The same input always gives the same bytes, so anyone
 * can compare a published package with the source. Compressed bytes can differ between Node versions.
 */
export function makeZip(files: ReadonlyMap<string, Uint8Array>): Buffer {
  const contents: Uint8Array[] = [];
  const directory: Uint8Array[] = [];
  let offset = 0;
  const sorted = [...files].sort(([a], [b]) => (a < b ? -1 : 1));
  for (const [name, data] of sorted) {
    if (name.startsWith('/') || name.includes('\\') || name.split('/').includes('..')) {
      throw new Error(`"${name}" is not a safe name in a ZIP file`);
    }
    const path = Buffer.from(name, 'utf8');
    // These 26 bytes are the same in both headers of a file. Method 0 and the extra length stay 0.
    const common = Buffer.alloc(26);
    common.writeUInt16LE(VERSION, 0);
    common.writeUInt16LE(UTF8_FLAG, 2);
    common.writeUInt16LE(DOS_DATE, 8);
    common.writeUInt32LE(crc32(data), 10);
    common.writeUInt32LE(data.length, 14);
    common.writeUInt32LE(data.length, 18);
    common.writeUInt16LE(path.length, 22);

    const local = [Buffer.from('PK\x03\x04', 'latin1'), common, path, data];
    // Comment length, disk, and both kinds of attributes stay 0.
    const rest = Buffer.alloc(14);
    rest.writeUInt32LE(offset, 10);
    const madeBy = Buffer.from([VERSION, 0]);
    contents.push(...local);
    directory.push(Buffer.from('PK\x01\x02', 'latin1'), madeBy, common, rest, path);
    offset += local.reduce((total, part) => total + part.length, 0);
  }
  const index = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.write('PK\x05\x06', 0, 'latin1');
  end.writeUInt16LE(sorted.length, 8);
  end.writeUInt16LE(sorted.length, 10);
  end.writeUInt32LE(index.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...contents, index, end]);
}
