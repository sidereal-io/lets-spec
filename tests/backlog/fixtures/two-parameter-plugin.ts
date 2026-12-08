// A backlog provider plugin written for the release before settings, as
// its author left it: its create takes two parameters, its own code calls
// create with two arguments, and it declares no name and no settings. No
// test runs it. tsc --noEmit, which pnpm test runs, type-checks it against
// the declaration file, to show that such a plugin still type-checks.
import type { Adapter, ExecFile, Provider } from '../../../lets/types/backlog-provider.d.ts';

// The adapter is not the point here, only the types around create.
function adapterFor(_execFile: ExecFile, _cwd: string): Adapter {
  throw new Error('not built in this fixture');
}

const provider: Provider = {
  apiVersion: 1,
  description: 'a plugin written before settings',
  parseKey: (text) => (/^OPS-[0-9]+$/.test(text) ? { key: text, label: text } : null),
  compareKeys: (a, b) => (a < b ? -1 : a > b ? 1 : 0),
  async create({ execFile }, cwd) {
    return adapterFor(execFile, cwd);
  },
};

// The plugin's own code, such as a script of its own, calls create with
// two arguments.
const execFile: ExecFile = async () => ({ stdout: '', stderr: '', code: 0 });
export const open = (cwd: string): Promise<Adapter> => provider.create({ execFile }, cwd);

export default provider;
