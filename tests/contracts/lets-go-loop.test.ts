// Contract checks for lets-go's coordinator loop: the loop reads steps from
// `lets go records <name>` instead of keeping a step table or loop Skip lines
// in SKILL.md, prints an Assigning line before each session it starts, and
// links its glossary terms (including Assignment and Delegate) at first use.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { repo } from '../support/lets.ts';
import { readText, skillFiles, type Text } from './texts.ts';

const GO = 'skills/lets-go/SKILL.md';
const EPIC_RUN = 'skills/lets-go/references/epic-run.md';
const MESSAGES = 'skills/lets-go/references/messages.md';
const RECORDS = 'skills/lets-go/references/records.md';
const STORY_RUN = 'skills/lets-go/references/story-run.md';
const SUBAGENT = 'skills/lets-go/references/subagent.md';

const fold = (text: string) => text.replace(/\s+/g, ' ');

function letsGoFiles(): Text[] {
  return skillFiles(repo, 'skills/lets-go').map((path) => readText(repo, path));
}

/** The lines under heading `title` in `path`, up to the next heading of the same or higher level. */
function sectionBody(path: string, title: string): string {
  const text = readText(repo, path);
  const at = text.headings.findIndex((heading) => heading.text === title);
  assert.notEqual(at, -1, `${path} has a section called ${title}`);
  const next = text.headings.find((heading, index) => index > at && heading.level <= text.headings[at].level);
  return text.source.split('\n').slice(text.headings[at].line, next ? next.line - 1 : undefined).join('\n');
}

/**
 * Strips YAML frontmatter, fenced code blocks and inline code spans (even
 * across line breaks within a paragraph) from `source`, preserving line
 * count and character offsets within lines so prose text and Markdown links
 * remain intact for first-mention checks.
 */
