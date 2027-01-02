// lets go step-prompt, run as a program in a temporary repository. It only
// prints, so each test reads stdout, stderr and the exit code, and the
// repository holds just the writing reference the prompt names and
// the openspec/config.yaml the flow's schema comes from.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, test, type TestContext } from 'node:test';
import { delegateRepo, type DelegateRepo } from '../delegate/repo.ts';
import { readReport } from '../../lets/src/delegate/report.ts';
import { agy, claude, codex, git, type LetsResult, repo as repoRoot, standIn } from '../support/lets.ts';
import { recordText, sent, writeRun } from './assignment-record.ts';

const REFERENCE = '.agents/skills/lets-shape/references/writing-standard.md';
const CONFIG = 'openspec/config.yaml';

/**
 * A repository with the writing reference installed, unless `reference` is false,
 * and an `openspec/config.yaml` holding `config`, or none when `config` is null.
 */
function promptRepo(t: TestContext, { reference = true, notInRepo = false, config = 'schema: lets-standard\n' as string | null } = {}): DelegateRepo {
  const repo = delegateRepo(t, { notInRepo });
  const write = (file: string, text: string) => {
    const path = join(repo.cwd, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  };
  if (reference) write(REFERENCE, '# Writing standard\n');
  if (config !== null) write(CONFIG, config);
  return repo;
}

const ISSUE_URL = 'https://github.com/o/r/issues/149';

/** The flags a walk step requires, for the change lets-go-chore and issue 149. */
function walk(step: string, overrides: Record<string, string> = {}): string[] {
  const values: Record<string, string> = {
    name: 'lets-go-chore', issue: '149', 'issue-url': ISSUE_URL, schema: 'lets-minimal',
    route: 'Route: lets-minimal, because #149 is a Chore.', questions: 'auto', ...overrides,
  };
  return ['go', 'step-prompt', '--for', step, ...Object.entries(values).flatMap(([flag, value]) => [`--${flag}`, value])];
}

/** Asserts exit 0 and an empty stderr, and returns stdout. */
function printed(result: LetsResult): string {
  assert.equal(result.code, 0, result.output);
  assert.equal(result.stderr, '');
  return result.stdout;
}

/** The `##` headings of a prompt, in order, outside fenced blocks. */
function headings(prompt: string): string[] {
  let fence = false;
  const found: string[] = [];
  for (const line of prompt.split('\n')) {
    if (line.startsWith('```')) fence = !fence;
    else if (!fence && line.startsWith('## ')) found.push(line);
  }
  return found;
}

/** The text of the section headed `heading`, up to the next `##` heading outside a fence. */
function section(prompt: string, heading: string): string {
  const lines = prompt.split('\n');
  const start = lines.indexOf(heading);
  assert.notEqual(start, -1, `${heading} in ${prompt}`);
  let fence = false;
  const body: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith('```')) fence = !fence;
    else if (!fence && line.startsWith('## ')) break;
    body.push(line);
  }
  return body.join('\n').trim();
}

/** The YAML of each step-report block in `text`, in order. */
const reportBlocks = (text: string) => [...text.matchAll(/```step-report\n([\s\S]*?)```/g)].map((match) => match[1]);

