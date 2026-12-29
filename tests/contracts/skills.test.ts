// Each skill a text names is one lets-spec has, and one the flow ships
// where the flow's own files name it. An agent told to run a skill its
// flow lacks has nothing to run.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { STEP_SKILL } from '../../lets/src/go/walk.ts';
import { repo, tempDir } from '../support/lets.ts';
import { type Finding, readText, readTexts, skillFiles, skillFolders, type Text } from './texts.ts';

// The skills that lets-go's loop runs: lets go records names them in its
// steps key, so no text of lets-go has to.
const STEP_SKILLS = [...new Set(Object.values(STEP_SKILL))];

interface Flow {
  schemas: string[];
  skills: string[];
}

function readFlows(root: string): Record<string, Flow> {
  return JSON.parse(readFileSync(join(root, 'flows.json'), 'utf8')).flows;
}

// Each name the text calls a skill, as `<name>` skill, even across a line
// break. "the `ignored` skills mode" names no skill.
function namedSkills(text: Text): string[] {
  return [...new Set([...text.source.matchAll(/`([a-z0-9-]+)`\s+skill(?!s)/g)].map((match) => match[1]))];
}

// The files lets-spec gives a flow's agent besides its skills: each schema
// the flow ships, and the config the release makes from its first schema's.
function flowTexts(root: string, flow: Flow): Text[] {
  return [
    ...flow.schemas.map((schema) => `schemas/${schema}/schema.yaml`),
    `overlays/openspec/config.d/${flow.schemas[0]}.yaml`,
  ].map((path) => readText(root, path));
}

/**
 * The skill names under `root` that point at nothing: a skill a text names
 * that is no folder of `skills/` and no generated `openspec-*` skill; a
 * skill a flow's schemas or config name that `flows.json` does not ship
 * with that flow; and a skill whose `name:` is not its folder.
 */
function skillNameFindings(root: string): Finding[] {
  const known = new Set(skillFolders(root));
  const generated = (name: string) => name.startsWith('openspec-');
  const findings: Finding[] = readTexts(root).flatMap((text) =>
    namedSkills(text).filter((name) => !known.has(name) && !generated(name)).map((name) => ({ file: text.path, name })));
  for (const flow of Object.values(readFlows(root))) {
    for (const text of flowTexts(root, flow)) {
      for (const name of namedSkills(text)) {
        if (!flow.skills.includes(name) && !generated(name)) findings.push({ file: text.path, name });
      }
    }
  }
  for (const skill of known) {
    const text = readText(root, `skills/${skill}/SKILL.md`);
    const name = /^name: *(.*)$/m.exec(text.source)?.[1].trim() ?? '';
    if (name !== skill) findings.push({ file: text.path, name });
  }
  return findings;
}

// The skills the routing table in overlays/AGENTS.md sends a request to:
// each `<name>` skill in its Routing section. A user starts these, so no
// other text needs to name them.
function entryPoints(root: string): string[] {
  const text = readText(root, 'overlays/AGENTS.md');
  const at = text.headings.findIndex((heading) => heading.text === 'Routing');
  if (at === -1) return [];
  const next = text.headings.find((heading, index) => index > at && heading.level <= text.headings[at].level);
  const lines = text.source.split('\n').slice(text.headings[at].line, next ? next.line - 1 : undefined);
  return namedSkills({ ...text, source: lines.join('\n') });
}

/**
 * Each skill a flow ships that nothing in the flow reaches: no entry
 * point of the routing table, and named by none of the flow's schemas,
 * its config or the files of another skill it ships. A skill that names
 * itself is not reached by that. `stepSkills` are reached too, in a flow
 * that ships `lets-go`: its loop runs them. Each finding names
 * `flows.json` and the skill.
 */
function unreachedSkillFindings(root: string, stepSkills: string[] = []): Finding[] {
  const entries = new Set(entryPoints(root));
  return Object.values(readFlows(root)).flatMap((flow) => {
    const byFlow = new Set(flowTexts(root, flow).flatMap(namedSkills));
    const bySkill = new Map(flow.skills.map((skill) => [skill, new Set(
      skillFiles(root, `skills/${skill}`)
        .filter((path) => existsSync(join(root, path)))
        .flatMap((path) => namedSkills(readText(root, path))),
    )]));
    const reached = (skill: string) =>
      entries.has(skill) || byFlow.has(skill) || [...bySkill].some(([other, named]) => other !== skill && named.has(skill))
      || (skill !== 'lets-go' && flow.skills.includes('lets-go') && stepSkills.includes(skill));
    return flow.skills.filter((skill) => !reached(skill)).map((name) => ({ file: 'flows.json', name }));
  });
}