function proseWithoutFrontmatterOrCode(source: string): string[] {
  const lines = source.split('\n');
  let start = 0;
  if (lines[0]?.trim() === '---') {
    const close = lines.indexOf('---', 1);
    if (close !== -1) start = close + 1;
  }
  const out: string[] = Array.from({ length: start }, () => '');
  let fence = '';
  let span = 0;
  for (let i = start; i < lines.length; i++) {
    const raw = lines[i];
    if (fence !== '') {
      const trimmed = raw.trim();
      if (/^(`+|~+)$/.test(trimmed) && trimmed[0] === fence[0] && trimmed.length >= fence.length) fence = '';
      out.push('');
      continue;
    }
    const opening = /^ *(?:(`{3,})[^`]*$|(~{3,}))/.exec(raw);
    if (opening) {
      fence = opening[1] ?? opening[2];
      span = 0;
      out.push('');
      continue;
    }
    if (raw.trim() === '') {
      span = 0;
      out.push('');
      continue;
    }
    let cleaned = '';
    for (let j = 0; j < raw.length;) {
      if (raw[j] === '`') {
        let n = 0;
        while (raw[j + n] === '`') n++;
        if (span === 0) span = n;
        else if (n === span) span = 0;
        cleaned += ' '.repeat(n);
        j += n;
        continue;
      }
      cleaned += span === 0 ? raw[j] : ' ';
      j++;
    }
    out.push(cleaned);
  }
  return out;
}

test('lets-go has no table header starting | Step | Skill |', () => {
  const files = letsGoFiles();
  const skill = readText(repo, GO);
  assert.ok(skill.headings.some((h) => h.level === 2 && h.text === 'Give out the work'), `${GO} has ## Give out the work`);
  for (const text of files) {
    const bad = text.source.split('\n').filter((line) => line.startsWith('| Step | Skill |'));
    assert.deepEqual(bad, [], `${text.path} still holds a step table header`);
  }
});

test('lets-go keeps ## The step lines, and drops every Skip line, shape\'s too, and old step-table headings', () => {
  const files = letsGoFiles();
  const skill = readText(repo, GO);
  const allFolded = files.map((text) => ({ path: text.path, text: fold(text.source) }));

  assert.ok(
    skill.headings.some((h) => h.level === 2 && h.text === 'The step lines'),
    `${GO} has ## The step lines`,
  );

  const goneSkipLines = [
    'Skipped shape:',
    'last edited <date>',
    'the backlog gives no edit date',
    'Skipped plan:',
    'Skipped review plan:',
    'Skipped build contracts:',
    'Skipped test:',
    'Skipped build:',
    'Skipped review build:',
  ];
  for (const { path, text } of allFolded) {
    for (const line of goneSkipLines) {
      assert.ok(!text.includes(line), `${path} still holds ${line}`);
    }
  }

  // Shape's line now comes from the packet key.
  const stepLines = fold(sectionBody(GO, 'The step lines'));
  for (const named of ['lets go request', '`packet`', '`line`']) assert.ok(stepLines.includes(named), `The step lines names ${named}`);

  const goneHeadings = new Set(['The step table', 'Walk the step table', "The change's name"]);
  for (const text of files) {
    for (const heading of text.headings) {
      assert.ok(!goneHeadings.has(heading.text), `${text.path} still has heading ${heading.text}`);
    }
  }
});

test('lets-go holds the fixed Assigning line', () => {
  const allFolded = letsGoFiles().map((text) => fold(text.source)).join('\n');
  assert.ok(
    allFolded.includes('Assigning <assignment> to <session>: role <for>; models <models>.'),
    'lets-go holds the Assigning line form',
  );
});

test('Give out the work and Read the report name lets go records <name> and restate no done test', () => {
  for (const heading of ['Give out the work', 'Read the report']) {
    const body = fold(sectionBody(GO, heading));
    assert.ok(body.includes('lets go records <name>'), `${heading} names lets go records <name>`);
    assert.ok(!body.includes('gh pr view <name> --json number,url,state,isDraft,body'), `${heading} does not read gh pr view for done tests`);
    assert.ok(!body.includes('openspec instructions apply'), `${heading} does not call openspec instructions apply`);
  }
});

test('each glossary term in SKILL.md links to references/terms.md on its first mention', () => {
  const lines = proseWithoutFrontmatterOrCode(readText(repo, GO).source);
  const full = lines.join('\n');

  const terms: { name: string; anchor: string; pattern: RegExp }[] = [
    { name: 'packet', anchor: 'packet', pattern: /(?<![-\w])packets?(?![-\w])/i },
    { name: 'step', anchor: 'step', pattern: /(?<![-\w])steps?(?![-\w])(?!\s+reports?\b)/i },
    { name: 'build round', anchor: 'build-round', pattern: /(?<![-\w])build\s+rounds?(?![-\w])/i },
    { name: 'step report', anchor: 'step-report', pattern: /(?<![-\w])step\s+reports?(?![-\w])/i },
    { name: 'question mode', anchor: 'question-mode', pattern: /(?<![-\w])question\s+modes?(?![-\w])/i },
    { name: 'checkout at the default branch', anchor: 'checkout-at-the-default-branch', pattern: /(?<![-\w])checkout\s+at\s+the\s+default\s+branch(?![-\w])/i },
    { name: 'assignment', anchor: 'assignment', pattern: /(?<![-\w])assignments?(?![-\w])/i },
    { name: 'delegate', anchor: 'delegate', pattern: /(?<![-\w])delegates?(?![-\w])/i },
  ];

  // For each term, find its first match in prose (stripping link targets so
  // references/terms.md#step doesn't match as prose text, while keeping the
  // line number of the match so we can verify the link on that line/span).
  for (const { name, anchor, pattern } of terms) {
    // Replace URLs/link targets `](...)` with spaces of equal length so we
    // match prose and link text only, preserving character offsets in `full`.
    const visible = full.replace(/\]\([^)]*\)/g, (m) => `]${' '.repeat(m.length - 1)}`);
    const match = pattern.exec(visible);
    assert.ok(match !== null, `${GO} mentions ${name}`);
    const before = full.slice(0, match.index);
    const startLine = before.split('\n').length - 1;
    const endLine = full.slice(0, match.index + match[0].length).split('\n').length - 1;
    // Allow a wrapped link across the matched lines (and the immediately following line for `](...)`).
    const windowText = lines.slice(startLine, endLine + 2).join(' ');
    assert.ok(
      windowText.includes(`references/terms.md#${anchor}`),
      `first mention of "${name}" on line ${startLine + 1} does not link references/terms.md#${anchor}: ${windowText}`,
    );
  }
});