describe('a walk step\'s prompt', () => {
  test('the plan prompt: its two header lines, then the one skill sentence', async (t) => {
    const repo = promptRepo(t);
    const prompt = printed(await repo.run(walk('plan')));
    const [first, second] = prompt.split('\n');
    assert.equal(first, 'You run one step of a lets-go run: plan, for the change lets-go-chore.');
    assert.equal(second, `Issue: #149, ${ISSUE_URL}. Branch: lets-go-chore. Change schema: lets-minimal. Flow schema: lets-standard. Route: lets-minimal, because #149 is a Chore.`);
    assert.equal(section(prompt, '## What to run'), 'Invoke the `lets-plan` skill for the change `lets-go-chore`, for issue #149, and stop where it stops.');
  });

  test('each step names its own skill and no other step\'s', async (t) => {
    const repo = promptRepo(t);
    const skills: Record<string, string> = { plan: 'lets-plan', 'review-plan': 'lets-review-plan', build: 'lets-build', test: 'lets-test', 'review-build': 'lets-review-build' };
    for (const [step, skill] of Object.entries(skills)) {
      const prompt = printed(await repo.run(walk(step, { name: 'lets-go-story', issue: '152', schema: 'lets-standard' })));
      const [first, second] = prompt.split('\n');
      assert.equal(first, `You run one step of a lets-go run: ${step}, for the change lets-go-story.`);
      assert.equal(second, `Issue: #152, ${ISSUE_URL}. Branch: lets-go-story. Change schema: lets-standard. Flow schema: lets-standard. Route: lets-minimal, because #149 is a Chore.`);
      assert.equal(section(prompt, '## What to run'), `Invoke the \`${skill}\` skill for the change \`lets-go-story\`, for issue #152, and stop where it stops.`);
      for (const other of Object.values(skills).filter((name) => name !== skill)) {
        assert.ok(!prompt.includes(`\`${other}\``), `${step} names ${other}`);
      }
    }
  });

  test('the test prompt names only lets-test, and neither lets-build nor lets-review-build', async (t) => {
    const repo = promptRepo(t);
    const prompt = printed(await repo.run(walk('test', { name: 'lets-go-story', issue: '152' })));
    assert.equal(prompt.split('\n')[0], 'You run one step of a lets-go run: test, for the change lets-go-story.');
    assert.equal(section(prompt, '## What to run'), 'Invoke the `lets-test` skill for the change `lets-go-story`, for issue #152, and stop where it stops.');
    assert.ok(!prompt.includes('lets-build') && !prompt.includes('lets-review-build'), prompt);
  });

  test('the key on its own line: the third line names the key alone', async (t) => {
    const repo = promptRepo(t);
    const prompt = printed(await repo.run(walk('plan', { name: 'acme-thing', issue: 'ACME-12' })));
    assert.equal(prompt.split('\n')[2], 'Key: `ACME-12`');
  });

  test('a key with backticks: the third line holds it whole in one code span', async (t) => {
    const repo = promptRepo(t);
    const inner = printed(await repo.run(walk('plan', { name: 'acme-thing', issue: 'ACME`12' })));
    assert.equal(inner.split('\n')[2], 'Key: ``ACME`12``');
    const edge = printed(await repo.run(walk('plan', { name: 'acme-thing', issue: '`ACME``12' })));
    assert.equal(edge.split('\n')[2], 'Key: ``` `ACME``12 ```');
  });

  test('a GitHub key: the third line names the number with no #', async (t) => {
    const repo = promptRepo(t);
    const prompt = printed(await repo.run(walk('review-plan', { name: 'lets-go-story', issue: '152' })));
    assert.equal(prompt.split('\n')[2], 'Key: `152`');
  });

  test('a lets-minimal change on a lets-standard flow: the second line names both schemas', async (t) => {
    const repo = promptRepo(t, { config: 'schema: lets-standard\n' });
    const prompt = printed(await repo.run(walk('review-build', { schema: 'lets-minimal' })));
    assert.ok(prompt.split('\n')[1].includes('Change schema: lets-minimal. Flow schema: lets-standard.'), prompt);
  });

  test('the build-contracts prompt: the contracts round of lets-build, naming neither lets-test nor lets-review-build', async (t) => {
    const repo = promptRepo(t);
    const prompt = printed(await repo.run(walk('build-contracts', { name: 'lets-go-story', issue: '152' })));
    assert.equal(prompt.split('\n')[0], 'You run one step of a lets-go run: build-contracts, for the change lets-go-story.');
    assert.equal(section(prompt, '## What to run'), 'Invoke the `lets-build` skill for the change `lets-go-story`, for issue #152, in its contracts round, and stop where it stops.');
    // In code spans, since the temporary folder's path holds lets-test.
    assert.ok(!prompt.includes('`lets-test`') && !prompt.includes('lets-review-build'), prompt);
  });

  test('the build prompt names only lets-build, and holds no contracts round', async (t) => {
    const repo = promptRepo(t);
    const prompt = printed(await repo.run(walk('build', { schema: 'lets-standard' })));
    assert.ok(prompt.includes('`lets-build`'), prompt);
    assert.ok(!prompt.includes('lets-review-plan') && !prompt.includes('lets-review-build'), prompt);
    assert.ok(!prompt.includes('contracts round'), prompt);
  });

  test('the sections come in order, and the prompt ends in one newline', async (t) => {
    const repo = promptRepo(t);
    const prompt = printed(await repo.run(walk('plan')));
    assert.deepEqual(headings(prompt), ['## What to run', '## Writing', '## Questions', '## The report']);
    assert.ok(prompt.endsWith('\n') && !prompt.endsWith('\n\n'), JSON.stringify(prompt.slice(-20)));
  });

  test('it writes no file and calls no outside program', async (t) => {
    const repo = promptRepo(t);
    const outside = [
      standIn(repo.standIns, 'gh', []), standIn(repo.standIns, 'openspec', []),
      codex(repo.standIns), agy(repo.standIns), claude(repo.standIns),
    ];
    const before = git(repo.cwd, 'status', '--porcelain').stdout;
    printed(await repo.run(walk('build')));
    assert.equal(git(repo.cwd, 'status', '--porcelain').stdout, before);
    assert.equal(existsSync(join(repo.cwd, '.workspace')), false);
    for (const program of outside) assert.deepEqual(program.calls(), []);
  });
});

/** Asserts exit 2, an empty stdout, and one stderr line after `lets go: ` that holds each of `named`. Returns stderr. */
function rejected(result: LetsResult, ...named: string[]): string {
  assert.equal(result.code, 2, result.output);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /^lets go: [^\n]*\n$/, result.stderr);
  for (const text of named) assert.ok(result.stderr.includes(text), `${text} in ${result.stderr}`);
  return result.stderr;
}

describe('the writing reference', () => {
  test('## Writing names the installed reference under the repository root, run from a subfolder', async (t) => {
    const repo = promptRepo(t);
    const sub = join(repo.cwd, 'a', 'b');
    mkdirSync(sub, { recursive: true });
    const prompt = printed(await repo.run(walk('plan'), { cwd: sub }));
    assert.ok(section(prompt, '## Writing').startsWith(`Writing standard: ${join(repo.cwd, REFERENCE)}.\n`), prompt);
  });

  test('with no installed reference, it exits 2 and names the path', async (t) => {
    const repo = promptRepo(t, { reference: false });
    rejected(await repo.run(walk('build')), REFERENCE);
  });

  test('outside a git repository, it exits 2 and says so', async (t) => {
    const repo = promptRepo(t, { notInRepo: true });
    rejected(await repo.run(walk('plan')), 'is not in a git repository');
  });
});