/**
 * Each skill `lets-go` and the routing table rely on that a flow leaves
 * out. The skills relied on are the entry points of the routing table and
 * each skill a file of `skills/lets-go/` names or `stepSkills` lists, if
 * it is a folder of `skills/`. Every flow ships each entry point: every flow's agent gets
 * the same routing table. A flow may leave out another such skill only
 * when a schema names it and the flow ships none of the schemas that do.
 * Each finding names `flows.json` and the skill, once for each flow that
 * leaves it out.
 */
function requiredSkillFindings(root: string, stepSkills: string[] = []): Finding[] {
  const known = new Set(skillFolders(root));
  const entries = new Set(entryPoints(root).filter((name) => known.has(name)));
  const byGo = new Set(skillFiles(root, 'skills/lets-go')
    .filter((path) => existsSync(join(root, path)))
    .flatMap((path) => namedSkills(readText(root, path)))
    .concat(stepSkills)
    .filter((name) => known.has(name)));
  const flows = Object.values(readFlows(root));
  const namedBy = new Map([...new Set(flows.flatMap((flow) => flow.schemas))].map((schema) =>
    [schema, new Set(namedSkills(readText(root, `schemas/${schema}/schema.yaml`)))]));
  const required = (flow: Flow, skill: string) => {
    if (entries.has(skill)) return true;
    const naming = [...namedBy].filter(([, named]) => named.has(skill)).map(([schema]) => schema);
    return naming.length === 0 || naming.some((schema) => flow.schemas.includes(schema));
  };
  return flows.flatMap((flow) => [...new Set([...entries, ...byGo])]
    .filter((skill) => !flow.skills.includes(skill) && required(flow, skill))
    .map((name) => ({ file: 'flows.json', name })));
}

function smallText(dir: string, path: string, lines: string[]) {
  mkdirSync(dirname(join(dir, path)), { recursive: true });
  writeFileSync(join(dir, path), `${lines.join('\n')}\n`);
}

// A small project with one flow, whose schema and config name only what
// it ships. Each test adds the one broken name it shows.
function smallProject(dir: string) {
  writeFileSync(join(dir, 'flows.json'), JSON.stringify({ flows: { demo: { schemas: ['lets-demo'], skills: ['lets-go', 'lets-build'] } } }));
  smallText(dir, 'skills/lets-go/SKILL.md', ['---', 'name: lets-go', '---', '# lets-go', '', 'Run the `lets-build`', 'skill, then the `openspec-archive-change` skill.']);
  smallText(dir, 'skills/lets-build/SKILL.md', ['---', 'name: lets-build', '---', '# lets-build']);
  smallText(dir, 'skills/lets-review-plan/SKILL.md', ['---', 'name: lets-review-plan', '---', '# lets-review-plan']);
  smallText(dir, 'schemas/lets-demo/schema.yaml', ['instruction: The `lets-build` skill runs this step.']);
  smallText(dir, 'overlays/openspec/config.d/lets-demo.yaml', ['schema: lets-demo', '# The `ignored` skills mode keeps copies out of git.']);
  smallText(dir, 'overlays/AGENTS.md', ['# Rules', '', '### Routing', '', '| Request | Start with |', '|---|---|', '| Anything | The `lets-go` skill |', '', '### Writing', '', 'The `lets-review-plan` skill is no entry point.']);
}

test('each skill the texts name exists, ships with each flow that names it, and is named for its folder', () => {
  assert.deepEqual(skillNameFindings(repo), []);
});

test('the skills check passes a small project whose names all resolve', (t) => {
  const dir = tempDir(t);
  smallProject(dir);
  assert.deepEqual(skillNameFindings(dir), []);
});

