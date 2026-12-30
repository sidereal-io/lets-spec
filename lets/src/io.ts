// The real filesystem, git and child processes, as the modules see them.
// Tests pass a fake with the same methods.
import { execFileSync, execFile as nodeExecFile, spawn } from 'node:child_process';
import {
  appendFileSync,
  chmodSync,
  closeSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { registerHooks } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { ResolverName } from './delegate/config.ts';
import type { Adapter } from './resolvers/kit/adapter.ts';

// What a command printed, and its exit code. code is null when the command
// cannot start. timedOut: the command ran past timeoutMs, and was stopped.
export type ExecResult = {
  stdout: string;
  stderr: string;
  code: number | null;
  timedOut?: boolean;
  outputLimitExceeded?: boolean;
  signal?: NodeJS.Signals;
};

// env replaces the whole environment. input is written to stdin, which is
// closed either way. timeoutMs stops the command when it runs longer.
export type ExecOptions = {
  cwd?: string;
  env?: Record<string, string | undefined>;
  input?: string;
  timeoutMs?: number;
  maxBytes?: number;
  killSignal?: NodeJS.Signals;
  // group: the command runs in a process group of its own. When lets stops
  // it, at timeoutMs, at maxBytes or at Node's own output limit, it stops
  // every process the command started, not only the program, before
  // execFile returns. When the command exits first, lets stops every
  // process still in its group, then returns the command's own result. On
  // Linux and macOS the whole group gets SIGKILL; on Windows, taskkill /T
  // stops the program's process tree. A program Node refuses to start has
  // a null code, as one that cannot start does. killSignal is not used.
  group?: boolean;
};

// A process that outlives lets: its stdout and stderr go to files, which
// are emptied first.
export type DetachedOptions = {
  cwd: string;
  env: Record<string, string | undefined>;
  stdoutFile: string;
  stderrFile: string;
};

export type Io = {
  readFile(path: string): string | null;
  readBytes(path: string): Buffer | null;
  writeFile(path: string, text: string): void;
  // Appends text to path, created when missing, in one write to a file
  // opened with O_APPEND. On a local file system, such a write of less
  // than 4 KiB does not interleave with another writer's.
  appendFile(path: string, text: string): void;
  exists(path: string): boolean;
  isSymlink(path: string): boolean;
  isDir(path: string): boolean;
  readlink(path: string): string | null;
  symlink(target: string, path: string): void;
  remove(path: string): void;
  mkdirp(path: string): void;
  stat(path: string): { mode: number };
  chmod(path: string, mode: number): void;
  copyFile(src: string, dst: string): void;
  // Moves from to to, in one step on the same filesystem, and replaces a
  // file at to. A reader of to sees the old file or the new one, never a
  // part of either.
  rename(from: string, to: string): void;
  // The absolute path with every symbolic link followed, or null when the
  // path does not exist.
  realpath(path: string): string | null;
  listDirs(path: string): string[];
  listNames(path: string): string[];
  listFiles(path: string): string[];
  execFile(cmd: string, args: string[], options?: ExecOptions): Promise<ExecResult>;
  // Starts cmd and returns its process id at once, or null when it cannot
  // start.
  spawnDetached(cmd: string, args: string[], options: DetachedOptions): number | null;
  isAlive(pid: number): boolean;
  // The id of this process.
  pid(): number;
  // The start time of the live process pid, as a string that two calls
  // give the same for one process, so a later process that the system
  // gives the same id does not match. null when the process is gone, or
  // its start time cannot be read, as on Windows.
  processStart(pid: number): string | null;
  sleep(ms: number): Promise<void>;
  // The command that runs this lets: the Node binary, its flags and the
  // entry script.
  letsCommand(): string[];
  // The user's home folder.
  homedir(): string;
  now(): number;
  // The URL of the module an import of specifier, a package name, finds
  // from a module at parentPath, with the import condition, or null when
  // no package of that name can be found. Throws when the package is there
  // but cannot be resolved, such as for a broken package.json.
  resolveModule(specifier: string, parentPath: string): string | null;
  // The module at url, once it has loaded. Rejects with what the module
  // threw while it loaded, or why it cannot load.
  importModule(url: string): Promise<unknown>;
};

// Everything a command needs from the real world.
export type Deps = {
  env: Record<string, string | undefined>;
  cwd: string;
  packageRoot: string;
  // The resolvers built into lets, by the names the chain lists.
  resolvers: Record<ResolverName, Adapter>;
  io: Io;
  stdout: (text: string) => void;
  stderr: (text: string) => void;
};

// Run fn, and answer null when the path does not exist.
function orNull<T>(fn: () => T): T | null {
  try {
    return fn();
  } catch (error) {
    const { code } = error as NodeJS.ErrnoException;
    if (code === 'ENOENT' || code === 'ENOTDIR' || code === 'EINVAL') return null;
    throw error;
  }
}

// The start time of the live process pid, or null, as Io.processStart says.
// On Linux, the boot id and field 22 of /proc/<pid>/stat, the start in clock
// ticks after boot. The second field, the command, is in parentheses and
// may hold spaces or parentheses itself, so fields are counted after the
// last ). Elsewhere, what ps prints as the start time, in UTC and the C
// locale, since ps prints local time and a later call may have another
// time zone or locale.
function processStart(pid: number): string | null {
  if (process.platform === 'win32') return null;
  if (process.platform === 'linux') {
    const boot = orNull(() => readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim());
    const stat = orNull(() => readFileSync(`/proc/${pid}/stat`, 'utf8'));
    if (!boot || stat === null) return null;
    const ticks = stat.slice(stat.lastIndexOf(')') + 2).split(' ')[19];
    return ticks ? `${boot}:${ticks}` : null;
  }
  try {
    const start = execFileSync('ps', ['-o', 'lstart=', '-p', String(pid)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, TZ: 'UTC', LC_ALL: 'C' } }).trim();
    return start === '' ? null : start;
  } catch {
    // ps exits 1 when no process has the id.
    return null;
  }
}