describe('the flow\'s schema', () => {
  test('only the first schema: line counts', async (t) => {
    const repo = promptRepo(t, { config: 'schema: lets-standard\ncontext: |\n  x\nschema: lets-minimal\n' });
    assert.ok(printed(await repo.run(walk('plan'))).split('\n')[1].includes('Flow schema: lets-standard.'));
  });

  test('with no openspec/config.yaml, it exits 2 and names the file', async (t) => {
    const repo = promptRepo(t, { config: null });
    rejected(await repo.run(walk('build')), CONFIG);
  });

  test('with no schema: line in openspec/config.yaml, it exits 2 and names the file', async (t) => {
    const repo = promptRepo(t, { config: 'context: |\n  schema: indented, so not a schema line\n' });
    rejected(await repo.run(walk('plan')), CONFIG);
  });

  test('when openspec/config.yaml is a folder, it exits 2 and names the file', async (t) => {
    const repo = promptRepo(t, { config: null });
    mkdirSync(join(repo.cwd, CONFIG), { recursive: true });
    rejected(await repo.run(walk('plan')), CONFIG);
  });

  test('an empty schema: line, or one with only a comment, names no schema: it exits 2 and names the file', async (t) => {
    for (const config of ['schema:\ncontext: |\n  x\n', 'schema: # todo\n']) {
      const repo = promptRepo(t, { config });
      rejected(await repo.run(walk('plan')), CONFIG);
    }
  });
});

describe('how the step asks and reports', () => {
  test('at auto, ## Questions names the mode and the rules for needs-input and ## Answers', async (t) => {
    const repo = promptRepo(t);
    const questions = section(printed(await repo.run(walk('plan', { questions: 'auto' }))), '## Questions');
    assert.ok(questions.startsWith('The question mode is auto.'), questions);
    for (const text of ['needs-input', 'recommendation', '`## Answers`', 'Assumption', 'User', '`Confirmed by user: yes`', '(lets-go\naccepted the step\'s recommendation; the user did not decide)']) {
      assert.ok(questions.includes(text), `${text} in ${questions}`);
    }
  });

  test('at ask, the session puts every question to the user, and the step still lists them with recommendations', async (t) => {
    const repo = promptRepo(t);
    const questions = section(printed(await repo.run(walk('plan', { questions: 'ask' }))), '## Questions');
    assert.ok(questions.startsWith('The question mode is ask.'), questions);
    assert.ok(questions.includes('At ask, it puts every question to the user'), questions);
    assert.ok(questions.includes('lists\nevery open question') && questions.includes('Give a\nrecommendation where you have one.'), questions);
  });

  test('a confirmation carries no recommendation', async (t) => {
    const repo = promptRepo(t);
    const questions = section(printed(await repo.run(walk('plan'))), '## Questions');
    assert.ok(questions.includes('Give none for a question that asks\nthe user to confirm something, such as a brainstorm ledger, an issue\npacket or a discovery phase.'), questions);
    assert.ok(questions.includes("Give none either for a question that the\nstory's packet leaves to the user."), questions);
  });

  test('## The report shows the three outcomes, a message, and the evidence and quoting rules', async (t) => {
    const repo = promptRepo(t);
    const report = section(printed(await repo.run(walk('review-plan'))), '## The report');
    const blocks = reportBlocks(report);
    assert.deepEqual([...new Set(blocks.map((block) => block.split('\n')[0]))].sort(), ['outcome: done', 'outcome: failed', 'outcome: needs-input']);
    assert.ok(blocks.some((block) => block.includes('messages:')) && blocks.some((block) => block.includes('questions:')), report);
    for (const text of ['evidence:', 'questions:', 'reason:', '`Plan review: <verdict> for <sha>`', '`issue #<i>: <title>`', '`epic #<parent>: <title>`', '`story #<story>: <title>`', 'Write the report last.', 'Quote a line that\nholds `#` or `: `.', 'Put no other step-report block in the message.']) {
      assert.ok(report.includes(text), `${text} in ${report}`);
    }
  });

  test('every step but shape and story reads how to send a message, with an example that lets can read', async (t) => {
    const repo = promptRepo(t);
    for (const [step, args] of everyStep()) {
      const prompt = printed(await repo.run(args));
      if (step === 'shape' || step === 'story') {
        assert.ok(!prompt.includes('messages:'), step);
        continue;
      }
      const report = section(prompt, '## The report');
      const examples = reportBlocks(report).filter((block) => block.includes('messages:'));
      assert.equal(examples.length, 1, report);
      const read = readReport(`\`\`\`step-report\n${examples[0]}\`\`\`\n`);
      assert.ok(read.outcome === 'needs-input' && read.messages !== undefined, JSON.stringify(read));
      for (const key of ['to', 'text', 'evidence'] as const) assert.ok(read.messages[0][key], `${key} in ${examples[0]}`);
      assert.match(report, /\banswers\b/);
      // The rule for the test writer stands in one sentence or item.
      const rules = report.split(/\n\s*\n|\n(?=- )/).map((part) => part.replace(/\s+/g, ' '));
      assert.ok(rules.some((rule) => /\btest writer\b/.test(rule) && /\bno code\b/.test(rule)), report);
    }
  });
});