test('the skills check names a skill that is no folder of skills/', (t) => {
  const dir = tempDir(t);
  smallProject(dir);
  smallText(dir, 'docs/guide.md', ['# Guide', '', 'Then run the `lets-review-code` skill.']);
  assert.deepEqual(skillNameFindings(dir), [{ file: 'docs/guide.md', name: 'lets-review-code' }]);
});

test("the skills check names a skill a flow's schema names but the flow does not ship", (t) => {
  const dir = tempDir(t);
  smallProject(dir);
  smallText(dir, 'schemas/lets-demo/schema.yaml', ['instruction: The `lets-review-plan` skill reviews the plan.']);
  assert.deepEqual(skillNameFindings(dir), [{ file: 'schemas/lets-demo/schema.yaml', name: 'lets-review-plan' }]);
});

test('the skills check names a skill whose name is not its folder', (t) => {
  const dir = tempDir(t);
  smallProject(dir);
  smallText(dir, 'skills/lets-build/SKILL.md', ['---', 'name: lets-make', '---', '# lets-build']);
  assert.deepEqual(skillNameFindings(dir), [{ file: 'skills/lets-build/SKILL.md', name: 'lets-make' }]);
});

test('each skill a flow ships is an entry point, or named by the flow', () => {
  assert.deepEqual(unreachedSkillFindings(repo, STEP_SKILLS), []);
});

test('the reach check names a shipped skill that nothing in its flow names', (t) => {
  const dir = tempDir(t);
  smallProject(dir);
  assert.deepEqual(unreachedSkillFindings(dir), []);
  writeFileSync(join(dir, 'flows.json'), JSON.stringify({ flows: { demo: { schemas: ['lets-demo'], skills: ['lets-go', 'lets-build', 'lets-review-plan'] } } }));
  assert.deepEqual(unreachedSkillFindings(dir), [{ file: 'flows.json', name: 'lets-review-plan' }]);
});

test('the reach check names a shipped skill that only its own files name', (t) => {
  const dir = tempDir(t);
  smallProject(dir);
  writeFileSync(join(dir, 'flows.json'), JSON.stringify({ flows: { demo: { schemas: ['lets-demo'], skills: ['lets-go', 'lets-build', 'lets-review-plan'] } } }));
  smallText(dir, 'skills/lets-review-plan/SKILL.md', ['---', 'name: lets-review-plan', '---', '# lets-review-plan', '', 'The `lets-review-plan` skill reviews a plan.']);
  assert.deepEqual(unreachedSkillFindings(dir), [{ file: 'flows.json', name: 'lets-review-plan' }]);
});

test("the reach check counts a step skill of lets-go's loop as reached", (t) => {
  const dir = tempDir(t);
  smallProject(dir);
  writeFileSync(join(dir, 'flows.json'), JSON.stringify({ flows: { demo: { schemas: ['lets-demo'], skills: ['lets-go', 'lets-build', 'lets-review-plan'] } } }));
  assert.deepEqual(unreachedSkillFindings(dir, ['lets-review-plan']), []);
});

// Two flows: `demo` as smallProject has it, and `other`, whose own schema
// names `lets-review-plan` and which ships it.
function twoFlows(dir: string) {
  writeFileSync(join(dir, 'flows.json'), JSON.stringify({ flows: {
    demo: { schemas: ['lets-demo'], skills: ['lets-go', 'lets-build'] },
    other: { schemas: ['lets-demo', 'lets-other'], skills: ['lets-go', 'lets-build', 'lets-review-plan'] },
  } }));
  smallText(dir, 'schemas/lets-other/schema.yaml', ['instruction: The `lets-review-plan` skill reviews the plan.']);
  smallText(dir, 'overlays/openspec/config.d/lets-other.yaml', ['schema: lets-other']);
}

test('each flow ships the skills lets-go and the routing table rely on', () => {
  assert.deepEqual(requiredSkillFindings(repo, STEP_SKILLS), []);
});

test('the required-skills check passes a small project that ships what lets-go names', (t) => {
  const dir = tempDir(t);
  smallProject(dir);
  assert.deepEqual(requiredSkillFindings(dir), []);
});

