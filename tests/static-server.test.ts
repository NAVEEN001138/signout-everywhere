import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { resolveInside } from '../src/static-server.ts';

const ROOT = resolve('some', 'folder');

describe('resolveInside', () => {
  it('maps paths into the folder', () => {
    assert.equal(resolveInside(ROOT, '/'), join(ROOT, 'index.html'));
    assert.equal(resolveInside(ROOT, '/app.js?x=1'), join(ROOT, 'app.js'));
  });

  it('never leaves the folder', () => {
    const attacks = [
      '/../x',
      '/%2e%2e/x',
      '/..%2f..%2fx',
      '/..%5c..%5cx',
      '//host/x',
      '/%00',
      '/%',
    ];
    for (const path of attacks) {
      const file = resolveInside(ROOT, path);
      assert.ok(file === null || file.startsWith(ROOT), `${path} gave ${file}`);
    }
  });
});
