import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { makeZip } from '../src/zip.ts';

const text = (value: string): Uint8Array => Buffer.from(value, 'utf8');

/** Reads the index at the end of the file, as a program that opens a ZIP does. */
function readZip(zip: Buffer): Record<string, string> {
  const end = zip.length - 22;
  assert.equal(zip.readUInt32LE(end), 0x06054b50);
  const found: Record<string, string> = {};
  let at = zip.readUInt32LE(end + 16);
  for (let left = zip.readUInt16LE(end + 10); left > 0; left -= 1) {
    assert.equal(zip.readUInt32LE(at), 0x02014b50);
    const size = zip.readUInt32LE(at + 24);
    const nameLength = zip.readUInt16LE(at + 28);
    const name = zip.toString('utf8', at + 46, at + 46 + nameLength);
    const local = zip.readUInt32LE(at + 42);
    assert.equal(zip.readUInt32LE(local), 0x04034b50);
    const start = local + 30 + zip.readUInt16LE(local + 26);
    found[name] = zip.toString('utf8', start, start + size);
    at += 46 + nameLength;
  }
  assert.equal(at, end);
  return found;
}

describe('makeZip', () => {
  it('keeps every name and every byte', () => {
    const files = {
      'manifest.json': '{}',
      'icons/16.png': 'picture',
      'हिन्दी.txt': 'नमस्ते',
      empty: '',
    };
    const zip = makeZip(new Map(Object.entries(files).map(([name, value]) => [name, text(value)])));
    assert.deepEqual(readZip(zip), files);
  });

  it('stores the CRC-32 check value of the ZIP standard', () => {
    // 0xcbf43926 is the published result for the text "123456789".
    assert.equal(makeZip(new Map([['a', text('123456789')]])).readUInt32LE(14), 0xcbf43926);
  });

  it('gives the same bytes in any order of files', () => {
    const [a, b] = [['a', text('1')] as const, ['b', text('2')] as const];
    assert.deepEqual(makeZip(new Map([a, b])), makeZip(new Map([b, a])));
  });

  it('refuses a name that leaves the folder', () => {
    for (const name of ['../a', '/a', 'a\\b', 'a/../../b']) {
      assert.throws(() => makeZip(new Map([[name, text('')]])), /not a safe name/);
    }
  });
});