// No schema names `lets-plan`, so only lets-go's own text makes a flow ship it.
test('the required-skills check names a skill lets-go names that a flow leaves out', (t) => {
  const dir = tempDir(t);
  smallProject(dir);
  smallText(dir, 'skills/lets-plan/SKILL.md', ['---', 'name: lets-plan', '---', '# lets-plan']);
  smallText(dir, 'skills/lets-go/references/steps.md', ['# Steps', '', 'The `lets-plan` skill plans the change.']);
  assert.deepEqual(requiredSkillFindings(dir), [{ file: 'flows.json', name: 'lets-plan' }]);
});

test('the required-skills check names a step skill of the loop that a flow leaves out', (t) => {
  const dir = tempDir(t);
  smallProject(dir);
  assert.deepEqual(requiredSkillFindings(dir, ['lets-review-plan']), [{ file: 'flows.json', name: 'lets-review-plan' }]);
});

test("the required-skills check names an entry point a flow leaves out, though another flow's schema names it", (t) => {
  const dir = tempDir(t);
  smallProject(dir);
  twoFlows(dir);
  smallText(dir, 'overlays/AGENTS.md', ['# Rules', '', '### Routing', '', '| Request | Start with |', '|---|---|', '| Anything | The `lets-go` skill |', '| A plan to review | The `lets-review-plan` skill |']);
  assert.deepEqual(requiredSkillFindings(dir), [{ file: 'flows.json', name: 'lets-review-plan' }]);
});

test("the required-skills check lets a flow leave out a skill that only another flow's schema names", (t) => {
  const dir = tempDir(t);
  smallProject(dir);
  twoFlows(dir);
  smallText(dir, 'skills/lets-go/references/steps.md', ['# Steps', '', 'Then the `lets-review-plan` skill reviews the plan.']);
  assert.deepEqual(requiredSkillFindings(dir), []);
});

// The skills that start a reviewer through lets delegate.
const REVIEW_SKILLS = ['lets-review-plan', 'lets-review-build', 'lets-review-pr'];

/**
 * Each review skill under `root` that still names `lets delegate review`,
 * a command lets no longer has, or that never names
 * `lets delegate step run --for`, the command that starts its reviewer.
 * Each finding names the skill's `SKILL.md` and the command.
 */
function reviewerCommandFindings(root: string): Finding[] {
  return REVIEW_SKILLS.flatMap((skill) => {
    const text = readText(root, `skills/${skill}/SKILL.md`);
    return [
      ...(text.source.includes('lets delegate review') ? ['lets delegate review'] : []),
      ...(text.source.includes('lets delegate step run --for') ? [] : ['lets delegate step run --for']),
    ].map((name) => ({ file: text.path, name }));
  });
}

// The three review skills, each starting its reviewer with line.
function reviewSkills(dir: string, line: string) {
  for (const skill of REVIEW_SKILLS) smallText(dir, `skills/${skill}/SKILL.md`, ['---', `name: ${skill}`, '---', '', '```bash', line, '```']);
}

test('each review skill starts its reviewer with lets delegate step run, and never names lets delegate review', () => {
  assert.deepEqual(reviewerCommandFindings(repo), []);
});

test('the reviewer command check passes review skills that run lets delegate step run', (t) => {
  const dir = tempDir(t);
  reviewSkills(dir, 'lets delegate step run --for review-build --name x');
  assert.deepEqual(reviewerCommandFindings(dir), []);
});

test('the reviewer command check names a review skill that still runs lets delegate review', (t) => {
  const dir = tempDir(t);
  reviewSkills(dir, 'lets delegate step run --for review-build --name x');
  smallText(dir, 'skills/lets-review-pr/SKILL.md', ['---', 'name: lets-review-pr', '---', '', 'Run `lets delegate review run --for review-build`.']);
  assert.deepEqual(reviewerCommandFindings(dir), [
    { file: 'skills/lets-review-pr/SKILL.md', name: 'lets delegate review' },
    { file: 'skills/lets-review-pr/SKILL.md', name: 'lets delegate step run --for' },
  ]);
});

const GO = 'skills/lets-go/SKILL.md';
const BUILD = 'skills/lets-build/SKILL.md';

const fold = (source: string) => source.replace(/\s+/g, ' ');

/**
 * Each accepted-answer marker in lets-go's *Relay the questions* section:
 * a code span there whose trimmed text starts `(lets-go` and ends `)`,
 * with each run of whitespace folded to one space. Fenced code does not
 * count, so the answers-file example is no marker.
 */
