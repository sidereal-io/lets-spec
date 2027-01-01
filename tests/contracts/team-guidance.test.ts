// The texts that tell an operator how to write the team section of the lets
// config, and the skills that act on it. Each check reads a key, a command
// or a line that a spec quotes; how the texts read is for review.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parse } from 'yaml';
import { INTENTS } from '../../lets/src/delegate/intents.ts';
import { delegateRepo } from '../delegate/repo.ts';
import { repo } from '../support/lets.ts';
import { type Finding, readText, readTexts } from './texts.ts';

const GO = 'skills/lets-go/SKILL.md';
const CHOOSE = 'skills/lets-choose-model/SKILL.md';
const README = 'README.md';
const RESOLVERS = 'docs/resolvers.md';

/** The lines under heading `title` in `path`, up to the next heading of the same or higher level. */
function section(path: string, title: string): string {
  const text = readText(repo, path);
  const at = text.headings.findIndex((heading) => heading.text === title);
  assert.notEqual(at, -1, `${path} has a section called ${title}`);
  const next = text.headings.find((heading, index) => index > at && heading.level <= text.headings[at].level);
  return text.source.split('\n').slice(text.headings[at].line, next ? next.line - 1 : undefined).join('\n');
}

const fold = (text: string) => text.replace(/\s+/g, ' ');
/** The body of each fenced yaml block in `source`. */
const yamlBlocks = (source: string) => [...source.matchAll(/^```yaml\n([\s\S]*?)^```$/gm)].map((match) => match[1]);

/** Each `lets delegate step save-prompt` command in `source`, on one line, up to the end of its code. */
const saveCommands = (source: string) =>
  [...source.replace(/\\\n\s*/g, ' ').matchAll(/lets delegate step save-prompt[^`\n]*(?:\n[^`\n]+)*/g)].map((match) => fold(match[0]));

test('each lets config the README and the resolvers guide show is one lets go team reads, with no key under delegate but resolvers', async (t) => {
  const examples = [README, RESOLVERS].flatMap((path) => yamlBlocks(readText(repo, path).source).filter((block) => /^version: /m.test(block)).map((block) => ({ path, block })));
  for (const path of [README, RESOLVERS]) assert.ok(examples.some((example) => example.path === path), `${path} shows a lets config`);
  for (const { path, block } of examples) {
    const what = `${path}:\n${block}`;
    const result = await delegateRepo(t, { user: block }).run(['go', 'team']);
    assert.equal(result.code, 0, `${what}${result.output}`);
    assert.deepEqual(Object.keys(parse(block).delegate ?? {}).filter((key) => key !== 'resolvers'), [], what);
  }
});

test('Set up delegation shows team.default, and a build role with a selection and instructions, and no default that prefers a family', () => {
  const teams: { default?: { selection?: string }; roles?: Record<string, { selection?: string; instructions?: string }> }[] =
    yamlBlocks(section(README, 'Set up delegation')).map((block) => parse(block)?.team).filter((team) => team);
  assert.ok(teams.some((team) => team.default !== undefined), 'an example of team.default');
  assert.ok(teams.some(({ roles }) => roles?.build?.selection && roles.build.instructions), 'an example of team.roles.build with both texts');
  for (const team of teams) assert.doesNotMatch(team.default?.selection ?? '', /prefer/i);
});

test('Set up delegation shows a limit of 2, and names team.limit in its text', () => {
  const body = section(README, 'Set up delegation');
  assert.ok(yamlBlocks(body).some((block) => parse(block)?.team?.limit === 2), 'an example that sets team.limit: 2');
  assert.ok(body.includes('`team.limit`'), '`team.limit`');
});

test('Set up delegation names the keys, the files for text every session reads, and the command and the line that show the guidance', () => {
  const text = fold(section(README, 'Set up delegation'));
  for (const named of ['`team.default`', '`selection`', '`instructions`', '`Never use gemini.`', '`AGENTS.md`', '`CLAUDE.md`', '`lets go team`', '`Team guidance:`', '`role`', '`default`', '`none`']) {
    assert.ok(text.includes(named), named);
  }
  for (const [step, key] of [['review plan step', 'team.roles.plan'], ['review build step', 'team.roles.build']]) {
    assert.match(text, new RegExp(`${step}'s own session takes \`${key.replaceAll('.', '\\.')}\``), step);
  }
});

