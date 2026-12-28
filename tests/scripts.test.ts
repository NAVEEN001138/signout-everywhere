import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { describe, it } from 'node:test';

/** Runs a script the way a person does, and returns its exit code and output. */
function run(name: string, ...args: string[]): Promise<{ code: number; output: string }> {
  const script = join(import.meta.dirname, '..', 'scripts', name);
  return new Promise((done) => {
    execFile(process.execPath, [script, ...args], { timeout: 20_000 }, (error, stdout, stderr) => {
      done({ code: error ? Number(error.code) : 0, output: stdout + stderr });
    });
  });
}

describe('command line scripts', { concurrency: true }, () => {
  for (const name of ['build.ts', 'check-links.ts', 'pack.ts', 'serve.ts', 'validate.ts']) {
    it(`${name} explains itself and refuses an unknown option`, async () => {
      const [help, wrong] = await Promise.all([run(name, '--help'), run(name, '--nope')]);
      assert.equal(help.code, 0);
      assert.match(help.output, /Exit codes:/);
      assert.equal(wrong.code, 2);
      assert.match(wrong.output, /--nope/);
    });
  }

  it('serve.ts says what to do when the port is taken', async () => {
    const holder = createServer().listen(0, '127.0.0.1');
    await once(holder, 'listening');
    const address = holder.address();
    assert.ok(address && typeof address === 'object');
    try {
      const { code, output } = await run('serve.ts', '--port', String(address.port));
      assert.equal(code, 1);
      assert.match(output, /cannot be used[\s\S]*--port/);
    } finally {
      holder.close();
    }
  });
});