function relayMarkers(root: string): string[] {
  const text = readText(root, GO);
  const at = text.headings.findIndex((heading) => heading.text === 'Relay the questions');
  if (at === -1) return [];
  const next = text.headings.find((heading, index) => index > at && heading.level <= text.headings[at].level);
  return text.spans
    .filter((span) => span.line > text.headings[at].line && (next === undefined || span.line < next.line))
    .map((span) => fold(span.text).trim())
    .filter((span) => span.startsWith('(lets-go') && span.endsWith(')'));
}

/**
 * lets-build must hold the marker lets-go appends to an answer it accepted
 * for the user, or a resumed build cannot tell that answer from the
 * user's. Line breaks count as spaces on both sides. A finding names
 * lets-build and the marker when lets-build lacks it, or lets-go when its
 * *Relay the questions* section holds no marker or more than one, so a
 * reworded marker cannot pass by matching nothing.
 */
function markerFindings(root: string): Finding[] {
  const markers = relayMarkers(root);
  if (markers.length === 0) return [{ file: GO, name: 'no marker in Relay the questions' }];
  if (markers.length > 1) return [{ file: GO, name: 'more than one marker in Relay the questions' }];
  return fold(readText(root, BUILD).source).includes(markers[0]) ? [] : [{ file: BUILD, name: markers[0] }];
}

// The repository's marker, so no test types a marker of its own.
const marker = () => relayMarkers(repo)[0];

// A lets-go whose Relay the questions section holds goMarker, broken
// across two lines as the real one is, and a lets-build holding
// buildMarker on one line.
function markerProject(dir: string, goMarker: string, buildMarker: string) {
  const words = goMarker.split(' ');
  const half = Math.ceil(words.length / 2);
  smallText(dir, GO, ['---', 'name: lets-go', '---', '# lets-go', '', '## Relay the questions', '', 'Write the answer followed by',
    `\` ${words.slice(0, half).join(' ')}`, `  ${words.slice(half).join(' ')}\`.`, '', '## Run a step']);
  smallText(dir, BUILD, ['---', 'name: lets-build', '---', '# lets-build', '', `An answer that ends with \`${buildMarker}\` fails the step.`]);
}

test("the marker check finds lets-go's accepted-answer marker in lets-build", () => {
  assert.deepEqual(markerFindings(repo), []);
});

test('the marker check passes a project whose lets-build holds the marker', (t) => {
  const dir = tempDir(t);
  markerProject(dir, marker(), marker());
  assert.deepEqual(markerFindings(dir), []);
});

test('the marker check names the changed marker and lets-build when lets-go changes the marker', (t) => {
  const dir = tempDir(t);
  const changed = '(lets-go took the recommendation; the user did not decide)';
  markerProject(dir, changed, marker());
  assert.deepEqual(markerFindings(dir), [{ file: BUILD, name: changed }]);
});

test('the marker check names the marker and lets-build when lets-build drops it', (t) => {
  const dir = tempDir(t);
  markerProject(dir, marker(), 'the user decided');
  assert.deepEqual(markerFindings(dir), [{ file: BUILD, name: marker() }]);
});

test('the marker check names lets-go when Relay the questions holds no marker', (t) => {
  const dir = tempDir(t);
  markerProject(dir, marker(), marker());
  smallText(dir, GO, ['---', 'name: lets-go', '---', '# lets-go', '', '## Relay the questions', '', 'Write the answer as given.', '',
    '## Run a step', '', `Elsewhere: \`${marker()}\`.`]);
  assert.deepEqual(markerFindings(dir), [{ file: GO, name: 'no marker in Relay the questions' }]);
});

const TEST = 'skills/lets-test/SKILL.md';
const OUTCOME_SECTION = 'Act on the round\'s outcome';

/** The strings a dispute round's three skills share, as lets-go writes them. */
interface DisputeStrings {
  marker: string[];
  gap: string[];
  outcomes: string[];
}

/**
 * The dispute strings in lets-go's *Act on the round's outcome* section,
 * read from its code spans with whitespace folded:
 * - each outcome line start, from a span such as `word words: <placeholder>`
 *   or `word words: word <placeholder>` that starts in lower case;
 * - the marker, the last `( … )` of each span that ends with `)`;
 * - the gap line, from a span that starts `The `, ends with
 *   `: <placeholder>`, and holds no `(`.
 */
