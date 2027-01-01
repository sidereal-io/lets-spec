// Text checks for lets-go requirements whose scenarios quote file text and
// that no other test reads: the overview of parts, the reference files, the
// bold pull request sections, the plain step names, the text blocks, and the
// fixed commands of the epic run, the shape step and review build.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { repo, runLets } from '../support/lets.ts';
import { readText, skillFiles } from './texts.ts';
import { STOP_REASONS } from '../../lets/src/go/enter.ts';

const GO = 'skills/lets-go/SKILL.md';
const REFERENCES = 'skills/lets-go/references';
const fold = (text: string) => text.replace(/\s+/g, ' ');

/** The lines under heading `title` in `path`, up to the next heading of the same or higher level. */
function sectionBody(path: string, title: string): string {
  const text = readText(repo, path);
  const at = text.headings.findIndex((heading) => heading.text === title);
  assert.notEqual(at, -1, `${path} has a section called ${title}`);
  const next = text.headings.find((heading, index) => index > at && heading.level <= text.headings[at].level);
  return text.source.split('\n').slice(text.headings[at].line, next ? next.line - 1 : undefined).join('\n');
}

/** Each line inside a fenced code block whose info string is `text`, in `source`. */
function textBlockLines(source: string): string[] {
  const lines: string[] = [];
  let fence: { marker: string; text: boolean } | null = null;
  for (const raw of source.split('\n')) {
    const trimmed = raw.trim();
    if (fence === null) {
      const open = /^(`{3,}|~{3,})(.*)$/.exec(trimmed);
      if (open) fence = { marker: open[1], text: open[2].trim() === 'text' };
    } else if (trimmed.startsWith(fence.marker[0].repeat(fence.marker.length)) && trimmed.replace(/[`~]/g, '') === '') {
      fence = null;
    } else if (fence.text) {
      lines.push(trimmed);
    }
  }
  return lines;
}

const PARTS: [string, string][] = [
  ['Read the settings', '#read-the-settings'],
  ['Read the request', '#read-the-request'],
  ['Start from an idea', '#start-from-an-idea'],
  ['Check the issue', '#check-the-issue'],
  ['Run the shape step', '#run-the-shape-step'],
  ['Run the epic', 'references/epic-run.md#run-the-epic'],
  ['Route', '#route'],
  ['Enter the branch', '#enter-the-branch'],
  ['Set the question mode', '#set-the-question-mode'],
  ['Give out the work', '#give-out-the-work'],
  ['End of the run', '#end-of-the-run'],
];

test('lets-go opens with an overview of its eleven parts, in run order, each a heading', () => {
  const text = readText(repo, GO);
  const placeholders = text.headings.find((heading) => heading.level === 2 && heading.text === 'Placeholders');
  assert.ok(placeholders !== undefined, `${GO} has ## Placeholders`);
  const before = text.source.split('\n').slice(0, placeholders.line - 1);
  const cells = before.map((line) => /^\| \[([^\]]+)\]\(([^)]+)\) \|/.exec(line)).filter((match) => match !== null).map((match) => [match[1], match[2]]);
  assert.deepEqual(cells, PARTS);
  const level2 = text.headings.filter((heading) => heading.level === 2).map((heading) => heading.text);
  const parts = PARTS.map(([part]) => part).filter((part) => part !== 'Run the epic');
  assert.deepEqual(level2.filter((heading) => parts.includes(heading)), parts);
  assert.ok(!level2.includes('Start') && !level2.includes('Run the epic'), level2.join(', '));
  assert.ok(readText(repo, `${REFERENCES}/epic-run.md`).headings.some((heading) => heading.level === 2 && heading.text === 'Run the epic'));
});

