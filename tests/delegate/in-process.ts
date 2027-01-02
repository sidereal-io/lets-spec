// lets delegate step run in this process, in a real Git repository with the
// real file system, and with a resolver called t3 that a test scripts. The
// command-line tests cannot reach a resolver that continues a session: of the
// built-in ones only t3 does, and it needs a T3 server. Not named *.test.ts,
// so node --test does not run it.
import assert from 'node:assert/strict';
import type { TestContext } from 'node:test';
import { run as step, type StepOptions } from '../../lets/src/delegate/step.ts';
import { type Deps, realIo } from '../../lets/src/io.ts';
import type { Adapter, Handle } from '../../lets/src/resolvers/kit/adapter.ts';
import { pinnedEnv, repo as packageRoot } from '../support/lets.ts';
import { type DelegateRepo, delegateRepo, type DelegateSetup } from './repo.ts';
import { ending } from './steps.ts';

export const DONE = ending('outcome: done\nevidence:\n  - "commit 3f2a1c0"\n');

/** One call of the resolver: a new session, with the model it was asked for, or a session that goes on, with its handle. */
export type Asked =
  | { method: 'new'; text: string; model: string | null }
  | { method: 'resume'; text: string; handle: Handle };

/** What a session does: gives a final message, throws, or runs a function that gives its final message. */
export type Session = string | Error | (() => string);

export interface StepResult {
  code: number;
  stdout: string;
  stderr: string;
}

export interface InProcess {
  repo: DelegateRepo;
  /** Each session the resolver was asked for, in order. */
  asked: Asked[];
  /** Runs step run with a build step named team-messages-build on p.md, on gpt/gpt-6-luna at low effort, unless `over` says otherwise. */
  run(over?: Partial<StepOptions>): Promise<StepResult>;
}

/** A resolver that never runs here. */
const declines = (name: string): Adapter => ({
  name, detect: () => false, options: async () => [],
  run: async () => { throw new Error(`${name} was asked`); },
  finish: async () => {},
});

/**
 * A repository, and a t3 that answers each session it is asked for with the
 * next of `sessions`, `DONE` once they are used up. A new session gets the
 * handle `thread new-<n>`. A session that goes on keeps its own. `t3` takes
 * the place of that resolver.
 */
export function inProcess(t: TestContext, sessions: Session[] = [], { t3, ...setup }: DelegateSetup & { t3?: (repo: DelegateRepo) => Adapter } = {}): InProcess {
  const repo = delegateRepo(t, { user: 'version: 5\ndelegate: { resolvers: [t3] }\n', ...setup });
  const asked: Asked[] = [];
  const answer = (): string => {
    const next = sessions.shift() ?? DONE;
    if (next instanceof Error) throw next;
    return typeof next === 'function' ? next() : next;
  };
  const started = (text: string, model: string | null) => {
    asked.push({ method: 'new', text, model });
    const handle = { kind: 'thread', id: `new-${asked.length}` };
    return { handle, text: answer(), checkout: repo.cwd };
  };
  const scripted: Adapter = {
    name: 't3', detect: () => true, options: async () => [],
    run: async ({ prompt, model }) => started(prompt, model),
    step: async ({ prompt, model }) => started(prompt, model),
    async resume(handle, text) {
      asked.push({ method: 'resume', text, handle });
      return { handle, text: answer(), checkout: repo.cwd };
    },
    finish: async () => {},
  };
  // Each run stands for a lets command of its own, so it has a pid of its own.
  let pid = 900_000;
  const resolvers = { t3: t3?.(repo) ?? scripted, cli: declines('cli'), subagent: declines('subagent') };
  return {
    repo, asked,
    async run(over = {}) {
      pid++;
      const own = pid;
      const out: string[] = [];
      const err: string[] = [];
      const deps: Deps = {
        env: pinnedEnv({ XDG_CONFIG_HOME: repo.home }), cwd: repo.cwd, packageRoot, resolvers,
        io: { ...realIo(), pid: () => own, processStart: () => null },
        stdout: (text) => out.push(text), stderr: (text) => err.push(text),
      };
      const options: StepOptions = { for: 'build', name: 'team-messages-build', promptFile: 'p.md', effort: 'low', models: ['gpt/gpt-6-luna'], ...over };
      const code = await step(options, deps);
      return { code, stdout: out.join(''), stderr: err.join('') };
    },
  };
}

/** The report of a run that exited 0, from its one line on stdout. */
export function reportOf(result: StepResult): Record<string, any> {
  assert.equal(result.code, 0, result.stderr);
  assert.match(result.stdout, /^[^\n]+\n$/, 'stdout is exactly one line');
  return JSON.parse(result.stdout);
}

/** The record line of a run that exited 0: the last line of stderr. */
export function recordOf(result: StepResult): Record<string, any> {
  assert.equal(result.code, 0, result.stderr);
  return JSON.parse(result.stderr.trim().split('\n').at(-1)!);
}

/** The `##` headings of `text`, in order, outside fenced blocks. */
export const headings = (text: string) => sections(text).map(({ heading }) => heading);

/** The text under the one heading `heading` of `text`, up to the next `##` heading outside a fenced block. */
export function section(text: string, heading: string): string {
  const found = sections(text).filter((each) => each.heading === heading);
  assert.equal(found.length, 1, `one ${heading} in ${text}`);
  return found[0].body;
}

function sections(text: string): { heading: string; body: string }[] {
  const found: { heading: string; lines: string[] }[] = [];
  let fence = '';
  for (const line of text.split('\n')) {
    const marks = /^`{3,}/.exec(line)?.[0] ?? '';
    if (fence === '' && line.startsWith('## ')) {
      found.push({ heading: line, lines: [] });
      continue;
    }
    if (fence === '') fence = marks;
    else if (line === marks && marks.length >= fence.length) fence = '';
    found.at(-1)?.lines.push(line);
  }
  return found.map(({ heading, lines }) => ({ heading, body: lines.join('\n') }));
}