function disputeStrings(root: string): DisputeStrings {
  const text = readText(root, GO);
  const at = text.headings.findIndex((heading) => heading.text === OUTCOME_SECTION);
  if (at === -1) return { marker: [], gap: [], outcomes: [] };
  const next = text.headings.find((heading, index) => index > at && heading.level <= text.headings[at].level);
  const spans = text.spans
    .filter((span) => span.line > text.headings[at].line && (next === undefined || span.line < next.line))
    .map((span) => fold(span.text).trim());
  const distinct = (found: (string | undefined)[]) => [...new Set(found.filter((item): item is string => item !== undefined))];
  return {
    outcomes: distinct(spans.map((span) => /^([a-z][a-z ]*: (?:[a-z]+ )?)<[a-z]+>$/.exec(span)?.[1])),
    marker: distinct(spans.map((span) => /(\([^()]*\))$/.exec(span)?.[1])),
    gap: distinct(spans.map((span) => /^(The [^(<>]*:) <[a-z]+>$/.exec(span)?.[1])),
  };
}

/**
 * lets-build must hold the dispute-round marker and the gap line, and
 * lets-test the three outcome line starts, each as lets-go writes it, with
 * line breaks counted as spaces. A finding names the skill that lacks a
 * string and the string, or lets-go when its section does not give one
 * marker, one gap line and three outcome line starts, so a reworded
 * string cannot pass by matching nothing.
 */
function disputeFindings(root: string): Finding[] {
  const { marker, gap, outcomes } = disputeStrings(root);
  const counts: [string, string[], number][] = [['marker', marker, 1], ['gap line', gap, 1], ['outcome line start', outcomes, 3]];
  const wrong = counts.filter(([, found, wanted]) => found.length !== wanted);
  if (wrong.length > 0) return wrong.map(([kind, found, wanted]) => ({ file: GO, name: `${found.length} ${kind}s in ${OUTCOME_SECTION}, not ${wanted}` }));
  const missing = (path: string, strings: string[]) => {
    const source = fold(readText(root, path).source);
    return strings.filter((string) => !source.includes(string)).map((name) => ({ file: path, name }));
  };
  return [...missing(BUILD, [...marker, ...gap]), ...missing(TEST, outcomes)];
}

// The repository's strings, so no test types one of its own.
const shared = () => disputeStrings(repo);

// A lets-go whose Act on the round's outcome section holds the strings,
// the marker broken across two lines, a lets-build holding buildStrings
// and a lets-test holding testStrings.
function disputeProject(dir: string, go: DisputeStrings, buildStrings: string[], testStrings: string[]) {
  const [first, second, third] = go.outcomes;
  const words = go.marker[0].split(' ');
  const half = Math.ceil(words.length / 2);
  smallText(dir, GO, ['---', 'name: lets-go', '---', '# lets-go', '', '## Run a dispute round', '', '### Act on the round\'s outcome', '',
    `- **\`${first}<sha>\`:** append \`Changed in <sha>. ${words.slice(0, half).join(' ')}`, `  ${words.slice(half).join(' ')}\`.`,
    `- **\`${second}<reason>\`:** keep it.`,
    `- **\`${third}<note>\`:** ask \`${go.gap[0]} <note>\`.`, '', '### After the rounds']);
  smallText(dir, BUILD, ['---', 'name: lets-build', '---', '# lets-build', '', ...buildStrings.map((string) => `Read \`${string}\`.`)]);
  smallText(dir, TEST, ['---', 'name: lets-test', '---', '# lets-test', '', ...testStrings.map((string) => `- \`${string}<x>\``)]);
}

test('the dispute strings check finds lets-go\'s marker and gap line in lets-build, and its outcome lines in lets-test', () => {
  const strings = shared();
  assert.equal(strings.outcomes.length, 3, JSON.stringify(strings));
  assert.deepEqual(disputeFindings(repo), []);
});

test('the dispute strings check passes a project whose skills hold the strings', (t) => {
  const dir = tempDir(t);
  const strings = shared();
  disputeProject(dir, strings, [...strings.marker, ...strings.gap], strings.outcomes);
  assert.deepEqual(disputeFindings(dir), []);
});

test('the dispute strings check names the changed marker and lets-build when lets-go changes the marker', (t) => {
  const dir = tempDir(t);
  const strings = shared();
  const changed = '(the test writer decided this; the user did not decide)';
  disputeProject(dir, { ...strings, marker: [changed] }, [...strings.marker, ...strings.gap], strings.outcomes);
  assert.deepEqual(disputeFindings(dir), [{ file: BUILD, name: changed }]);
});

test('the dispute strings check names the gap line and lets-build when lets-build drops it', (t) => {
  const dir = tempDir(t);
  const strings = shared();
  disputeProject(dir, strings, strings.marker, strings.outcomes);
  assert.deepEqual(disputeFindings(dir), [{ file: BUILD, name: strings.gap[0] }]);
});

test('the dispute strings check names the kept outcome and lets-test when lets-test drops it', (t) => {
  const dir = tempDir(t);
  const strings = shared();
  const kept = strings.outcomes[1];
  disputeProject(dir, strings, [...strings.marker, ...strings.gap], strings.outcomes.filter((outcome) => outcome !== kept));
  assert.deepEqual(disputeFindings(dir), [{ file: TEST, name: kept }]);
});

test('the dispute strings check names lets-go when its section gives no marker', (t) => {
  const dir = tempDir(t);
  const strings = shared();
  disputeProject(dir, strings, [...strings.marker, ...strings.gap], strings.outcomes);
  smallText(dir, GO, ['---', 'name: lets-go', '---', '# lets-go', '', '### Act on the round\'s outcome', '', 'Nothing here.']);
  assert.deepEqual(disputeFindings(dir).map((finding) => finding.file), [GO, GO, GO]);
});

test("lets-go's *Run a step* leaves the test step's family order to lets delegate step instructions", () => {
  const section = fold(sectionBody(GO, 'Run a step'));
  assert.match(section, /(`options`|`lets delegate step instructions`) lists (the )?models outside the builder's family first/);
  assert.doesNotMatch(section, /no rule here ties them to the build model's family/);
});

const CHOOSE = 'skills/lets-choose-model/SKILL.md';

// The texts that start a session through lets delegate, and so must take
// their models from lets-choose-model rather than rank them again.
const CHOOSE_CALLERS = [
  'skills/lets-go/SKILL.md',
  'skills/lets-go/references/epic-run.md',
  'skills/lets-review-plan/SKILL.md',
  'skills/lets-review-build/SKILL.md',
  'skills/lets-review-pr/SKILL.md',
];

// Phrases of the ranking rules the callers held before lets-choose-model.
// A caller that keeps one ranks by its own copy, which drifts.
const OLD_RANKING = ['then the order the options came in', 'then outside the known-family set'];

/**
 * The places where lets-choose-model's boundary breaks: each code span of
 * the skill that names another `lets-*` skill, which would tie it to one
 * caller; each caller that does not name the `lets-choose-model` skill;
 * and each old ranking phrase a caller still holds, with whitespace runs
 * folded to one space. Each finding names the file and the skill or the
 * phrase.
 */
function chooseModelFindings(root: string): Finding[] {
  const skill = readText(root, CHOOSE);
  const callerNames = skill.spans
    .map((span) => span.text)
    .filter((name) => /^lets-[a-z0-9-]+$/.test(name) && name !== 'lets-choose-model');
  const findings: Finding[] = [...new Set(callerNames)].map((name) => ({ file: CHOOSE, name }));
  for (const path of CHOOSE_CALLERS) {
    const text = readText(root, path);
    if (!namedSkills(text).includes('lets-choose-model')) findings.push({ file: path, name: 'lets-choose-model' });
    const folded = text.source.replace(/\s+/g, ' ');
    for (const phrase of OLD_RANKING) if (folded.includes(phrase)) findings.push({ file: path, name: phrase });
  }
  return findings;
}

// A small project whose skill names no caller, and whose callers each
// take their models from the skill.
function chooseProject(dir: string) {
  smallText(dir, CHOOSE, ['---', 'name: lets-choose-model', '---', '', 'Run `lets delegate step instructions --for <for>` and return `ranked`.']);
  for (const path of CHOOSE_CALLERS) {
    smallText(dir, path, ['# Caller', '', 'Get the models from the `lets-choose-model`', 'skill, for `--for plan`.']);
  }
}

test('the choose-model check passes the repository', () => {
  assert.deepEqual(chooseModelFindings(repo), []);
});

test('the choose-model check passes a small project whose callers name the skill', (t) => {
  const dir = tempDir(t);
  chooseProject(dir);
  assert.deepEqual(chooseModelFindings(dir), []);
});

test('the choose-model check names the skill file and lets-review-build when the skill names it', (t) => {
  const dir = tempDir(t);
  chooseProject(dir);
  smallText(dir, CHOOSE, ['---', 'name: lets-choose-model', '---', '', 'When `lets-review-build` calls, rank by four tiers.']);
  assert.deepEqual(chooseModelFindings(dir), [{ file: CHOOSE, name: 'lets-review-build' }]);
});

test('the choose-model check names a caller that does not name the skill', (t) => {
  const dir = tempDir(t);
  chooseProject(dir);
  smallText(dir, 'skills/lets-review-pr/SKILL.md', ['# Caller', '', 'Run `lets delegate step instructions --for review-build`.']);
  assert.deepEqual(chooseModelFindings(dir), [{ file: 'skills/lets-review-pr/SKILL.md', name: 'lets-choose-model' }]);
});

test('the choose-model check names a caller that keeps then the order the options came in, across a line break', (t) => {
  const dir = tempDir(t);
  chooseProject(dir);
  smallText(dir, 'skills/lets-go/references/epic-run.md', [
    '# Caller', '', 'Get the models from the `lets-choose-model` skill.', '',
    'Rank them: the guidance first, then the order the', 'options came in.',
  ]);
  assert.deepEqual(chooseModelFindings(dir), [
    { file: 'skills/lets-go/references/epic-run.md', name: 'then the order the options came in' },
  ]);
});

const STORY_RUN = 'skills/lets-go/references/story-run.md';

/** The lines under heading `title` in `path`, up to the next heading of the same or higher level. */
function sectionBody(path: string, title: string): string {
  const text = readText(repo, path);
  const at = text.headings.findIndex((heading) => heading.text === title);
  assert.notEqual(at, -1, `${path} has a section called ${title}`);
  const next = text.headings.find((heading, index) => index > at && heading.level <= text.headings[at].level);
  const lines = text.source.split('\n').slice(text.headings[at].line, next ? next.line - 1 : undefined);
  return lines.join('\n');
}

test('lets-go holds the fixed parts of the needs-input record-check failure reasons', () => {
  const flat = fold(readText(repo, GO).source);
  for (const reason of [
    'the step reported needs-input, but lets go records <name> finds records that disagree',
    'the step reported needs-input, but lets go records <name> says it is done',
  ]) {
    assert.ok(flat.includes(reason), `${GO} does not hold: ${reason}`);
  }
});

test("lets-go's *Give out the work* names the needs-input report where it runs lets go records again", () => {
  const body = sectionBody(GO, 'Give out the work');
  const blocks = body.split(/\n\s*\n|\n(?=- )/).map(fold);
  const rerunBlocks = blocks.filter((block) => /runs?\s+`?lets go records <name>`?\s+again/i.test(block));
  assert.ok(rerunBlocks.length > 0, `expected a block in *Give out the work* saying it runs lets go records <name> again:\n${body}`);
  assert.ok(
    rerunBlocks.some((block) => block.includes('needs-input')),
    `expected *Give out the work* to name needs-input where it runs lets go records <name> again:\n${rerunBlocks.join('\n\n')}`,
  );
});

test("story-run.md's *End the story run* failed-step bullet names a needs-input report that the records do not bear out beside done", () => {
  const body = sectionBody(STORY_RUN, 'End the story run');
  const start = body.indexOf('- **A failed step:**');
  assert.notEqual(start, -1, `${STORY_RUN} has a failed-step bullet under End the story run`);
  const next = body.indexOf('\n- **', start + 1);
  const bullet = fold(body.slice(start, next === -1 ? undefined : next));
  assert.ok(bullet.includes('done'), bullet);
  assert.ok(bullet.includes('needs-input'), bullet);
  assert.match(bullet, /\bneeds-input\b[^.]*\bnot bear out\b|\bnot bear out\b[^.]*\bneeds-input\b/, bullet);
});