test('Backlog errors and Enter the branch say assignee, not your assignment or assignment of yours, and Enter the branch holds no failed-claim copy', () => {
  const backlogErrors = fold(sectionBody(GO, 'Backlog errors'));
  assert.ok(!/\byour assignment\b/i.test(backlogErrors) && !/\bassignment of yours\b/i.test(backlogErrors), backlogErrors);
  assert.ok(/\bassignee\b/i.test(backlogErrors), `Backlog errors says assignee: ${backlogErrors}`);

  const enterBranch = fold(sectionBody(GO, 'Enter the branch'));
  assert.ok(!/\byour assignment\b/i.test(enterBranch) && !/\bassignment of yours\b/i.test(enterBranch), enterBranch);
  assert.ok(enterBranch.includes('lets go enter'), `Enter the branch runs lets go enter: ${enterBranch}`);
  assert.ok(!enterBranch.includes('may still list you as an assignee'), `Enter the branch holds no copy of failed-claim wording: ${enterBranch}`);
});

test('the opening paragraphs of SKILL.md link build round and do not repeat its definition', () => {
  const text = readText(repo, GO);
  const overview = text.headings.find((h) => h.level === 2 && h.text === 'The run at a glance');
  assert.ok(overview !== undefined, `${GO} has ## The run at a glance`);
  const intro = fold(text.source.split('\n').slice(0, overview.line - 1).join('\n'));
  assert.match(intro, /\[build rounds?\]\(references\/terms\.md#build-round\)/, intro);
  assert.ok(!intro.includes('commits the shared contracts only and ticks no task'), intro);
});

test('Give out the work names *Check an earlier review* in italics and lets-review-plan with no link to ../lets-review-plan/', () => {
  const body = fold(sectionBody(GO, 'Give out the work'));
  assert.ok(body.includes('*Check an earlier review*'), body);
  assert.ok(body.includes('lets-review-plan'), body);
  assert.ok(!body.includes('../lets-review-plan/'), body);
});

test('every section with a stop links epic-run.md#a-stop-in-an-epic-run', () => {
  const overview = fold(sectionBody(GO, 'The run at a glance'));
  assert.ok(overview.includes('epic-run.md#a-stop-in-an-epic-run'), 'overview sentence links a-stop-in-an-epic-run');
  for (const heading of ['Backlog errors', 'Check the issue', 'Enter the branch', 'Give out the work', 'Run a step', 'Read the report', 'Relay the questions']) {
    const body = fold(sectionBody(GO, heading));
    assert.ok(body.includes('epic-run.md#a-stop-in-an-epic-run'), `${heading} links a-stop-in-an-epic-run`);
  }
  const recordsBody = fold(sectionBody(RECORDS, 'Records that disagree'));
  assert.ok(recordsBody.includes('epic-run.md#a-stop-in-an-epic-run'), 'Records that disagree links a-stop-in-an-epic-run');
});

test('Give out the work uses lets go records <name> and the steps key and runs no done test itself', () => {
  const body = fold(sectionBody(GO, 'Give out the work'));
  assert.ok(body.includes('lets go records <name>'), body);
  assert.match(body, /`steps`|the steps key/, body);
  assert.ok(!body.includes('gh pr view <name> --json number,url,state,isDraft,body'), body);
  assert.ok(!body.includes('openspec instructions apply'), body);
});

test('story-run.md links ../SKILL.md#give-out-the-work, takes <schema> from Change schema:, and Read the request links it', () => {
  const storyRun = readText(repo, STORY_RUN);
  const opening = fold(storyRun.source.split('\n').slice(0, 10).join('\n'));
  assert.match(opening, /story run's child session/i, opening);
  assert.ok(storyRun.source.includes('../SKILL.md#give-out-the-work'), `${STORY_RUN} links ../SKILL.md#give-out-the-work`);

  const takeUp = fold(sectionBody(STORY_RUN, 'Take up the story run'));
  assert.ok(takeUp.includes('`Change schema:`') && takeUp.includes('`<schema>`'), takeUp);

  const readRequest = fold(sectionBody(GO, 'Read the request'));
  assert.ok(readRequest.includes('You run a story run of a lets-go epic run:'), readRequest);
  assert.ok(readRequest.includes('references/story-run.md'), readRequest);
});

test('the Assigning line is written once in Run a step, and the other four callers link it with their values', () => {
  const needle = 'Assigning <assignment> to <session>: role <for>; models <models>.';
  const files = letsGoFiles();
  let count = 0;
  for (const text of files) {
    const folded = fold(text.source);
    let idx = folded.indexOf(needle);
    while (idx !== -1) {
      count++;
      idx = folded.indexOf(needle, idx + needle.length);
    }
  }
  assert.equal(count, 1, `expected "${needle}" once across lets-go files, found ${count}`);

  const runAStep = fold(sectionBody(GO, 'Run a step'));
  assert.ok(runAStep.includes(needle), `Run a step holds "${needle}"`);

  const startStory = fold(sectionBody(EPIC_RUN, 'Start the story run'));
  assert.ok(startStory.includes('../SKILL.md#run-a-step'), 'Start the story run links #run-a-step');
  assert.ok(startStory.includes('story #<i>') && startStory.includes('<assignment>'), startStory);

  const relayStory = fold(sectionBody(EPIC_RUN, "Relay a story run's questions"));
  assert.ok(relayStory.includes('../SKILL.md#run-a-step'), "Relay a story run's questions links #run-a-step");
  assert.ok(relayStory.includes('story #<i>') && relayStory.includes('<assignment>'), relayStory);

  const subagent = fold(sectionBody(SUBAGENT, 'Run a step in a subagent'));
  assert.ok(subagent.includes('../SKILL.md#run-a-step'), 'Run a step in a subagent links #run-a-step');
  assert.ok(subagent.includes('a subagent of this session') && subagent.includes('<models>'), subagent);

  const passOn = fold(sectionBody(MESSAGES, 'Pass a message on'));
  assert.ok(passOn.includes('../SKILL.md#run-a-step'), 'Pass a message on links #run-a-step');
  assert.ok(passOn.includes('`message <id>`') && passOn.includes('<assignment>'), passOn);
});

test('removed requirement: A skipped step\'s line carries its evidence and date', () => {
  const files = letsGoFiles();
  const skill = readText(repo, GO);
  // Surviving boundary: SKILL.md keeps ## The step lines.
  assert.ok(skill.headings.some((h) => h.level === 2 && h.text === 'The step lines'));
  // Removed behavior: no Skip line remains in any file of lets-go.
  for (const text of files) {
    const folded = fold(text.source);
    for (const removed of ['Skipped shape:', 'Skipped plan:', 'Skipped review plan:', 'Skipped build contracts:', 'Skipped test:', 'Skipped build:', 'Skipped review build:']) {
      assert.ok(!folded.includes(removed), `${text.path} still holds removed ${removed}`);
    }
  }
});

test('removed requirement: lets-go walks the step table', () => {
  const files = letsGoFiles();
  const skill = readText(repo, GO);
  // Replacement boundary: ## Give out the work reads lets go records <name> and steps.
  const giveOut = fold(sectionBody(GO, 'Give out the work'));
  assert.ok(giveOut.includes('lets go records <name>') && /`steps`|the steps key/.test(giveOut));
  // Removed behavior: no Walk the step table heading or anchor link remains.
  for (const text of files) {
    assert.ok(!text.headings.some((h) => h.text === 'Walk the step table'), `${text.path} still has heading Walk the step table`);
    assert.ok(!text.source.includes('#walk-the-step-table'), `${text.path} still links #walk-the-step-table`);
  }
});

test('removed requirement: A story run\'s child walks only the step table', () => {
  const storyRun = readText(repo, STORY_RUN);
  // Replacement boundary: story-run.md keeps Take up the story run and links Give out the work.
  assert.ok(storyRun.headings.some((h) => h.text === 'Take up the story run'));
  assert.ok(storyRun.source.includes('../SKILL.md#give-out-the-work'));
  // Removed behavior: no link to #the-step-table or #walk-the-step-table remains.
  assert.ok(!storyRun.source.includes('#the-step-table'), `${STORY_RUN} still links #the-step-table`);
  assert.ok(!storyRun.source.includes('#walk-the-step-table'), `${STORY_RUN} still links #walk-the-step-table`);
});

test('removed requirement: lets-go keeps its steps in one table', () => {
  const files = letsGoFiles();
  const skill = readText(repo, GO);
  // Replacement/surviving boundary: SKILL.md keeps ## Give out the work and ## The step lines.
  assert.ok(skill.headings.some((h) => h.level === 2 && h.text === 'Give out the work'));
  assert.ok(skill.headings.some((h) => h.level === 2 && h.text === 'The step lines'));
  // Removed behavior: no step table, no The step table / The change's name headings, no `| \`build\` |` row.
  for (const text of files) {
    assert.ok(!text.headings.some((h) => h.text === 'The step table' || h.text === "The change's name"), `${text.path} still has step-table heading`);
    for (const line of text.source.split('\n')) {
      assert.ok(!line.startsWith('| Step | Skill |'), `${text.path} still holds step table header`);
      assert.ok(!/^\|\s*`build`\s*\|/.test(line), `${text.path} still holds a build row in a step table: ${line}`);
    }
  }
});