describe('what a step leaves when it stops to ask', () => {
  test('the plan prompt states the rule for what a step leaves before needs-input', async (t) => {
    const repo = promptRepo(t);
    const prompt = printed(await repo.run(walk('plan', { name: 'lets-go-chore' })));
    const questions = section(prompt, '## Questions');
    const flat = questions.replace(/\s+/g, ' ');
    for (const text of [
      'lets go records lets-go-chore',
      'disagreements',
      'done',
      'false',
      '.workspace/',
      'tasks.md',
      'brainstorm.md',
      'issue_kind',
      'draft pull request',
      'git status',
      'docs:',
      '.openspec.yaml',
      'needs-input',
    ]) {
      assert.ok(flat.includes(text), `${text} in ${questions}`);
    }
    assert.match(flat, /\bbefore\b/i, questions);

    const other = section(printed(await repo.run(walk('plan', { name: 'other-change' }))), '## Questions').replace(/\s+/g, ' ');
    assert.ok(other.includes('lets go records other-change'), other);
    assert.ok(!other.includes('lets go records lets-go-chore'), other);

    const stackedPrompt = printed(await repo.run([...walk('plan', { name: 'lets-go-chore' }), ...stacked('279', 'epic-run-skeleton', '290')]));
    assert.equal(section(stackedPrompt, '## Questions'), questions);
  });

  test('every step on a change branch states the rule in ## Questions', async (t) => {
    const repo = promptRepo(t);
    for (const step of ['review-plan', 'build-contracts', 'test', 'build', 'review-build']) {
      const questions = section(printed(await repo.run(walk(step, { name: 'lets-go-chore' }))), '## Questions');
      const flat = questions.replace(/\s+/g, ' ');
      for (const text of ['lets go records lets-go-chore', 'disagreements', 'done']) {
        assert.ok(flat.includes(text), `${step}: ${text} in ${questions}`);
      }
    }
  });

  test('the test prompt says to discard, not commit, the edits of a Lets-Step commit', async (t) => {
    const repo = promptRepo(t);
    const questions = section(printed(await repo.run(walk('test', { name: 'lets-go-chore' }))), '## Questions');
    const flat = questions.replace(/\s+/g, ' ');
    assert.ok(flat.includes('Lets-Step'), questions);
    assert.match(flat, /\bdiscard/i, questions);
    assert.match(flat, /\b(?:not|never) commit\b/i, questions);
  });

  test('the rule is the same at both question modes: ask and auto differ only in the question mode line', async (t) => {
    const repo = promptRepo(t);
    const askPrompt = printed(await repo.run(walk('plan', { name: 'lets-go-chore', questions: 'ask' })));
    const autoPrompt = printed(await repo.run(walk('plan', { name: 'lets-go-chore', questions: 'auto' })));
    assert.ok(section(askPrompt, '## Questions').replace(/\s+/g, ' ').includes('lets go records lets-go-chore'), askPrompt);
    assert.ok(section(autoPrompt, '## Questions').replace(/\s+/g, ' ').includes('lets go records lets-go-chore'), autoPrompt);
    assert.equal(askPrompt.replace('The question mode is ask.', 'The question mode is auto.'), autoPrompt);
  });

  test('the shape prompt does not state the rule, while the plan prompt does', async (t) => {
    const repo = promptRepo(t);
    for (const [shapeArgs, mode] of [[shapeIssue, 'ask'], [shapeIdea, 'auto']] as const) {
      const shapePrompt = printed(await repo.run(shapeArgs));
      const planPrompt = printed(await repo.run(walk('plan', { questions: mode })));
      assert.ok(!shapePrompt.includes('lets go records'), shapePrompt);
      assert.ok(section(planPrompt, '## Questions').replace(/\s+/g, ' ').includes('lets go records'), planPrompt);
    }
  });

  test('the story prompt does not state the rule, while the plan prompt does', async (t) => {
    const repo = promptRepo(t);
    const storyPrompt = printed(await repo.run(story({ questions: 'auto' })));
    const planPrompt = printed(await repo.run(walk('plan', { questions: 'auto' })));
    assert.ok(!storyPrompt.includes('lets go records'), storyPrompt);
    assert.ok(section(planPrompt, '## Questions').replace(/\s+/g, ' ').includes('lets go records'), planPrompt);
  });
});

const IDEA = 'add a --quiet flag to lets sync';
const shapeIssue = ['go', 'step-prompt', '--for', 'shape', '--issue', '180', '--issue-url', 'https://github.com/o/r/issues/180', '--branch', 'main', '--questions', 'ask'];
const shapeIdea = ['go', 'step-prompt', '--for', 'shape', '--idea', IDEA, '--branch', 'main', '--questions', 'auto'];

describe('the shape prompt', () => {
  test('for an issue: its header lines and the lets-shape sentence', async (t) => {
    const repo = promptRepo(t);
    const prompt = printed(await repo.run(shapeIssue));
    const [first, second] = prompt.split('\n');
    assert.equal(first, 'You run one step of a lets-go run: shape, for issue #180.');
    assert.equal(second, 'Issue: #180, https://github.com/o/r/issues/180. Branch: main.');
    assert.equal(section(prompt, '## What to run'), 'Invoke the `lets-shape` skill for issue #180, and stop where it stops.');
    assert.deepEqual(headings(prompt), ['## What to run', '## Writing', '## Questions', '## The report']);
  });

  test('for an idea: the idea word for word, and no schema or route', async (t) => {
    const repo = promptRepo(t);
    const prompt = printed(await repo.run(shapeIdea));
    const [first, second] = prompt.split('\n');
    assert.equal(first, 'You run one step of a lets-go run: shape, for an idea.');
    assert.equal(second, `Issue: none yet. The idea is: ${IDEA}. Branch: main.`);
    assert.equal(section(prompt, '## What to run'), 'Invoke the `lets-shape` skill for the idea above, and stop where it stops.');
    for (const text of ['Change schema:', 'Flow schema:', 'Route:']) assert.ok(!prompt.includes(text), `${text} in ${prompt}`);
  });

  test('for an idea whose search ran, the second line says so', async (t) => {
    const repo = promptRepo(t);
    const prompt = printed(await repo.run([...shapeIdea, '--searched']));
    assert.equal(prompt.split('\n')[1], `Issue: none yet. The idea is: ${IDEA}. Branch: main. Open issues were searched, and none is the same work.`);
  });

  test('it reads no openspec/config.yaml and names no flow schema', async (t) => {
    const repo = promptRepo(t, { config: null });
    const prompt = printed(await repo.run(['go', 'step-prompt', '--for', 'shape', '--idea', 'x', '--branch', 'main', '--questions', 'ask']));
    assert.ok(!prompt.includes('Flow schema:'), prompt);
  });

  test('neither form names a part of lets-shape', async (t) => {
    const repo = promptRepo(t);
    for (const args of [shapeIssue, shapeIdea]) {
      const prompt = printed(await repo.run(args));
      for (const text of ['Resume mode', 'Shape one issue', 'Discovery status: in-progress', 'Run discovery on it?', 'Change schema:', 'Flow schema:', 'Route:']) {
        assert.ok(!prompt.includes(text), `${text} in ${prompt}`);
      }
    }
  });
});

