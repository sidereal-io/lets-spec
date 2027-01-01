// A fake of the Io in lets/src/io.ts, for the delegate modules. execFile
// records each call and answers from a queue; files live in a Map. The
// clock reads 0. The background steps' methods are not in this fake: step
// start and step wait are tested through lets, in tests/delegate/.
//
// options:
//   results:     answers for execFile, in order. Each is an ExecResult, a
//                function (cmd, args, opts) returning one, or a promise of
//                one. When the queue is empty, execFile answers code 0.
//   files:       initial files, { path: text }
//   any Io method replaces the default.
import type { ExecOptions, ExecResult, Io } from '../../../../lets/src/io.ts';

type Result = ExecResult | Promise<ExecResult> | ((cmd: string, args: string[], opts: ExecOptions) => ExecResult | Promise<ExecResult>);

export type FakeIo = Io & {
  calls: [string, string[], ExecOptions][];
  files: Map<string, string>;
  dirs: string[];
};

type Options = { results?: Result[]; files?: Record<string, string> } & Partial<Io>;

const notInFake = (name: string) => () => {
  throw new Error(`${name} is not in this fake`);
};

export function fakeIo({ results = [], files = {}, ...overrides }: Options = {}): FakeIo {
  const io: FakeIo = {
    calls: [],
    files: new Map(Object.entries(files)),
    dirs: [],

    async execFile(cmd, args, opts = {}) {
      io.calls.push([cmd, args, opts]);
      const next = results.shift() ?? { stdout: '', stderr: '', code: 0 };
      return typeof next === 'function' ? next(cmd, args, opts) : next;
    },
    homedir: () => '/home/u',
    now: () => 0,
    spawnDetached: notInFake('spawnDetached'),
    isAlive: notInFake('isAlive'),
    pid: notInFake('pid'),
    processStart: notInFake('processStart'),
    sleep: notInFake('sleep'),
    letsCommand: notInFake('letsCommand'),
    resolveModule: notInFake('resolveModule'),
    importModule: notInFake('importModule'),

    readFile: (path) => io.files.get(path) ?? null,
    readBytes: (path) => (io.files.has(path) ? Buffer.from(io.files.get(path)!) : null),
    writeFile: (path, text) => io.files.set(path, text),
    appendFile: notInFake('appendFile'),
    exists: (path) => io.files.has(path),
    remove: (path) => io.files.delete(path),
    mkdirp: (path) => io.dirs.push(path),
    isSymlink: () => false,
    isDir: (path) => io.dirs.includes(path),
    readlink: () => null,
    symlink: notInFake('symlink'),
    stat: notInFake('stat'),
    chmod: notInFake('chmod'),
    copyFile: notInFake('copyFile'),
    rename: notInFake('rename'),
    realpath: notInFake('realpath'),
    listDirs: () => [],
    listNames: () => [],
    listFiles: () => [],
    ...overrides,
  };
  return io;
}