test('lets-go keeps its seven reference files, each opening with a title and when to read it', () => {
  const files = readdirSync(join(repo, REFERENCES)).sort();
  assert.deepEqual(files, ['epic-run.md', 'glossary-handoff.md', 'records.md', 'shape.md', 'story-run.md', 'subagent.md', 'terms.md']);
  const skill = new Set(readText(repo, GO).headings.map((heading) => heading.text));
  for (const file of files) {
    const text = readText(repo, `${REFERENCES}/${file}`);
    const [title, , first] = text.source.split('\n');
    assert.match(title, /^# \S/, `${file} opens with a # title`);
    assert.match(first, /^Read this file /, `${file} says when a run reads it`);
    for (const heading of text.headings.filter((h) => h.level >= 2)) {
      if (heading.text === 'Start from an idea' || heading.text === 'Run the shape step') continue;
      assert.ok(!skill.has(heading.text), `${GO} still holds ${file}'s heading ${heading.text}`);
    }
  }
});

test('lets-go names a pull request section in bold, not in code font', () => {
  assert.ok(sectionBody(`${REFERENCES}/records.md`, 'Records that disagree').includes('**Code review**'));
  for (const path of skillFiles(repo, 'skills/lets-go')) {
    const spans = readText(repo, path).spans.map((span) => span.text);
    for (const section of ['Code review', 'Plan review']) assert.ok(!spans.includes(section), `${path} names ${section} in code font`);
  }
});

test('lets-go names a step in plain words in prose, and keeps the --for names in the <step> row', () => {
  for (const path of skillFiles(repo, 'skills/lets-go')) {
    const text = fold(readText(repo, path).source);
    for (const gone of ['Run the `shape` step', 'When `review-build` reports', 'after `shape`, go on']) assert.ok(!text.includes(gone), `${path} says ${gone}`);
  }
  const row = sectionBody(GO, 'Placeholders').split('\n').find((line) => line.startsWith('| `<step>` |')) ?? '';
  for (const step of ['shape', 'plan', 'review-plan', 'build-contracts', 'test', 'build', 'review-build']) assert.ok(row.includes(`\`${step}\``), `the <step> row names ${step}`);
});

test('lets-go gives each whole printed line in a text block', () => {
  assert.ok(textBlockLines(sectionBody(GO, 'Read the request')).includes('Picked #<i>: <title>, the next ready issue.'));
  const lines = textBlockLines(sectionBody(GO, 'The step lines'));
  for (const line of ['Failed review build: <reason>', 'Failed shape: <reason>']) assert.ok(lines.includes(line), `${line} in a text block`);
  assert.ok(textBlockLines(sectionBody(GO, 'Run a step')).includes('Assigning <assignment> to <session>: role <for>; models <models>.'));
});

test('the skill holds no stack sequence: it reads no pull request, fetches and compares no branch, and moves no base', () => {
  const check = fold(sectionBody(GO, 'Check the issue'));
  assert.ok(check.includes('lets go epic stack'), 'Check the issue runs lets go epic stack');
  for (const path of [GO, `${REFERENCES}/epic-run.md`]) {
    const text = fold(readText(repo, path).source);
    for (const gone of ['git merge-base', 'git fetch origin <blocker-branch>', 'gh pr edit', 'gh pr list', 'lets go epic settle <parent> <story> --on-different-branches']) {
      assert.ok(!text.includes(gone), `${path} still holds ${gone}`);
    }
  }
});

test('Check the issue runs lets go epic stack after lets go request and before the source of demand, and acts on its three results', () => {
  const check = sectionBody(GO, 'Check the issue');
  const request = check.indexOf('lets go request');
  const stack = check.indexOf('lets go epic stack');
  const demand = check.indexOf('](#find-the-source-of-demand)');
  assert.ok(stack !== -1, 'Check the issue names lets go epic stack');
  assert.ok(request !== -1 && request < stack && stack < demand, 'lets go request, then lets go epic stack, then Find the source of demand');
  for (const result of ['stacked', 'not-stacked', 'settled']) assert.ok(check.includes(`\`${result}\``), `Check the issue names \`${result}\``);
  for (const gone of ['`fetch-failed`', '`edit-failed`', '`read-failed`']) assert.ok(!check.includes(gone), `Check the issue still holds ${gone}`);
});

test('no file of lets-go has a stack procedure, and no text links one', () => {
  for (const path of skillFiles(repo, 'skills/lets-go')) {
    const text = readText(repo, path);
    for (const gone of ['Stack the story', 'Take up a started story', "Read a pull request's base"]) {
      assert.ok(!text.headings.some((heading) => heading.text === gone), `${path} still has the heading ${gone}`);
    }
    for (const gone of ['#stack-the-story', '#take-up-a-started-story', '#read-a-pull-requests-base']) {
      assert.ok(!text.source.includes(gone), `${path} still links ${gone}`);
    }
  }
});

test('Run the epic prints what lets go epic start gives, and moves no base and settles no moved story itself', () => {
  // The first of the numbered actions starts the epic run.
  const start = fold(sectionBody(`${REFERENCES}/epic-run.md`, 'Run the epic').split(/^2\. /m)[0]);
  assert.ok(start.includes('lets go epic start <parent>'), start);
  assert.ok(start.includes('`print`'), start);
  for (const gone of ['base-moves', 'gh pr edit', 'lets go epic settle']) assert.ok(!start.includes(gone), `the start of the epic run still holds ${gone}`);
});

test('the lines an epic run prints while children run include the lines of a base move', () => {
  const paragraphs = sectionBody(`${REFERENCES}/epic-run.md`, 'Start the story run').split(/\n\s*\n/).map(fold);
  const listed = paragraphs.filter((paragraph) => paragraph.includes('`Stacks on` lines'));
  assert.equal(listed.length, 1, 'one paragraph lists the lines the epic run prints');
  assert.match(listed[0], /\bbase\b/, listed[0]);
});

test('with no child session, the epic run prints its line and gives out the story\'s work itself', () => {
  const body = sectionBody(`${REFERENCES}/epic-run.md`, 'Wait for the wave');
  assert.ok(textBlockLines(body).includes('No child session could start for #<i>, so this session walks its steps.'));
  assert.ok(body.includes('../SKILL.md#give-out-the-work'));
});

test('the discovery map is checked with git status and committed on the story\'s branch', () => {
  const text = fold(readText(repo, `${REFERENCES}/shape.md`).source);
  for (const fixed of ['git status --porcelain -uall -- openspec/discovery.md openspec/discovery', 'docs: the discovery map from #<parent>']) assert.ok(text.includes(fixed), fixed);
});

test('review build says the flow\'s schema decides the code review, and that only the Omitted review section of the step prompt omits it', () => {
  const start = fold(sectionBody('skills/lets-review-build/SKILL.md', 'Start'));
  assert.match(start, /\bthe flow's schema decides the code review\b/i);
  assert.match(start, /\bneither the change's schema nor the route line in a `lets-go` step prompt does\b/i);
  assert.ok(start.includes('`## Omitted review`'), start);
  // The flow's schema alone no longer decides.
  assert.ok(!start.includes("Only the flow's schema decides the code review."), start);
});

/** The data rows of each Markdown table in `body`, as arrays of trimmed cell strings. */
function tableRows(body: string): string[][] {
  return body.split('\n')
    .filter((line) => line.startsWith('|') && !/^\|(?:\s*:?-{3,}:?\s*\|)+$/.test(line.trim()))
    .map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()));
}

test('Read the request holds a table for the results of lets go request and no lets backlog key', () => {
  const body = sectionBody(GO, 'Read the request');
  const rows = tableRows(body);
  assert.ok(rows.length >= 5, `expected header + 4 rows in Read the request table, got ${rows.length}`);
  const firstCells = rows.slice(1).map((row) => row[0]);
  assert.ok(firstCells.some((cell) => /\bstop\b/.test(cell)), `table has a row for stop: ${firstCells.join(' | ')}`);
  assert.ok(firstCells.some((cell) => /request:\s*issue|\bissue\b/.test(cell)), `table has a row for request: issue: ${firstCells.join(' | ')}`);
  assert.ok(firstCells.some((cell) => /request:\s*idea|\bidea\b/.test(cell)), `table has a row for request: idea: ${firstCells.join(' | ')}`);
  assert.ok(firstCells.some((cell) => /request:\s*next|\bnext\b/.test(cell)), `table has a row for request: next: ${firstCells.join(' | ')}`);
  assert.ok(!body.includes('lets backlog key'), 'Read the request holds no lets backlog key');
});

test('removed requirement: An entry table says where the run goes after the request', () => {
  const body = sectionBody(GO, 'Read the request');
  // Surviving boundary: Read the request still runs lets go request.
  assert.ok(body.includes('lets go request'), 'Read the request names lets go request');
  // Removed behavior: the old 6-cell checkout-by-request table is gone.
  const rows = tableRows(body);
  assert.ok(!rows.some((row) => row[0] === 'The checkout'), 'Read the request no longer has a checkout column');
  assert.ok(!rows.some((row) => /A checkout at the default branch/i.test(row[0]) || /Another branch/i.test(row[0])), 'Read the request no longer has checkout rows');
});

test('Enter the branch acts on the result of lets go enter, and runs no Git command or lets sync of its own', () => {
  const body = sectionBody(GO, 'Enter the branch');
  assert.ok(body.includes('lets go enter'), 'Enter the branch runs lets go enter');
  for (const flag of ['--name', '--schema', '--start', '--base', '--worktree']) {
    assert.ok(body.includes(flag), `Enter the branch names ${flag}`);
  }
  for (const gone of ['git switch', 'git worktree add', 'git merge --ff-only', 'git check-ignore', 'lets sync']) {
    assert.ok(!body.includes(gone), `Enter the branch still holds ${gone}`);
  }
});

test('Start finds, confirms, routes and claims the issue: SKILL.md names the sections, lets go request and lets go enter, and no Claim or backlog claim', () => {
  const skill = readText(repo, GO);
  const headings = new Set(skill.headings.map((heading) => heading.text));
  for (const name of ['Find the source of demand', 'Confirm the packet', 'Route', 'Glossary preflight', 'Import the glossary checkpoint']) {
    assert.ok(headings.has(name) || skill.source.includes(name), `${GO} names ${name}`);
  }
  assert.ok(!headings.has('Claim'), `${GO} has no Claim heading`);
  for (const path of skillFiles(repo, 'skills/lets-go')) {
    const fileHeadings = readText(repo, path).headings.map((h) => h.text);
    assert.ok(!fileHeadings.includes('Claim'), `${path} has no Claim heading`);
    assert.ok(!fileHeadings.includes("The story's worktree"), `${path} has no The story's worktree heading`);
  }
  assert.ok(skill.source.includes('lets go request'), `${GO} names lets go request`);
  assert.ok(skill.source.includes('lets go enter'), `${GO} names lets go enter`);
  for (const gone of ['lets backlog claim <i>', 'gh repo view', 'git ls-remote --heads origin refs/heads/<name>', 'gh issue view <i> --json createdAt', 'gh project', 'gh api graphql', 'lets-build']) {
    assert.ok(!skill.source.includes(gone), `${GO} still holds ${gone}`);
  }
  const check = sectionBody(GO, 'Check the issue');
  const reqIdx = check.indexOf('lets go request');
  const demandIdx = check.indexOf('#find-the-source-of-demand');
  assert.ok(reqIdx !== -1 && demandIdx !== -1 && reqIdx < demandIdx, 'Check the issue names lets go request before #find-the-source-of-demand');
  assert.ok(!sectionBody(GO, 'Find the source of demand').includes('If an open issue blocks it, say so and stop'));
});

test('Each lets-go procedure returns a result: no Claim section in SKILL.md, and Glossary preflight returns to Enter the branch', async () => {
  const skill = readText(repo, GO);
  assert.ok(!skill.headings.some((h) => h.text === 'Claim'), `${GO} has no Claim section`);
  const help = await runLets(['go', 'enter', '--help'], { cwd: repo });
  assert.equal(help.code, 0, help.output);
  for (const reason of STOP_REASONS) assert.ok(help.stdout.includes(reason), `lets go enter --help names ${reason}`);

  const preflight = sectionBody(`${REFERENCES}/glossary-handoff.md`, 'Glossary preflight');
  assert.ok(preflight.includes('#enter-the-branch'), 'Glossary preflight returns to Enter the branch');
  assert.ok(!preflight.includes('#claim'), 'Glossary preflight does not return to Claim');
  assert.ok(!/^Next:/m.test(preflight), 'Glossary preflight has no Next: line');
  const preflightProse = readText(repo, `${REFERENCES}/glossary-handoff.md`).prose
    .filter((p) => {
      const text = readText(repo, `${REFERENCES}/glossary-handoff.md`);
      const at = text.headings.findIndex((h) => h.text === 'Glossary preflight');
      const next = text.headings.find((h, i) => i > at && h.level <= text.headings[at].level);
      return p.line > text.headings[at].line && (next === undefined || p.line < next.line);
    })
    .map((p) => p.text)
    .join('\n');
  assert.doesNotMatch(preflightProse, /\bstops?\b/i, 'Glossary preflight holds no stop/stops outside code');
});

test('Each part names the action for each result: Enter the branch names unresolved, checkpoint-failed and all eight lets go enter stops, with no claimed or branch-exists', () => {
  const body = sectionBody(GO, 'Enter the branch');
  for (const result of ['unresolved', 'checkpoint-failed', ...STOP_REASONS]) {
    assert.ok(body.includes(`\`${result}\``), `Enter the branch names \`${result}\``);
  }
  assert.ok(!body.includes('`claimed`'), 'Enter the branch holds no `claimed`');
  assert.ok(!body.includes('`branch-exists`'), 'Enter the branch holds no `branch-exists`');
});

test('Each lets-go rule is written once: Enter the branch has no branch lookup, Find the source of demand has no return to Enter the branch, and no Claim or The story\'s worktree exists', () => {
  const enter = sectionBody(GO, 'Enter the branch');
  for (const gone of ['branch-exists', 'git branch --list', 'git ls-remote']) {
    assert.ok(!enter.includes(gone), `Enter the branch still holds ${gone}`);
  }
  const demand = fold(sectionBody(GO, 'Find the source of demand'));
  assert.ok(!demand.includes('return to *Enter the branch*') && !demand.includes('return to [Enter the branch]'), demand);
  assert.ok(!readText(repo, GO).headings.some((h) => h.text === 'Claim'), `${GO} still has Claim heading`);
  assert.ok(!readText(repo, `${REFERENCES}/epic-run.md`).headings.some((h) => h.text === "The story's worktree"), 'epic-run.md still has The story\'s worktree heading');
});

test('lets-go reads the glossary file only for a story with a glossary handoff: Find the source of demand and Enter the branch name Glossary handoff, resolved and no-owned-edits', () => {
  const demand = sectionBody(GO, 'Find the source of demand');
  assert.ok(demand.includes('**Glossary handoff**'), 'Find the source of demand names **Glossary handoff**');
  assert.ok(demand.includes('references/glossary-handoff.md'), 'Find the source of demand links references/glossary-handoff.md');
  assert.ok(demand.includes('`resolved`'), 'Find the source of demand names `resolved`');

  const enter = sectionBody(GO, 'Enter the branch');
  assert.ok(enter.includes('**Glossary handoff**'), 'Enter the branch names **Glossary handoff**');
  assert.ok(enter.includes('references/glossary-handoff.md'), 'Enter the branch links references/glossary-handoff.md');
  assert.ok(enter.includes('`no-owned-edits`'), 'Enter the branch names `no-owned-edits`');
});

test('lets-go passes the rest of the request to lets go request after -- with single-quote escaping and runs no lets backlog key', () => {
  const body = fold(sectionBody(GO, 'Read the request'));
  assert.ok(body.includes('lets go request --'), 'Read the request passes the request after -- to lets go request');
  assert.ok(body.includes("'\\''"), 'Read the request keeps single-quote escaping');
  assert.ok(!body.includes('lets backlog key'), 'Read the request holds no lets backlog key');
});

test('Check the issue reads change-branch from lets go request before #confirm-the-packet and runs no git ls-remote or git branch --list', () => {
  const body = sectionBody(GO, 'Check the issue');
  const confirmIdx = body.indexOf('#confirm-the-packet');
  const reqIdx = body.indexOf('lets go request');
  const branchIdx = body.indexOf('change-branch');
  assert.ok(confirmIdx !== -1, 'Check the issue links #confirm-the-packet');
  assert.ok(reqIdx !== -1 && reqIdx < confirmIdx, 'lets go request comes before #confirm-the-packet');
  assert.ok(branchIdx !== -1 && branchIdx < confirmIdx, 'change-branch comes before #confirm-the-packet');
  assert.ok(!body.includes('git ls-remote'), 'Check the issue holds no git ls-remote');
  assert.ok(!body.includes('git branch --list <name>'), 'Check the issue holds no git branch --list <name>');
});

test('a lost claim on next retries with lets go request --exclude instead of lets backlog ready --exclude', () => {
  const skill = readText(repo, GO).source;
  assert.match(skill, /lets go request\b[^`\n]*--exclude/, 'SKILL.md uses lets go request with --exclude for a lost claim');
  assert.ok(!sectionBody(GO, 'Find the source of demand').includes('lets backlog ready --exclude 149'));
});

test('lets-go reads and claims the backlog only through lets backlog, lets go request, lets go enter and lets go epic next, with no gh backlog commands, lets backlog claim or lets backlog thread', () => {
  const files = skillFiles(repo, 'skills/lets-go').map((path) => readText(repo, path));
  const combined = files.map((file) => file.source).join('\n');
  for (const gone of ['gh project', 'projectsV2', '--add-assignee', '--remove-assignee', 'gh issue', 'gh label', 'lets backlog key', 'lets backlog unmarked', 'lets backlog claim <i>', 'lets backlog thread', 'lets-shape read this thread.']) {
    for (const file of files) {
      assert.ok(!file.source.includes(gone), `${file.path} still holds ${gone}`);
    }
  }
  for (const present of ['lets go request', 'lets go epic next', 'lets backlog item <i>', 'lets backlog find', 'lets go enter <i>', 'lets backlog release <i>', 'lets backlog parents']) {
    assert.ok(combined.includes(present), `skills/lets-go names ${present}`);
  }
});

test('An epic run gives each story run a worktree of its own through lets go enter --worktree, with no git worktree add, git worktree remove, git check-ignore or lets sync', () => {
  const skill = readText(repo, GO).source;
  const epic = readText(repo, `${REFERENCES}/epic-run.md`).source;
  assert.ok(skill.includes('lets go enter') && skill.includes('--worktree'), 'SKILL.md runs lets go enter with --worktree');
  assert.ok(!epic.includes('git worktree remove'), 'epic-run.md runs no git worktree remove itself');
  assert.ok(!readText(repo, `${REFERENCES}/epic-run.md`).headings.some((h) => h.text === "The story's worktree"), 'epic-run.md has no The story\'s worktree heading');
  for (const gone of ['git worktree add', 'git check-ignore', 'lets sync']) {
    assert.ok(!skill.includes(gone), `${GO} still holds ${gone}`);
    assert.ok(!epic.includes(gone), `epic-run.md still holds ${gone}`);
  }
});

test('An epic run keeps its record through lets go epic: all seven calls appear in lets-go, with no lines file, waves file, lets backlog waves or bare lets go epic', () => {
  const files = skillFiles(repo, 'skills/lets-go').map((path) => readText(repo, path));
  const combined = files.map((file) => file.source).join('\n');
  for (const call of ['lets go epic start', 'lets go epic next', 'lets go epic picked', 'lets go epic skipped', 'lets go epic stack', 'lets go epic settle', 'lets go epic lines']) {
    assert.ok(combined.includes(call), `skills/lets-go names ${call}`);
  }
  for (const gone of ['epic-<parent>-lines.txt', 'epic-<parent>-waves.json', 'lets backlog waves']) {
    for (const file of files) {
      assert.ok(!file.source.includes(gone), `${file.path} still holds ${gone}`);
    }
  }
  for (const file of files) {
    for (const span of file.spans) {
      if (span.text === 'lets go epic') {
        assert.fail(`${file.path} names bare \`lets go epic\` without a call`);
      }
    }
  }
});