const WORKTREE = '.workspace/lets-go/worktrees/story-run-child-sessions';

/** The flags the story prompt requires, for #284 under #278. */
function story(overrides: Record<string, string> = {}): string[] {
  const values: Record<string, string> = {
    name: 'story-run-child-sessions', issue: '284', 'issue-url': 'https://github.com/o/r/issues/284', parent: '278',
    checkout: WORKTREE, schema: 'lets-minimal', route: 'Route: lets-minimal, because #284 is a Size S Story.', questions: 'auto', ...overrides,
  };
  return ['go', 'step-prompt', '--for', 'story', ...Object.entries(values).flatMap(([flag, value]) => [`--${flag}`, value])];
}

describe('the story prompt', () => {
  test('its header lines, the worktree, the schema and the question mode', async (t) => {
    const repo = promptRepo(t);
    const prompt = printed(await repo.run(story()));
    const [first, second] = prompt.split('\n');
    assert.equal(first, 'You run a story run of a lets-go epic run: #284, for the change story-run-child-sessions, under #278.');
    assert.equal(second, 'Issue: #284, https://github.com/o/r/issues/284. Branch: story-run-child-sessions. Change schema: lets-minimal. Flow schema: lets-standard. Route: lets-minimal, because #284 is a Size S Story.');
    const what = section(prompt, '## What to run');
    for (const text of ['`lets-go`', 'already claimed #284', `\`${WORKTREE}\``, 'Claim nothing, route nothing']) {
      assert.ok(what.includes(text), `${text} in ${what}`);
    }
    assert.ok(what.replace(/\s+/g, ' ').includes('gives out the work that is due'), what);
    assert.ok(!what.includes('Walk the step table'), what);
    const questions = section(prompt, '## Questions');
    assert.ok(questions.startsWith('The question mode is auto. The epic run applies it'), questions);
    assert.ok(questions.includes('Never ask the user in\nthis session'), questions);
    const report = section(prompt, '## The report');
    assert.ok(report.includes('Its outcome is done, with the pull request as its first\nevidence line; needs-input'), report);
  });

  test('its sections are What to run, Questions and The report, with no Writing', async (t) => {
    const repo = promptRepo(t);
    assert.deepEqual(headings(printed(await repo.run(story()))), ['## What to run', '## Questions', '## The report']);
  });

  test('it needs no writing reference', async (t) => {
    const repo = promptRepo(t, { reference: false });
    printed(await repo.run(story()));
  });

  test('it needs openspec/config.yaml: with none, it exits 2 and names the file', async (t) => {
    const repo = promptRepo(t, { config: null });
    rejected(await repo.run(story()), CONFIG);
  });

  test('outside a git repository, it exits 2 and says so', async (t) => {
    const repo = promptRepo(t, { notInRepo: true });
    rejected(await repo.run(story()), 'is not in a git repository');
  });
});

const stacked = (blocker: string, branch: string, pr: string) => ['--blocker', blocker, '--blocker-branch', branch, '--blocker-pr', pr];

describe('a stacked story\'s Stack section', () => {
  test('the plan step: right after ## What to run, naming the blocker, the base and the merge order', async (t) => {
    const repo = promptRepo(t);
    const prompt = printed(await repo.run([...walk('plan', { name: 'epic-run-failures', issue: '280' }), ...stacked('279', 'epic-run-skeleton', '290')]));
    assert.deepEqual(headings(prompt), ['## What to run', '## Stack', '## Writing', '## Questions', '## The report']);
    const stack = section(prompt, '## Stack');
    for (const text of ['#279', '`--base epic-run-skeleton`', '`Stacked on #290; merge that first.`', 'after the work item reference', '`gh pr edit epic-run-failures --base epic-run-skeleton`']) {
      assert.ok(stack.replace(/\s+/g, ' ').includes(text), `${text} in ${stack}`);
    }
  });

  test('the test step: the same sections as the plan step, with ## Stack after ## What to run', async (t) => {
    const repo = promptRepo(t);
    const prompt = printed(await repo.run([...walk('test'), ...stacked('140', 'base-change', '141')]));
    assert.deepEqual(headings(prompt), ['## What to run', '## Stack', '## Writing', '## Questions', '## The report']);
  });

  test('the build-contracts step: the same sections as the plan step, with ## Stack after ## What to run', async (t) => {
    const repo = promptRepo(t);
    const prompt = printed(await repo.run([...walk('build-contracts'), ...stacked('140', 'base-change', '141')]));
    assert.deepEqual(headings(prompt), ['## What to run', '## Stack', '## Writing', '## Questions', '## The report']);
  });

  test('the section names no reference, and the command reads no backlog', async (t) => {
    const repo = promptRepo(t);
    const gh = standIn(repo.standIns, 'gh', []);
    const prompt = printed(await repo.run([...walk('plan', { name: 'epic-run-failures', issue: '280' }), ...stacked('279', 'epic-run-skeleton', '290')]));
    assert.ok(!section(prompt, '## Stack').includes('Closes'), prompt);
    assert.deepEqual(gh.calls(), []);
  });

  test('the story prompt: right after ## What to run', async (t) => {
    const repo = promptRepo(t);
    const prompt = printed(await repo.run([...story(), ...stacked('282', 'epic-run-resume', '293')]));
    assert.deepEqual(headings(prompt), ['## What to run', '## Stack', '## Questions', '## The report']);
    const stack = section(prompt, '## Stack');
    assert.ok(stack.includes('`--base epic-run-resume`') && stack.includes('`Stacked on #293; merge that first.`'), stack);
  });

  test('the same text in every prompt of the story', async (t) => {
    const repo = promptRepo(t);
    const values = { name: 'epic-run-resume-child', issue: '300' };
    const stack = stacked('282', 'epic-run-resume', '293');
    const sections = [];
    for (const args of [story(values), walk('plan', values), walk('build', values), walk('test', values), walk('review-build', values)]) {
      sections.push(section(printed(await repo.run([...args, ...stack])), '## Stack'));
    }
    for (const other of sections.slice(1)) assert.equal(other, sections[0]);
  });

  test('a story that is not stacked has no ## Stack', async (t) => {
    const repo = promptRepo(t);
    assert.ok(!headings(printed(await repo.run(walk('build')))).includes('## Stack'));
    assert.ok(!headings(printed(await repo.run(story()))).includes('## Stack'));
  });

  test('part of a stack exits 2, naming the missing flags', async (t) => {
    const repo = promptRepo(t);
    rejected(await repo.run([...walk('plan'), '--blocker', '279']), '--blocker-branch', '--blocker-pr');
    rejected(await repo.run([...walk('plan'), '--blocker', '279', '--blocker-pr', '290']), '--blocker-branch');
  });
});

