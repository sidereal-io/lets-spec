// Backlog provider plugins: a module outside the lets release whose default
// export describes one backlog provider. backlog.provider names it by a
// path that starts with ./ or ../, from the folder of the lets config file
// that set it, or by an npm package name, found as an import from that
// folder finds it. Everything a plugin adds lives here: naming, finding and
// loading it, and wrapping it as a Provider that policy.ts can trust.
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Io } from '../io.ts';
import { BacklogError } from './adapter.ts';
import type { Provider } from './providers.ts';

// npm's rule for a package name, @scope/name included.
const PACKAGE_NAME = /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/;
const PACKAGE_NAME_MAX = 214;

// The first line of what was thrown, for a message.
export function firstLine(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return text.split('\n')[0];
}

// The plugin backlog.provider names, loaded: value is the value as
// written, configFile the lets config file that set it, and shipped the
// names of the backlog providers this release ships. Throws
// unknown-backlog-provider, before any backend command, when the value is
// neither a path nor a package name, names no file or package, or the
// module cannot load.
export async function loadPlugin(value: string, configFile: string, io: Pick<Io, 'exists' | 'resolveModule' | 'importModule'>, shipped: string[]): Promise<Provider> {
  const folder = dirname(configFile);
  const ships = `The backlog providers this release ships: ${shipped.join(', ')}.`;
  const fail = (message: string) => new BacklogError('unknown-backlog-provider', message);
  let url: string;
  if (value.startsWith('./') || value.startsWith('../')) {
    const path = resolve(folder, value);
    if (!io.exists(path)) throw fail(`${configFile} sets backlog.provider to '${value}', and no file is at ${path}. ${ships}`);
    url = pathToFileURL(path).href;
  } else if (value.length <= PACKAGE_NAME_MAX && PACKAGE_NAME.test(value)) {
    let found: string | null;
    try {
      found = io.resolveModule(value, configFile);
    } catch (error) {
      throw fail(`${configFile} sets backlog.provider to '${value}', and the package '${value}' cannot be found from ${folder}: ${firstLine(error)}`);
    }
    if (found === null) throw fail(`${configFile} sets backlog.provider to '${value}'. No backlog provider ships with that name, and no package '${value}' can be found from ${folder}. ${ships}`);
    url = found;
  } else {
    throw fail(`${configFile} sets backlog.provider to '${value}', which is neither a backlog provider this release ships, nor a plugin: name a plugin by a path that starts with ./ or ../, from the folder of that file, or by an npm package name. ${ships}`);
  }
  let module: unknown;
  try {
    module = await io.importModule(url);
  } catch (error) {
    throw fail(`${value}: the backlog provider plugin cannot be loaded from ${url}: ${firstLine(error)}`);
  }
  const plugin = (module as { default: Provider }).default;
  return {
    description: plugin.description,
    parseKey: (text) => plugin.parseKey(text),
    create: (io, cwd) => plugin.create({ execFile: io.execFile }, cwd),
  };
}