test('An epic run keeps its record through lets go epic: the skill holds no line format', () => {
  const files = skillFiles(repo, 'skills/lets-go').map((path) => readText(repo, path));
  const goneFormats = [
    'Waves for #<parent>:',
    '#<story> waits for #<other>: <reason>.',
    'the next ready story under #<parent>.',
    'started in an earlier run, under #<parent>.',
    '#<story> <story-name>: merged, <pr-url>',
    'it depends on #<failed>, which did not finish',
  ];
  for (const file of files) {
    const folded = fold(file.source);
    for (const format of goneFormats) {
      assert.ok(!folded.includes(format), `${file.path} still holds line format ${format}`);
    }
  }
});

test('A failure or a stop skips only the stories that depend on it: lets go epic settle <parent> <story> --failed appears once under A stop in an epic run, and no the epic run stopped at', () => {
  const files = skillFiles(repo, 'skills/lets-go').map((path) => readText(repo, path));
  const needle = 'lets go epic settle <parent> <story> --failed';
  let count = 0;
  for (const file of files) {
    const folded = fold(file.source);
    let idx = folded.indexOf(needle);
    while (idx !== -1) {
      count++;
      idx = folded.indexOf(needle, idx + needle.length);
    }
    assert.ok(!folded.includes('the epic run stopped at'), `${file.path} still holds "the epic run stopped at"`);
  }
  assert.equal(count, 1, `expected "${needle}" once across skills/lets-go, found ${count}`);
  const stopSection = fold(sectionBody(`${REFERENCES}/epic-run.md`, 'A stop in an epic run'));
  assert.ok(stopSection.includes(needle), `A stop in an epic run holds "${needle}"`);
});