describe('flags that do not fit the step', () => {
  const rest = ['--name', 'x', '--issue', '1', '--issue-url', 'u', '--schema', 's', '--route', 'r', '--questions', 'ask'];
  const shape = ['go', 'step-prompt', '--for', 'shape', '--branch', 'main', '--questions', 'ask'];

  test('an unknown step names --for and the value', async (t) => {
    const repo = promptRepo(t);
    rejected(await repo.run(['go', 'step-prompt', '--for', 'review', ...rest]), '--for', 'review');
  });

  test('no step names --for', async (t) => {
    const repo = promptRepo(t);
    rejected(await repo.run(['go', 'step-prompt', ...rest]), '--for');
  });

  test('a missing flag is named', async (t) => {
    const repo = promptRepo(t);
    const args = walk('plan');
    args.splice(args.indexOf('--route'), 2);
    rejected(await repo.run(args), '--route');
    const testArgs = walk('test');
    testArgs.splice(testArgs.indexOf('--route'), 2);
    rejected(await repo.run(testArgs), '--route');
    const contractsArgs = walk('build-contracts');
    contractsArgs.splice(contractsArgs.indexOf('--route'), 2);
    rejected(await repo.run(contractsArgs), '--route');
    rejected(await repo.run(story().slice(0, -4)), '--route', '--questions');
  });

  test('a flag the step does not take is named', async (t) => {
    const repo = promptRepo(t);
    rejected(await repo.run([...shapeIssue, '--schema', 'lets-standard']), '--schema');
    rejected(await repo.run([...shapeIssue, ...stacked('1', 'b', '2')]), '--blocker');
    rejected(await repo.run([...walk('plan'), '--idea', 'x']), '--idea');
    rejected(await repo.run([...walk('build'), '--parent', '278']), '--parent');
    rejected(await repo.run([...walk('test'), '--parent', '370']), '--parent');
    rejected(await repo.run([...walk('build-contracts'), '--parent', '370']), '--parent');
    rejected(await repo.run([...walk('test'), '--idea', 'x']), '--idea');
  });

  test('shape with both an issue and an idea, or neither, names both flags', async (t) => {
    const repo = promptRepo(t);
    rejected(await repo.run([...shape, '--issue', '180', '--issue-url', 'u', '--idea', 'x']), '--issue', '--idea');
    rejected(await repo.run(shape), '--issue', '--idea');
  });

  test('shape with an issue but no URL names --issue-url', async (t) => {
    const repo = promptRepo(t);
    rejected(await repo.run([...shape, '--issue', '180']), '--issue-url');
  });

  test('a search without an idea names --searched and --idea', async (t) => {
    const repo = promptRepo(t);
    rejected(await repo.run([...shape, '--issue', '180', '--issue-url', 'u', '--searched']), '--searched', '--idea');
  });

  test('a question mode lets does not know names --questions and the value', async (t) => {
    const repo = promptRepo(t);
    rejected(await repo.run(walk('plan', { questions: 'loud' })), '--questions', 'loud');
  });

  test('a line break in any value but the idea is named', async (t) => {
    const repo = promptRepo(t);
    rejected(await repo.run(walk('plan', { route: 'Route: lets-minimal,\nbecause #149 is a Chore.' })), '--route');
    rejected(await repo.run(walk('build', { name: 'a\r\nb' })), '--name');
    const idea = printed(await repo.run([...shape, '--idea', 'two\nlines']));
    assert.ok(idea.includes('The idea is: two\nlines. Branch: main.'), idea);
  });
});

describe('lets-build and the contracts round', () => {
  test('lets-build holds the contracts round\'s words', async (t) => {
    const repo = promptRepo(t);
    // The words are what the build-contracts sentence adds to the build
    // sentence, so a rename in lets go step-prompt changes them here too.
    const contracts = section(printed(await repo.run(walk('build-contracts'))), '## What to run');
    const build = section(printed(await repo.run(walk('build'))), '## What to run');
    let start = 0;
    while (contracts[start] === build[start]) start++;
    let end = 0;
    while (contracts.at(-1 - end) === build.at(-1 - end)) end++;
    const words = contracts.slice(start, contracts.length - end).trim().replace(/,$/, '');
    assert.ok(words.length > 0, contracts);
    const file = 'skills/lets-build/SKILL.md';
    const text = readFileSync(join(repoRoot, file), 'utf8').replace(/\s+/g, ' ');
    assert.ok(text.includes(words), `${file} does not hold the words "${words}" that the build-contracts prompt writes`);
  });
});