// Every file under dir, as a path relative to dir.
function walk(dir: string, prefix = ''): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(join(dir, prefix), { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) found.push(...walk(dir, rel));
    else found.push(rel);
  }
  return found;
}

// The output limit of each stream when no maxBytes is given, as Node's
// maxBuffer is in execFile.
const STREAM_LIMIT = 64 * 1024 * 1024;

// Stops the process group, or on Windows the process tree, that pid leads.
// Resolves once the signal is sent, or taskkill has finished. Never throws:
// a group that has already gone needs no stop.
function stopGroup(pid: number): Promise<void> {
  if (process.platform === 'win32') {
    return new Promise((done) => {
      const taskkill = spawn('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
      taskkill.on('error', () => done());
      taskkill.on('close', () => done());
    });
  }
  try {
    process.kill(-pid, 'SIGKILL');
  } catch {
    // ESRCH: every process of the group has exited.
  }
  return Promise.resolve();
}

// The process groups that execInGroup has started and not yet stopped, by
// the pid that leads each. A command in a group of its own does not get the
// terminal's Ctrl-C, and its deadline ends with lets. So when lets is
// stopped by a signal, it stops these groups first, then stops itself with
// that signal, as it would with no handler.
const runningGroups = new Set<number>();
const STOP_SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const;

function stopRunningGroups(signal: NodeJS.Signals): void {
  for (const pid of runningGroups) {
    try {
      process.kill(-pid, 'SIGKILL');
    } catch {
      // ESRCH: every process of the group has exited.
    }
  }
  runningGroups.clear();
  for (const name of STOP_SIGNALS) process.removeListener(name, stopRunningGroups);
  process.kill(process.pid, signal);
}

function trackGroup(pid: number): void {
  if (process.platform === 'win32') return;
  if (runningGroups.size === 0) for (const name of STOP_SIGNALS) process.on(name, stopRunningGroups);
  runningGroups.add(pid);
}

function untrackGroup(pid: number): void {
  if (!runningGroups.delete(pid) || runningGroups.size > 0) return;
  for (const name of STOP_SIGNALS) process.removeListener(name, stopRunningGroups);
}

// execFile with group: the command starts in a process group of its own
// (on Windows, as usual). Whenever lets stops it, at the timeout or an
// output limit, the whole group or tree is stopped before this resolves.
// When the command exits first, whatever is still running in the group is
// stopped too, even a child that holds the command's output open, before
// this resolves with the command's own result. Node's execFile does not pass detached on to
// spawn, so this spawns itself. Results match execFile's.
function execInGroup(
  cmd: string,
  args: string[],
  { cwd, env, input, timeoutMs, maxBytes }: Pick<ExecOptions, 'cwd' | 'env' | 'input' | 'timeoutMs' | 'maxBytes'>,
): Promise<ExecResult> {
  return new Promise((resolve) => {
    let settled = false;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // The pid that leads the group, once the command has started.
    let leader: number | undefined;
    const finish = (result: ExecResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (leader !== undefined) untrackGroup(leader);
      resolve(result);
    };
    // spawn throws, rather than emits error, for a program or argument it
    // refuses, such as an empty program or a NUL byte: code is null too.
    let child: ReturnType<typeof spawn>;
    try {
      child = spawn(cmd, args, { cwd, env, detached: process.platform !== 'win32', stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    } catch (error) {
      finish({ stdout: '', stderr: (error as Error).message, code: null });
      return;
    }
    leader = child.pid;
    if (leader !== undefined) trackGroup(leader);
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    const sizes = { out: 0, err: 0 };
    const stop = async (reason: 'timeout' | 'output') => {
      if (settled || stopped) return;
      stopped = true;
      clearTimeout(timer);
      if (child.pid !== undefined) await stopGroup(child.pid);
      child.stdout?.destroy();
      child.stderr?.destroy();
      finish({
        stdout: '',
        stderr: '',
        code: 1,
        ...(reason === 'timeout' ? { timedOut: true } : { outputLimitExceeded: true }),
        signal: 'SIGKILL',
      });
    };
    const collect = (into: Buffer[], stream: 'out' | 'err') => (chunk: Buffer) => {
      if (stopped) return;
      into.push(chunk);
      sizes[stream] += chunk.length;
      const over = maxBytes === undefined ? sizes[stream] > STREAM_LIMIT : sizes.out + sizes.err > maxBytes;
      if (over) void stop('output');
    };
    child.stdout!.on('data', collect(out, 'out'));
    child.stderr!.on('data', collect(err, 'err'));
    // The command cannot start: code is null, as in execFile.
    child.on('error', (error) => {
      if (stopped) return;
      finish({ stdout: '', stderr: error.message, code: null });
    });
    // The command's own result, once it has exited, its group is stopped
    // and its output has closed.
    let exit: { code: number | null; signal: NodeJS.Signals | null } | undefined;
    let groupStopped = false;
    let closed = false;
    const result = () => {
      if (stopped || settled || exit === undefined) return;
      const { code, signal } = exit;
      try {
        finish({
          stdout: Buffer.concat(out).toString('utf8'),
          stderr: Buffer.concat(err).toString('utf8'),
          code: code ?? 1,
          ...(signal ? { signal } : {}),
        });
      } catch {
        finish({ stdout: '', stderr: 'output decoding failed', code: 1, outputLimitExceeded: true, ...(signal ? { signal } : {}) });
      }
    };
    // The command has exited: stop what it left running in its group, such
    // as a worker whose output goes elsewhere, or a child that still holds
    // the command's output open. Then the output closes, and the result is
    // the command's own.
    const exited = (code: number | null, signal: NodeJS.Signals | null) => {
      if (stopped || settled || exit !== undefined) return;
      exit = { code, signal };
      const stopping = child.pid === undefined ? Promise.resolve() : stopGroup(child.pid);
      void stopping.then(() => {
        groupStopped = true;
        if (closed) result();
      });
    };
    child.on('exit', exited);
    child.on('close', (code, signal) => {
      closed = true;
      exited(code, signal);
      if (groupStopped) result();
    });
    // At the deadline, a command that has exited keeps its own result: only
    // a process that left the group can still hold its output open.
    const deadline = () => {
      if (exit === undefined) return void stop('timeout');
      child.stdout?.destroy();
      child.stderr?.destroy();
      result();
    };
    if (timeoutMs !== undefined) timer = setTimeout(deadline, timeoutMs);
    child.stdin!.on('error', () => {});
    child.stdin!.end(input);
  });
}

export function realIo(): Io {
  return {
    readFile: (path) => orNull(() => readFileSync(path, 'utf8')),
    readBytes: (path) => orNull(() => readFileSync(path)),
    // Writes through an existing file, so its inode, links and mode are kept.
    writeFile: (path, text) => writeFileSync(path, text),
    appendFile: (path, text) => appendFileSync(path, text),
    exists: (path) => existsSync(path),
    isSymlink: (path) => orNull(() => lstatSync(path).isSymbolicLink()) ?? false,
    isDir: (path) => orNull(() => statSync(path).isDirectory()) ?? false,
    readlink: (path) => orNull(() => readlinkSync(path)),
    symlink: (target, path) => symlinkSync(target, path),
    remove: (path) => rmSync(path, { recursive: true, force: true }),
    mkdirp: (path) => mkdirSync(path, { recursive: true }),
    stat: (path) => ({ mode: statSync(path).mode & 0o7777 }),
    chmod: (path, mode) => chmodSync(path, mode),
    // Keeps the source's mode, even when the source is read-only.
    copyFile(src, dst) {
      copyFileSync(src, dst);
      chmodSync(dst, statSync(src).mode & 0o7777);
    },
    rename: (from, to) => renameSync(from, to),
    realpath: (path) => orNull(() => realpathSync(path)),
    listDirs: (path) =>
      readdirSync(path, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort(),
    // Every entry name: files, folders and links, even a link that dangles.
    listNames: (path) => (orNull(() => readdirSync(path)) ?? []).sort(),
    listFiles: (path) => walk(path).sort(),

    // Resolves on any exit code, and on a timeout. code is null when the
    // command cannot start.
    execFile(
      cmd,
      args,
      { cwd, env, input, timeoutMs, maxBytes, killSignal = 'SIGTERM', group = false } = {},
    ) {
      if (group) return execInGroup(cmd, args, { cwd, env, input, timeoutMs, maxBytes });
      return new Promise((resolve) => {
        let settled = false;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let bytes = 0;
        let stopped: 'timeout' | 'output' | undefined;
        const finish = (result: ExecResult) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(result);
        };
        // Buffer mode preserves byte counts even for invalid UTF-8 diagnostics.
        // The combined stream limit below runs before Node's per-stream ceiling.
        const child = nodeExecFile(
          cmd,
          args,
          {
            cwd,
            env,
            encoding: 'buffer',
            maxBuffer: maxBytes === undefined ? 64 * 1024 * 1024 : Infinity,
            killSignal,
          },
          (error, stdout, stderr) => {
            if (stopped) return;
            const signal = error?.signal ?? undefined;
            if (error && typeof error.code === 'string') {
              const buffering = error.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER';
              finish({
                stdout: '',
                stderr: error.message,
                code: buffering ? 1 : null,
                ...(buffering ? { outputLimitExceeded: true } : {}),
                ...(signal ? { signal } : {}),
              });
              return;
            }
            try {
              finish({
                stdout: stdout.toString('utf8'),
                stderr: stderr.toString('utf8'),
                code: error ? ((error.code as number | undefined) ?? 1) : 0,
                ...(signal ? { signal } : {}),
              });
            } catch {
              finish({ stdout: '', stderr: 'output decoding failed', code: 1,
                outputLimitExceeded: true, ...(signal ? { signal } : {}) });
            }
          },
        );
        const stop = (reason: 'timeout' | 'output') => {
          if (settled || stopped) return;
          stopped = reason;
          clearTimeout(timer);
          const killed = child.kill(killSignal);
          child.stdout?.destroy();
          child.stderr?.destroy();
          finish({
            stdout: '',
            stderr: '',
            code: 1,
            ...(reason === 'timeout' ? { timedOut: true } : { outputLimitExceeded: true }),
            ...(killed && killSignal === 'SIGKILL' ? { signal: killSignal } : {}),
          });
        };
        if (maxBytes !== undefined) {
          const count = (chunk: Buffer) => {
            bytes += chunk.length;
            if (bytes > maxBytes) stop('output');
          };
          child.stdout?.on('data', count);
          child.stderr?.on('data', count);
        }
        if (timeoutMs !== undefined) timer = setTimeout(() => stop('timeout'), timeoutMs);
        child.stdin!.on('error', () => {});
        child.stdin!.end(input);
      });
    },

    // The child gets its own process group and file descriptors, so it
    // keeps running once lets exits.
    spawnDetached(cmd, args, { cwd, env, stdoutFile, stderrFile }) {
      const stdout = openSync(stdoutFile, 'w');
      let stderr: number;
      try {
        stderr = openSync(stderrFile, 'w');
      } catch (error) {
        closeSync(stdout);
        throw error;
      }
      try {
        const child = spawn(cmd, args, { cwd, env, detached: true, stdio: ['ignore', stdout, stderr] });
        child.on('error', () => {});
        child.unref();
        return child.pid ?? null;
      } finally {
        closeSync(stdout);
        closeSync(stderr);
      }
    },
    // EPERM: the process runs, as another user.
    isAlive(pid) {
      try {
        process.kill(pid, 0);
        return true;
      } catch (error) {
        return (error as NodeJS.ErrnoException).code === 'EPERM';
      }
    },
    pid: () => process.pid,
    processStart,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    letsCommand: () => [process.execPath, ...process.execArgv, process.argv[1]],

    homedir: () => homedir(),
    now: () => Date.now(),

    // import.meta.resolve(specifier, parent) ignores parent unless Node runs
    // with --experimental-import-meta-resolve, so a resolve hook, for this
    // one call, sets the parent of this one specifier instead.
    resolveModule(specifier, parentPath) {
      const parentURL = pathToFileURL(parentPath).href;
      const hook = registerHooks({
        resolve: (spec, context, nextResolve) => nextResolve(spec, spec === specifier ? { ...context, parentURL } : context),
      });
      try {
        return import.meta.resolve(specifier);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ERR_MODULE_NOT_FOUND') return null;
        throw error;
      } finally {
        hook.deregister();
      }
    },
    importModule: (url) => import(url),
  };
}