test('An epic run prints its waves before the first pick: lets go epic start appears once across lets-go, under Run the epic, before the first lets go epic next', () => {
  const files = skillFiles(repo, 'skills/lets-go').map((path) => readText(repo, path));
  let count = 0;
  for (const file of files) {
    const folded = fold(file.source);
    let idx = folded.indexOf('lets go epic start');
    while (idx !== -1) {
      count++;
      idx = folded.indexOf('lets go epic start', idx + 'lets go epic start'.length);
    }
  }
  assert.equal(count, 1, `expected "lets go epic start" once across skills/lets-go, found ${count}`);
  const runEpic = fold(sectionBody(`${REFERENCES}/epic-run.md`, 'Run the epic'));
  const startIdx = runEpic.indexOf('lets go epic start');
  const nextIdx = runEpic.indexOf('lets go epic next');
  assert.ok(startIdx !== -1 && nextIdx !== -1 && startIdx < nextIdx, 'Run the epic names lets go epic start before the first lets go epic next');
});

test('removed requirement: Claim instructions describe session arbitration', async () => {
  // Replacement boundary: lets go enter --help describes session arbitration and links the issue comments reference.
  const help = await runLets(['go', 'enter', '--help'], { cwd: repo });
  assert.equal(help.code, 0, help.output);
  const flat = fold(help.stdout);
  assert.match(flat, /assigned issue gives taken before any write/i);
  assert.match(flat, /two sessions.*claim at once.*one winner.*taken/i);
  assert.match(flat, /issue comments reference/i);
  assert.match(flat, /read-lag/i);
  // Removed behavior: Claim and lets backlog claim leave lets-go.
  const skill = readText(repo, GO);
  assert.ok(!skill.headings.some((h) => h.text === 'Claim'), `${GO} still has a Claim heading`);
  assert.ok(!skill.source.includes('lets backlog claim'), `${GO} still holds lets backlog claim`);
});