describe('the help', () => {
  test('lets go --help names questions and step-prompt', async (t) => {
    const repo = promptRepo(t);
    const help = printed(await repo.run(['go', '--help']));
    assert.match(help, /^\s+questions\b/m);
    assert.match(help, /^\s+step-prompt\b/m);
  });

  test('lets go step-prompt --help names each step, each flag and the steps it is for, stdout, no file and the exit codes', async (t) => {
    const repo = promptRepo(t);
    const help = printed(await repo.run(['go', 'step-prompt', '--help']));
    for (const step of ['shape', 'plan', 'review-plan', 'build-contracts', 'build', 'test', 'review-build', 'story']) assert.match(help, new RegExp(`\\b${step}\\b`), step);
    assert.ok(help.replace(/\s+/g, ' ').includes('contracts round'), help);
    assert.match(help.replace(/\s+/g, ' '), /--for <step> .*\bbuild, test, review-build\b/, 'test sits between build and review-build');
    const flags = ['--name', '--issue', '--issue-url', '--branch', '--idea', '--searched', '--parent', '--checkout', '--schema', '--route', '--questions', '--blocker', '--blocker-branch', '--blocker-pr'];
    // Each option's entry: its line, and the wrapped lines under it.
    const entries = help.split('\n').reduce<string[]>((found, line) => {
      if (/^ {2}-/.test(line)) found.push(line.trim());
      else if (/^ {4,}\S/.test(line) && found.length > 0) found[found.length - 1] += ` ${line.trim()}`;
      return found;
    }, []);
    for (const flag of flags) {
      const entry = entries.find((text) => text.startsWith(`${flag} `) || text === flag);
      assert.ok(entry !== undefined, `${flag} in ${help}`);
      assert.match(entry, /\((every step|shape|plan|story)[^)]*\)$/, `the steps ${flag} is for: ${entry}`);
    }
    for (const flag of ['--for', '--name', '--schema', '--route']) {
      const entry = entries.find((text) => text.startsWith(`${flag} `));
      assert.ok(entry?.includes('build-contracts'), `build-contracts in ${flag}'s description: ${entry}`);
    }
    assert.ok(help.includes('stdout') && help.includes('writes no file'), help);
    assert.match(help, /^\s+0\s/m);
    assert.match(help, /^\s+2\s/m);
  });
});

/** Asserts that the command does not know `flag`: exit 2, nothing on stdout, `flag` on stderr, and no `flag` in the help. */
async function unknownFlag(repo: DelegateRepo, args: string[], flag: string): Promise<void> {
  const result = await repo.run(args);
  assert.equal(result.code, 2, result.output);
  assert.equal(result.stdout, '');
  assert.ok(result.stderr.includes(flag), `${flag} in ${result.stderr}`);
  const help = printed(await repo.run(['go', 'step-prompt', '--help']));
  assert.ok(!help.includes(flag), `the help still names ${flag}`);
}

// A dispute is a message now: lets delegate step run --message puts it in the prompt.
describe('a test prompt after a dispute', () => {
  const QUESTION = 'The test `records print the plan key` in tests/go/records.test.ts expects `planned`.\n';

  // Each dispute file that the command read before, and its text. null makes a folder.
  const FILES: [string, string, string | null][] = [
    ['that holds a question', 'd.md', QUESTION],
    ['that quotes a fence', 'd.md', 'The test reads:\n```ts\nassert.equal(key, \'planned\');\n```\n'],
    ['in a subfolder', 'sub/d.md', QUESTION],
    ['in .workspace/', '.workspace/lets-go/lets-go-story-test-dispute.md', QUESTION],
    ['that is a folder', 'folder', null],
    ['of only white space', 'd.md', '  \n\t\n'],
    ['that is empty', 'd.md', ''],
  ];
  for (const [name, file, text] of FILES) {
    test(`the dispute file ${name} is not read: lets go step-prompt has no --dispute-file`, async (t) => {
      const repo = promptRepo(t);
      const path = join(repo.cwd, file);
      mkdirSync(text === null ? path : dirname(path), { recursive: true });
      if (text !== null) writeFileSync(path, text);
      await unknownFlag(repo, [...walk('test'), '--dispute-file', file], '--dispute-file');
      if (text !== null) assert.equal(readFileSync(path, 'utf8'), text);
    });
  }

  test('the dispute file that is missing: lets go step-prompt has no --dispute-file', async (t) => {
    await unknownFlag(promptRepo(t), [...walk('test'), '--dispute-file', 'missing.md'], '--dispute-file');
  });

  test('the dispute file in a stacked prompt: the flag is gone, and the prompt has no ## Dispute', async (t) => {
    const repo = promptRepo(t);
    const args = [...walk('test'), ...stacked('140', 'base-change', '141')];
    assert.deepEqual(headings(printed(await repo.run(args))), ['## What to run', '## Stack', '## Writing', '## Questions', '## The report']);
    writeFileSync(join(repo.cwd, 'd.md'), QUESTION);
    await unknownFlag(repo, [...args, '--dispute-file', 'd.md'], '--dispute-file');
  });

  test('the dispute file is absent: a test prompt with no --dispute-file holds no ## Dispute', async (t) => {
    const repo = promptRepo(t);
    const prompt = printed(await repo.run(walk('test')));
    assert.ok(!prompt.includes('## Dispute'), prompt);
  });

  test('the dispute file for another step exits 2 and names --dispute-file', async (t) => {
    const repo = promptRepo(t);
    writeFileSync(join(repo.cwd, 'd.md'), QUESTION);
    for (const step of ['build', 'plan', 'build-contracts', 'review-build']) await unknownFlag(repo, [...walk(step), '--dispute-file', 'd.md'], '--dispute-file');
  });

  test('the prompt says how to send a message, writes nothing, and holds no message of the open record', async (t) => {
    const repo = promptRepo(t);
    writeRun(repo.cwd, '149', [sent('3f2a9c1d', { from: 'build', session: 'lets-go-chore-build', to: 'test' })]);
    const before = [git(repo.cwd, 'status', '--porcelain').stdout, recordText(repo.cwd, '149')];
    const prompt = printed(await repo.run(walk('test')));
    assert.ok(prompt.includes('messages:') && !prompt.includes('3f2a9c1d'), prompt);
    assert.deepEqual([git(repo.cwd, 'status', '--porcelain').stdout, recordText(repo.cwd, '149')], before);
  });
});

