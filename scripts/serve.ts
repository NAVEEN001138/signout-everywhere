import { once } from 'node:events';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { EXIT, runCli } from '../src/args.ts';
import { createStaticServer } from '../src/static-server.ts';

const HELP = `Shows the built page on this computer only. Run "npm run build" first.

Usage: npm run serve -- [--port 8080]

Exit codes: 0 stopped, 1 the port is in use, 2 wrong option.`;

await runCli(async () => {
  const { values } = parseArgs({
    options: { port: { type: 'string', default: '8080' }, help: { type: 'boolean' } },
  });
  if (values.help) {
    console.log(HELP);
    return EXIT.ok;
  }
  const port = Number(values.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error(`"${values.port}" is not a port number. Use a number from 1 to 65535.`);
    return EXIT.usage;
  }
  const server = createStaticServer(join(resolve(import.meta.dirname, '..'), 'dist', 'site'));
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  console.log(`Open http://127.0.0.1:${port}/ (press Ctrl+C to stop)`);
  await once(server, 'close');
  return EXIT.ok;
});