test('removed requirement: Claim recovery names the next action', async () => {
  // Replacement/surviving boundary: Recover from a failed import keeps result: not-found, and lets go enter --help describes claim-failed and undo.
  const recover = fold(sectionBody(`${REFERENCES}/glossary-handoff.md`, 'Recover from a failed import'));
  assert.ok(recover.includes('result: not-found'), 'Recover from a failed import keeps result: not-found');
  assert.match(recover, /inspect/i, 'Recover from a failed import asks to inspect the issue');
  const help = await runLets(['go', 'enter', '--help'], { cwd: repo });
  assert.equal(help.code, 0, help.output);
  assert.ok(help.stdout.includes('claim-failed'), 'lets go enter --help names claim-failed');
  // Removed behavior: Claim and its own result: not-found recovery leave SKILL.md.
  const skill = readText(repo, GO);
  assert.ok(!skill.headings.some((h) => h.text === 'Claim'), `${GO} still has a Claim heading`);
  assert.ok(!skill.source.includes('result: not-found'), `${GO} still holds result: not-found`);
});

test('Backlog errors covers lets go request errors and SKILL.md handles exit 4', () => {
  const body = fold(sectionBody(GO, 'Backlog errors'));
  const whole = fold(readText(repo, GO).source);
  assert.ok(body.includes('lets go request'), 'Backlog errors names lets go request');
  assert.match(whole, /\bexits?\s+4\b|\bexit code\s+4\b/, 'SKILL.md handles lets go request exit 4');
});