test('the resolvers guide names the reviewer\'s key and the step\'s, and links the README\'s table', () => {
  const text = section(RESOLVERS, "The step's guidance");
  for (const named of ['team.roles.review-plan', 'team.roles.plan', 'team.roles.review-build', 'team.roles.build', '](../README.md#set-up-delegation)']) assert.ok(text.includes(named), named);
});

// A key of the format before version 5. The README is left out: it may say
// what became of the old keys.
test('no skill, schema or guide sends an agent to a guidance key that lets no longer reads', () => {
  const old = new RegExp(`\\bdelegate\\.(?:<[a-z-]+>|${INTENTS.toSorted((a, b) => b.length - a.length).join('|')})(?:\\.guidance)?(?![\\w-])`, 'g');
  const findings: Finding[] = readTexts(repo).filter((text) => text.path !== README)
    .flatMap((text) => [...text.source.matchAll(old)].map((match) => ({ file: text.path, name: match[0] })));
  assert.deepEqual(findings, []);
});

test('lets-choose-model reads selection and its source, and names the key that holds the text', () => {
  const text = readText(repo, CHOOSE);
  const spans = text.spans.map((span) => span.text);
  for (const named of ['selection', 'selectionSource', 'team.roles.<for>.selection', 'team.default.selection']) assert.ok(spans.includes(named), `${CHOOSE} names \`${named}\``);
});

test('each review skill saves the prompt with lets delegate step save-prompt, for its own reviewer, before a subagent runs it', () => {
  for (const [skill, intent] of [['lets-review-plan', 'review-plan'], ['lets-review-build', 'review-build']]) {
    const commands = saveCommands(section(`skills/${skill}/SKILL.md`, 'Review in a subagent'));
    assert.ok(commands.some((command) => [`--for ${intent}`, '--name ', '--prompt-file '].every((option) => command.includes(option))), `${skill} saves its prompt: ${commands.join(' | ')}`);
  }
  const commands = saveCommands(readText(repo, 'skills/lets-review-pr/SKILL.md').source);
  assert.ok(commands.some((command) => ['--for ', '--name ', '--prompt-file '].every((option) => command.includes(option))), `lets-review-pr saves its prompt: ${commands.join(' | ')}`);
});

test('Read the settings runs lets go team after lets go questions, and acts on its line', () => {
  const text = section(GO, 'Read the settings');
  const questions = text.indexOf('lets go questions');
  const team = text.indexOf('lets go team');
  assert.ok(questions !== -1 && team > questions, 'lets go questions, then lets go team');
  assert.match(text.slice(team), /`line`/);
  assert.match(text.slice(team), /\bstderr\b/);
});

test('Enter the branch runs lets go team again for a branch that lets go enter did not create', () => {
  const text = section(GO, 'Enter the branch');
  const enter = text.indexOf('lets go enter');
  assert.ok(enter !== -1 && text.lastIndexOf('lets go team') > enter, 'lets go enter, then lets go team');
  const again = text.lastIndexOf('lets go team');
  assert.ok(text.slice(Math.max(0, again - 600), again + 600).includes('`created`'), 'the second call goes with `created`');
});

test('Run a step says that a session takes the guidance of the role <for>, and which roles the reviewers have', () => {
  const text = fold(section(GO, 'Run a step'));
  assert.ok(text.includes('`lets-choose-model`') && text.includes('lets delegate step run --for <for>') && text.includes('`none-listed`'));
  assert.match(text, /guidance of the role `<for>`/);
  for (const named of ['`--for plan`', '`--for build`', '`review-plan`', '`review-build`']) assert.ok(text.includes(named), named);
  assert.ok(!text.includes('the guidance first, then the order the options came in'), text);
});
