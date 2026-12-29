// Text checks for lets-go requirements whose scenarios quote file text and
// that no other test reads: the overview of parts, the reference files, the
// bold pull request sections, the plain step names, the text blocks, and the
// fixed commands of the epic run, the shape step and review build.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { repo } from '../support/lets.ts';
import { readText, skillFiles } from './texts.ts';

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

test('a resumed story reads its pull request and moves a merged base to the default branch', () => {
  const text = fold(readText(repo, `${REFERENCES}/epic-run.md`).source);
  for (const command of ['gh pr list --head <name> --state all', 'gh pr edit <story-pr> --base <default>']) assert.ok(text.includes(command), command);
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

test('review build says only the flow\'s schema decides the code review', () => {
  const start = fold(sectionBody('skills/lets-review-build/SKILL.md', 'Start'));
  assert.ok(start.includes("Only the flow's schema decides the code review."), start);
  assert.ok(start.includes("Neither the change's schema nor the route line in a `lets-go` step prompt does"), start);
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

test('Start finds, confirms, routes and claims the issue: SKILL.md names the sections, lets go request and no gh repo view or git ls-remote', () => {
  const skill = readText(repo, GO);
  const headings = new Set(skill.headings.map((heading) => heading.text));
  for (const name of ['Find the source of demand', 'Confirm the packet', 'Route', 'Glossary preflight', 'Claim', 'Import the glossary checkpoint']) {
    assert.ok(headings.has(name) || skill.source.includes(name), `${GO} names ${name}`);
  }
  assert.ok(skill.source.includes('lets go request'), `${GO} names lets go request`);
  assert.ok(skill.source.includes('lets backlog claim <i>'), `${GO} names lets backlog claim <i>`);
  for (const gone of ['gh repo view', 'git ls-remote --heads origin refs/heads/<name>', 'gh issue view <i> --json createdAt', 'gh project', 'gh api graphql', 'lets-build']) {
    assert.ok(!skill.source.includes(gone), `${GO} still holds ${gone}`);
  }
  const check = sectionBody(GO, 'Check the issue');
  const reqIdx = check.indexOf('lets go request');
  const demandIdx = check.indexOf('#find-the-source-of-demand');
  assert.ok(reqIdx !== -1 && demandIdx !== -1 && reqIdx < demandIdx, 'Check the issue names lets go request before #find-the-source-of-demand');
  assert.ok(!sectionBody(GO, 'Find the source of demand').includes('If an open issue blocks it, say so and stop'));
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

test('lets-go reads and claims the backlog only through lets backlog and lets go request, with no gh backlog commands or lets backlog key', () => {
  const files = skillFiles(repo, 'skills/lets-go').map((path) => readText(repo, path));
  const combined = files.map((file) => file.source).join('\n');
  for (const gone of ['gh project', 'projectsV2', '--add-assignee', '--remove-assignee', 'gh issue', 'gh label', 'lets backlog key', 'lets backlog unmarked']) {
    for (const file of files) {
      assert.ok(!file.source.includes(gone), `${file.path} still holds ${gone}`);
    }
  }
  for (const present of ['lets go request', 'lets backlog ready', 'lets backlog item <i>', 'lets backlog find', 'lets backlog claim <i>', 'lets backlog release <i>', 'lets backlog parents']) {
    assert.ok(combined.includes(present), `skills/lets-go names ${present}`);
  }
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