test('lets-go delegates the checkout decision to lets go request and passes --start <start> on later calls', () => {
  const skill = fold(readText(repo, GO).source);
  const settings = sectionBody(GO, 'Read the settings');
  assert.ok(!skill.includes('lets backlog find <branch>'), 'SKILL.md holds no lets backlog find <branch>');
  assert.ok(!skill.includes('git fetch origin <default>'), 'SKILL.md holds no git fetch origin <default>');
  assert.ok(!settings.includes('git status --porcelain'), 'Read the settings holds no git status --porcelain');
  assert.ok(skill.includes('--start <start>'), 'SKILL.md passes --start <start> on later lets go request calls');
});

/** How often `needle` is in `text`. */
const count = (text: string, needle: string) => text.split(needle).length - 1;

test('Confirm the packet and Route act on the packet and route keys, and read no item, thread or parent', () => {
  for (const [title, key] of [['Confirm the packet', '`packet`'], ['Route', '`route`']]) {
    const body = fold(sectionBody(GO, title));
    assert.ok(body.includes(key), `${title} names the ${key} key`);
    for (const gone of ['lets backlog item', 'lets backlog thread', 'Shared decisions', '| --- |', '|---|']) assert.ok(!body.includes(gone), `${title} still holds ${gone}`);
  }
});

test('the route table is gone: no file of lets-go holds a row of it or a route line for lets-minimal', () => {
  assert.ok(readText(repo, GO).headings.some((h) => h.level === 2 && h.text === 'Route'), `${GO} has ## Route`);
  assert.ok(fold(sectionBody(GO, 'Route')).includes('`route`'), 'Route names the route key');
  for (const path of skillFiles(repo, 'skills/lets-go')) {
    const text = fold(readText(repo, path).source);
    for (const gone of ['| Kind Chore |', 'Route: lets-minimal, because', 'relies on or creates']) assert.ok(!text.includes(gone), `${path} still holds ${gone}`);
  }
});

test('the packet check is in none of lets-go\'s files: no required line of a Story, and no watermark', () => {
  const confirm = fold(sectionBody(GO, 'Confirm the packet'));
  for (const result of ['`complete`', '`needs-shape`', '`epic`']) assert.ok(confirm.includes(result), `Confirm the packet names ${result}`);
  for (const path of skillFiles(repo, 'skills/lets-go')) {
    const text = readText(repo, path).source;
    for (const gone of ['**Persona served**', '**How to reproduce**', 'watermark']) assert.ok(!text.includes(gone), `${path} still holds ${gone}`);
  }
});

test('lets-go writes Done shape once, and links the issue comments reference once', () => {
  const all = skillFiles(repo, 'skills/lets-go').map((path) => fold(readText(repo, path).source)).join('\n');
  assert.equal(count(all, 'Done shape: <date>. <evidence>'), 1);
  const skill = readText(repo, GO).source;
  assert.equal(count(skill, '../lets-shape/references/issue-comments.md'), 1);
  assert.equal(count(skill, '](../lets-shape/references/issue-comments.md)'), 1);
});