/** Every step that `--for` takes, with arguments that print its prompt. */
const everyStep = (): [string, string[]][] => [
  ['shape', shapeIssue], ['story', story()],
  ...['plan', 'review-plan', 'build-contracts', 'test', 'build', 'review-build'].map((step): [string, string[]] => [step, walk(step)]),
];

/** The steps that the help's entry of `flag` names, in parentheses at its end. */
function helpSteps(help: string, flag: string): string | undefined {
  return new RegExp(`${flag}(?: <[^>]+>)? [^(]*\\(([^)]*)\\)`).exec(help.slice(help.indexOf('Options:')).replace(/\s+/g, ' '))?.[1];
}

describe('an omitted code review', () => {
  test('the review build prompt holds ## Omitted review, and only with the flag', async (t) => {
    const repo = promptRepo(t);
    const prompt = printed(await repo.run([...walk('review-build'), '--omit-code-review']));
    assert.deepEqual(headings(prompt), ['## What to run', '## Omitted review', '## Writing', '## Questions', '## The report']);
    const omitted = section(prompt, '## Omitted review').replace(/\s+/g, ' ');
    assert.ok(omitted.includes('Check choices'), omitted);
    assert.match(omitted, /\bno code review\b/i);
    assert.equal(section(prompt, '## What to run'), 'Invoke the `lets-review-build` skill for the change `lets-go-chore`, for issue #149, and stop where it stops.');
    assert.ok(!printed(await repo.run(walk('review-build'))).includes('## Omitted review'));
  });

  test('a stacked prompt: ## Omitted review after ## Stack and before ## Writing', async (t) => {
    const repo = promptRepo(t);
    const prompt = printed(await repo.run([...walk('review-build'), ...stacked('140', 'base-change', '141'), '--omit-code-review']));
    assert.deepEqual(headings(prompt), ['## What to run', '## Stack', '## Omitted review', '## Writing', '## Questions', '## The report']);
  });

  test('only review-build takes --omit-code-review, as the help says', async (t) => {
    const repo = promptRepo(t);
    for (const [step, args] of everyStep()) {
      const result = await repo.run([...args, '--omit-code-review']);
      if (step === 'review-build') printed(result);
      else rejected(result, '--omit-code-review');
    }
    assert.equal(helpSteps(printed(await repo.run(['go', 'step-prompt', '--help'])), '--omit-code-review'), 'review-build');
  });

  test('lets-review-build reads the section by the heading that the prompt writes', async (t) => {
    const repo = promptRepo(t);
    const before = headings(printed(await repo.run(walk('review-build'))));
    const added = headings(printed(await repo.run([...walk('review-build'), '--omit-code-review']))).filter((heading) => !before.includes(heading));
    assert.equal(added.length, 1);
    const file = 'skills/lets-review-build/SKILL.md';
    assert.ok(readFileSync(join(repoRoot, file), 'utf8').includes(`\`${added[0]}\``), `${file} does not name the section ${added[0]}`);
  });
});

// The missed work is a message now, as a dispute is.
describe('a repeated build\'s prompt', () => {
  const FACTS: [string, string][] = [
    ['--missed-by', 'review plan, round 3'],
    ['--missed-work', 'task 2.4: exit 4 when the base is missing'],
    ['--missed-evidence', 'finding 1 of the Plan review section of pull request #484'],
  ];

  test('the three facts are refused, and the prompt of a build holds no ## Missed work', async (t) => {
    const repo = promptRepo(t);
    await unknownFlag(repo, [...walk('build'), ...FACTS.flat()], '--missed-');
    assert.deepEqual(headings(printed(await repo.run(walk('build')))), ['## What to run', '## Writing', '## Questions', '## The report']);
  });

  test('a value that holds Markdown or a quote is refused as any other', async (t) => {
    await unknownFlag(promptRepo(t), [...walk('build'), '--missed-work', 'task 2.4: `$&` isn\'t "$1", ## or ```'], '--missed-work');
  });

  test('a stacked prompt: no ## Missed work after ## Stack', async (t) => {
    const repo = promptRepo(t);
    const args = [...walk('build'), ...stacked('140', 'base-change', '141')];
    await unknownFlag(repo, [...args, ...FACTS.flat()], '--missed-');
    assert.deepEqual(headings(printed(await repo.run(args))), ['## What to run', '## Stack', '## Writing', '## Questions', '## The report']);
  });

  test('each fact alone is refused, and is named', async (t) => {
    const repo = promptRepo(t);
    for (const fact of FACTS) await unknownFlag(repo, [...walk('build'), ...fact], fact[0]);
  });

  test('a fact that is blank or holds a line break is refused, and is named', async (t) => {
    const repo = promptRepo(t);
    for (const value of ['', ' ', 'two\nlines']) await unknownFlag(repo, [...walk('build'), '--missed-by', value], '--missed-by');
  });

  test('no step takes the three facts, as the help says', async (t) => {
    const repo = promptRepo(t);
    for (const [, args] of everyStep()) await unknownFlag(repo, [...args, ...FACTS.flat()], '--missed-');
  });
});