test('next runs lets go request for each candidate between its prerequisite and its packet, and not again for the pick', () => {
  const demand = sectionBody(GO, 'Find the source of demand');
  const next = fold(demand.slice(demand.search(/^3\. /m)));
  const prerequisite = next.indexOf('#check-the-prerequisite)');
  const request = next.indexOf('lets go request', prerequisite);
  const packet = next.indexOf('#confirm-the-packet)', prerequisite);
  assert.ok(prerequisite !== -1 && packet !== -1, next);
  assert.ok(request !== -1 && request < packet, 'the next case runs lets go request before Confirm the packet');

  const pick = tableRows(sectionBody(GO, 'Read the request')).find((row) => row[0].includes('`candidates`'));
  assert.ok(pick !== undefined, 'Read the request has a row for candidates');
  assert.ok(!pick[1].includes("-- '<i>'"), `the candidates row runs a second lets go request: ${pick[1]}`);
  assert.ok(!fold(sectionBody(GO, 'Check the issue')).includes('and for each story an epic run picks'), 'Check the issue reads a picked story again');
});

test('the candidates row of Read the request goes on to Check the issue with the picked candidate\'s result', () => {
  const pick = tableRows(sectionBody(GO, 'Read the request')).find((row) => row[0].includes('`candidates`'));
  assert.ok(pick !== undefined, 'Read the request has a row for candidates');
  const action = fold(pick[1]);
  assert.ok(action.includes('[Check the issue](#check-the-issue)'), `the candidates row goes to Check the issue: ${action}`);
  assert.ok(action.includes('lets go request'), `the candidates row names the candidate's lets go request: ${action}`);
  assert.ok(!action.includes('act on its result, an error included'), `the candidates row acts on a second result: ${action}`);
});

const START = "lets go assignments '<goal>' --start";
const WAIT = "lets go assignments '<goal>' --wait --timeout-minutes 5";
const END = "lets go assignments '<goal>' --end";
/** Every file of lets-go, folded to one line, by path. */
const letsGoTexts = () => skillFiles(repo, 'skills/lets-go').map((path) => ({ path, text: fold(readText(repo, path).source) }));
/** The files of lets-go that hold `needle`, one entry for each time. */
const holders = (needle: string) => letsGoTexts().flatMap(({ path, text }) => Array<string>(count(text, needle)).fill(path));

test('Read the request starts the assignment record once it is past a story run\'s child, and waits for an earlier run\'s delegates while --wait exits 6', () => {
  const body = fold(sectionBody(GO, 'Read the request'));
  const child = body.indexOf('You run a story run of a lets-go epic run:');
  const start = body.indexOf(START);
  assert.ok(start !== -1, `Read the request runs ${START}`);
  assert.ok(child !== -1 && child < start, 'a story run\'s child leaves before the record is started');
  // An idea's goal is its shape name, so the record starts after that is known.
  assert.ok(body.indexOf('lets go shape-name') < start, 'the record starts after the goal is known');
  assert.ok(body.includes('`running`') && body.includes(WAIT), `Read the request runs ${WAIT} while running is not empty`);
  assert.match(body.slice(start), /\b6\b/, 'Read the request names exit 6');
  assert.deepEqual(holders(START), [GO], 'the record is started in one place');
  assert.deepEqual(holders('lets go assignments').filter((path) => path.endsWith('story-run.md')), [], 'a story run\'s child runs no lets go assignments');
});

test('End of the run closes the assignment record once, after the pull request\'s URL and the epic run\'s lines', () => {
  const body = fold(sectionBody(GO, 'End of the run'));
  const end = body.indexOf(END);
  assert.ok(end !== -1, `End of the run runs ${END}`);
  for (const printed of ['gh pr view <name> --json url --jq .url', 'lets go epic lines <parent>']) {
    assert.ok(body.includes(printed) && body.indexOf(printed) < end, `${printed} comes before ${END}`);
  }
  assert.deepEqual(holders(END), [GO], 'the record is closed in one place');
});

test('Wait for the wave reads the children from the running and handed-back lists of lets go assignments', () => {
  const body = fold(sectionBody(`${REFERENCES}/epic-run.md`, 'Wait for the wave'));
  for (const named of ["lets go assignments '<goal>'", '`running`', '`handed-back`', '`role`', 'story']) assert.ok(body.includes(named), `Wait for the wave names ${named}`);
  assert.ok(body.includes('lets delegate step wait --timeout-minutes 5 --name epic-run-stacks-story --name epic-run-failures-story'), body);
});

test('no file of lets-go keeps a children file, or runs grep, echo or : > for a list of children', () => {
  assert.ok(fold(sectionBody(`${REFERENCES}/epic-run.md`, 'Wait for the wave')).includes('lets delegate step wait'));
  for (const path of skillFiles(repo, 'skills/lets-go')) {
    const text = readText(repo, path);
    assert.ok(!/epic-<parent>-children/.test(text.source), `${path} still names the children file`);
    const commands = text.code.map((line) => line.text.trim()).filter((line) => /^(grep|echo|: >)/.test(line));
    assert.deepEqual(commands, [], `${path} still runs a command for a list of children`);
  }
});

test('Give out the work passes over an entry whose settled is true', () => {
  // Each bullet, numbered action and paragraph of the section.
  const pieces = sectionBody(GO, 'Give out the work').split(/\n\s*\n|\n(?=- |\d+\. )/).map(fold);
  assert.ok(pieces.some((piece) => piece.includes('`settled`') && /\bpass(es)? over\b/.test(piece)), 'Give out the work says to pass over a settled entry');
});

const DISPUTE_LINES = [
  'Dispute round: the build step disputes <test> in <file>; sending it to the test writer.',
  'Dispute round: the test writer changed <test> in commit <sha>.',
  'Dispute round: the test writer kept <test>: <reason>',
  'Dispute round: the specs leave a gap for <test>; the question goes to the user.',
  'Failed dispute round: <reason>',
];

test('Run a dispute round gives each of its five printed lines in a text block', () => {
  const lines = textBlockLines(sectionBody(GO, 'Run a dispute round'));
  assert.deepEqual(DISPUTE_LINES.filter((line) => !lines.includes(line)), [], 'the lines that no text block holds');
});

const MOVED = '`the dispute round moved the test record`';

test('a dispute round that makes the test record null fails with a reason and an instruction that are true for null', () => {
  const dispute = fold(sectionBody(GO, 'Run a dispute round'));
  assert.ok(dispute.includes(MOVED), `Run a dispute round names the reason ${MOVED}`);
  assert.match(dispute, /\boff the branch\b/, "the stop says to take the round's commit off the branch");
  assert.match(dispute, /\bnull\b/, 'Run a dispute round says what to do for a null test record');
  for (const path of ['openspec/changes/<name>/', 'docs/decisions/']) assert.ok(dispute.includes(path), `the stop for a null record names ${path}`);
  assert.ok(!dispute.includes(`${MOVED}: its commit carries a \`Lets-Step: test\` trailer`), 'the reason says of every round that its commit carries the trailer');

  // Each case's instruction must sit under its own bullet, so a swap of the two is caught.
  const named = '**The record names a commit:**';
  const nulled = '**The record is `null`:**';
  const namedAt = dispute.indexOf(named);
  const nulledAt = dispute.indexOf(nulled);
  assert.ok(namedAt >= 0 && nulledAt > namedAt, `Run a dispute round has the bullet ${named}, then the bullet ${nulled}`);
  const namedBullet = dispute.slice(namedAt, nulledAt);
  const nullBullet = dispute.slice(nulledAt, dispute.indexOf(' 3. ', nulledAt));
  assert.match(namedBullet, /\bname it\b/, 'the bullet for a record that names a commit names that commit');
  for (const path of ['openspec/changes/<name>/', 'docs/decisions/']) assert.ok(nullBullet.includes(path), `the bullet for a null record names ${path}`);
  assert.ok(nullBullet.includes("Name no commit as the record's"), 'the bullet for a null record names no commit as the record\'s');
});

test("a story run's child names the test record's commit only when the record names one", () => {
  const pass = fold(sectionBody(`${REFERENCES}/story-run.md`, 'Pass the questions up'));
  assert.ok(pass.includes('`failed at dispute round: `'), 'Pass the questions up gives the reason of a failed round');
  assert.ok(pass.includes('(../SKILL.md#act-on-the-rounds-outcome)'), "Pass the questions up links to Act on the round's outcome for the moved-record stop");
  assert.ok(!pass.includes(`For ${MOVED}, add the commit that the \`test\` record now names`), 'the child names a commit for every moved record, a null one included');
});

test('A stop in an epic run settles a failed dispute round as a failure of `dispute round`', () => {
  const stop = fold(sectionBody(`${REFERENCES}/epic-run.md`, 'A stop in an epic run'));
  assert.ok(stop.includes("--failed '<step name>'"), stop);
  assert.match(stop, /`dispute round`|--failed '?dispute round\b/, 'A stop in an epic run gives `dispute round` as the <step name> of a failed dispute round');
});

/**
 * Each sentence of `body` that says the test writer's tests are never
 * changed or edited, and names no exception: neither the builder's own
 * judgment nor the user's answer.
 */
function absoluteRules(body: string): string[] {
  return fold(body).split(/(?<=[.:]\**) /)
    .filter((sentence) => /\b(?:never|must not|without) (?:edit|chang)\w*/i.test(sentence) && /\btests\b|\bthem\b/.test(sentence))
    .filter((sentence) => !/\bown judgment\b|\buser's answer\b/.test(sentence));
}

test("no text says that the builder never changes the test writer's tests with no exception", () => {
  // The glossary's Test writer entry states the rule with its exception.
  const glossary = sectionBody('openspec/glossary.md', 'Test writer');
  assert.match(fold(glossary), /never changes its tests on its own judgment, only as the user's answer/);
  assert.deepEqual(absoluteRules(glossary), []);
  // The main lets-go spec holds the rule too, but it changes only at archive.
  const places = [
    ['skills/lets-test/SKILL.md', "Let's test"],
    ['skills/lets-review-build/SKILL.md', 'Write the test ownership'],
    ['README.md', '`lets-go`: one issue in one run'],
    ['openspec/specs/test-ownership/spec.md', 'Purpose'],
  ];
  const found = places.flatMap(([path, title]) => absoluteRules(sectionBody(path, title)).map((sentence) => `${path}: ${sentence}`));
  assert.deepEqual(found, []);
});
