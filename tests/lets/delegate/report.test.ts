import assert from 'node:assert/strict';
import { test } from 'node:test';
import { printedReport, readAnswers, readReport, withAnswers, withInstructions } from '../../../lets/src/delegate/report.ts';
import { UsageError } from '../../../lets/src/resolvers/kit/errors.ts';

// A final message that ends with a step-report block holding yaml.
const ending = (yaml: string, fence = '```') => `${fence}step-report\n${yaml}${fence}\n`;

test('a done report holds its evidence', () => {
  const text = ending('outcome: done\nevidence:\n  - commit 3f2a1c0\n  - "pull request #164"\n');
  assert.deepEqual(readReport(text), { outcome: 'done', evidence: ['commit 3f2a1c0', 'pull request #164'] });
});

test('a needs-input report keeps each question\'s recommendation', () => {
  const text = ending('outcome: needs-input\nquestions:\n  - question: Which schema?\n    recommendation: lets-minimal\n');
  assert.deepEqual(readReport(text), { outcome: 'needs-input', questions: [{ question: 'Which schema?', recommendation: 'lets-minimal' }] });
});

test('a question without a recommendation has none', () => {
  const text = ending('outcome: needs-input\nquestions:\n  - question: Which schema?\n');
  assert.deepEqual(readReport(text), { outcome: 'needs-input', questions: [{ question: 'Which schema?' }] });
});

test('a question marked ask: true keeps the mark', () => {
  const text = ending('outcome: needs-input\nquestions:\n  - question: Which schema?\n    recommendation: lets-minimal\n    ask: true\n');
  assert.deepEqual(readReport(text), { outcome: 'needs-input', questions: [{ question: 'Which schema?', recommendation: 'lets-minimal', ask: true }] });
});

test('a question marked ask: false has no mark', () => {
  const text = ending('outcome: needs-input\nquestions:\n  - question: Which schema?\n    ask: false\n');
  assert.deepEqual(readReport(text), { outcome: 'needs-input', questions: [{ question: 'Which schema?' }] });
});

// A dispute is a message now. A question that still holds the old key is read without it, whatever the key holds.
const OLD_DISPUTES: [string, string][] = [
  ['with its test and file', 'dispute:\n      test: records print the plan key\n      file: tests/go/records.test.ts'],
  ['with a key more', 'dispute:\n      test: records print the plan key\n      file: tests/go/records.test.ts\n      line: 12'],
  ['that is not a mapping', 'dispute: true'],
  ['with no file', 'dispute:\n      test: records print the plan key'],
  ['with no test', 'dispute:\n      file: tests/go/records.test.ts'],
  ['with a blank file', 'dispute:\n      test: records print the plan key\n      file: "  "'],
  ['with a test that is not text', 'dispute:\n      test: 42\n      file: tests/go/records.test.ts'],
];

for (const [name, yaml] of OLD_DISPUTES) {
  test(`a disputed test: a question with an old dispute ${name} is read with no dispute`, () => {
    assert.deepEqual(readReport(ending(`outcome: needs-input\nquestions:\n  - question: Is the test right?\n    ${yaml}\n`)),
      { outcome: 'needs-input', questions: [{ question: 'Is the test right?' }] });
  });
}

test('a disputed test: a null dispute is none', () => {
  const text = ending('outcome: needs-input\nquestions:\n  - question: Which schema?\n    dispute: null\n');
  assert.deepEqual(readReport(text), { outcome: 'needs-input', questions: [{ question: 'Which schema?' }] });
});

// A list of one message, as the YAML of a report.
const messages = (...lines: string[]) => `messages:\n  - ${lines.join('\n    ')}\n`;
const TO_TEST = ['to: test', 'text: The test reads another line.', 'evidence: The scenario A plan commit expects plan.'];

test('a needs-input report can hold only a message', () => {
  for (const none of ['', 'questions: null\n']) {
    assert.deepEqual(readReport(ending(`outcome: needs-input\n${none}${messages(...TO_TEST)}`)),
      { outcome: 'needs-input', messages: [{ to: 'test', text: 'The test reads another line.', evidence: 'The scenario A plan commit expects plan.' }] });
  }
});

test('a needs-input report keeps its questions and its messages, each in order', () => {
  const text = ending(`outcome: needs-input\nquestions:\n  - question: Which schema?\n${messages(...TO_TEST, 'answers: 3f2a9c1d')}  - to: plan\n    text: b\n    evidence: c\n    answers: null\n`);
  assert.deepEqual(readReport(text), {
    outcome: 'needs-input',
    questions: [{ question: 'Which schema?' }],
    messages: [
      { to: 'test', text: 'The test reads another line.', evidence: 'The scenario A plan commit expects plan.', answers: '3f2a9c1d' },
      { to: 'plan', text: 'b', evidence: 'c' },
    ],
  });
});

test('a done report can hold a message to each role but shape and story', () => {
  for (const to of ['plan', 'review-plan', 'build', 'test', 'review-build']) {
    assert.deepEqual(readReport(ending(`outcome: done\nevidence:\n  - commit 3f2a1c0\n${messages(`to: ${to}`, 'text: a', 'evidence: b')}`)),
      { outcome: 'done', evidence: ['commit 3f2a1c0'], messages: [{ to, text: 'a', evidence: 'b' }] });
  }
});

test('messages of null are none, and a failed report loses its messages', () => {
  const question = 'questions:\n  - question: Which schema?\n';
  assert.deepEqual(readReport(ending(`outcome: needs-input\n${question}messages: null\n`)), { outcome: 'needs-input', questions: [{ question: 'Which schema?' }] });
  assert.ok('messages' in readReport(ending(`outcome: done\nevidence: [a]\n${messages(...TO_TEST)}`)));
  assert.deepEqual(readReport(ending(`outcome: failed\nreason: no\n${messages(...TO_TEST)}`)), { outcome: 'failed', reason: 'no' });
});

// Messages that no report can hold, and what the reason names.
const BAD_MESSAGES: [string, string, RegExp[]][] = [
  ['to a role that lets does not know', messages('to: tester', 'text: a', 'evidence: b'), [/messages\[0\]\.to/, /tester/]],
  ['to the shape step', messages('to: shape', 'text: a', 'evidence: b'), [/messages\[0\]\.to/, /shape/]],
  ['to a story run', messages('to: story', 'text: a', 'evidence: b'), [/messages\[0\]\.to/, /story/]],
  ['to nobody', messages('text: a', 'evidence: b'), [/messages\[0\]\.to/]],
  ['with no text', messages('to: test', 'evidence: b'), [/messages\[0\]\.text/]],
  ['with a blank text', messages('to: test', 'text: " "', 'evidence: b'), [/messages\[0\]\.text/]],
  ['with no evidence', messages('to: test', 'text: a'), [/messages\[0\]\.evidence/]],
  ['with a blank evidence', messages('to: test', 'text: a', 'evidence: "  "'), [/messages\[0\]\.evidence/]],
  ['with an answers that is not text', messages('to: test', 'text: a', 'evidence: b', 'answers: [x]'), [/messages\[0\]\.answers/]],
  ['that is wrong after one that is right', `${messages(...TO_TEST)}  - to: tester\n    text: a\n    evidence: b\n`, [/messages\[1\]\.to/]],
  ['that is not a mapping', 'messages:\n  - a\n', [/messages\[0\]/]],
  ['in an empty list', 'messages: []\n', [/messages/]],
  ['that is no list', 'messages: a\n', [/messages/]],
];

for (const [name, yaml, named] of BAD_MESSAGES) {
  test(`a message ${name} makes a failed report that names it, holding the final message`, () => {
    for (const head of ['outcome: needs-input\nquestions:\n  - question: Which?\n', 'outcome: done\nevidence: [a]\n']) {
      const text = ending(`${head}${yaml}`);
      const report = readReport(text);
      assert.equal(report.outcome, 'failed', text);
      assert.ok('message' in report && report.message === text, 'message is the final message');
      for (const pattern of named) assert.match((report as { reason: string }).reason, pattern);
    }
  });
}

test('a needs-input report keeps its questions in order', () => {
  const text = ending('outcome: needs-input\nquestions:\n  - question: First?\n  - question: Second?\n    recommendation: yes\n');
  assert.deepEqual(readReport(text), { outcome: 'needs-input', questions: [{ question: 'First?' }, { question: 'Second?', recommendation: 'yes' }] });
});

test('a failed report holds its reason', () => {
  assert.deepEqual(readReport(ending('outcome: failed\nreason: tests fail on main\n')), { outcome: 'failed', reason: 'tests fail on main' });
});

test('a shorter fence inside the block does not close it', () => {
  const text = ending('outcome: failed\nreason: |\n  ```\n  quoted line\n  ```\n', '````');
  assert.deepEqual(readReport(text), { outcome: 'failed', reason: '```\nquoted line\n```\n' });
});

test('prose before the block is not part of the report', () => {
  const text = `First paragraph.\n\nSecond paragraph.\n\n${ending('outcome: failed\nreason: no\n')}`;
  assert.deepEqual(readReport(text), { outcome: 'failed', reason: 'no' });
});

test('text after the block is ignored', () => {
  const text = `${ending('outcome: failed\nreason: no\n')}\nThat is all.\n`;
  assert.deepEqual(readReport(text), { outcome: 'failed', reason: 'no' });
});

test('the last step-report block is the report', () => {
  const text = `${ending('outcome: failed\nreason: first\n')}\n${ending('outcome: failed\nreason: last\n')}`;
  assert.deepEqual(readReport(text), { outcome: 'failed', reason: 'last' });
});

test('a step-report fence inside another fenced block opens no report', () => {
  const quoted = '````markdown\n```step-report\noutcome: failed\nreason: quoted\n```\n````\n';
  assert.deepEqual(readReport(`${ending('outcome: failed\nreason: real\n')}\n${quoted}`), { outcome: 'failed', reason: 'real' });
});

// Final messages with no valid report, and a word the reason must name.
const UNREADABLE: [string, string, string][] = [
  ['no block', 'All done, I think.\n', 'step-report'],
  ['an unclosed block', '```step-report\noutcome: done\nevidence: [x]\n', 'step-report'],
  ['a block that is not YAML', ending('outcome: [done\n'), 'YAML'],
  ['a block that is not a mapping', ending('- done\n'), 'mapping'],
  ['an unknown outcome', ending('outcome: partial\n'), 'partial'],
  ['done without evidence', ending('outcome: done\n'), 'evidence'],
  ['done with empty evidence', ending('outcome: done\nevidence: []\n'), 'evidence'],
  ['done with evidence that is not text', ending('outcome: done\nevidence:\n  - 42\n'), 'evidence'],
  ['needs-input with no questions', ending('outcome: needs-input\nquestions: []\n'), 'questions'],
  ['a question with no question', ending('outcome: needs-input\nquestions:\n  - recommendation: x\n'), 'question'],
  ['a question that is not a mapping', ending('outcome: needs-input\nquestions:\n  - Which?\n'), 'question'],
  ['a recommendation that is not text', ending('outcome: needs-input\nquestions:\n  - question: Which?\n    recommendation: [a]\n'), 'recommendation'],
  ['an ask that is not a boolean', ending('outcome: needs-input\nquestions:\n  - question: Which?\n    ask: "yes"\n'), 'questions\\[0\\]\\.ask'],
  ['failed without a reason', ending('outcome: failed\n'), 'reason'],
];

for (const [name, text, named] of UNREADABLE) {
  test(`${name} is a failed report that names ${named}, holding the message`, () => {
    const report = readReport(text);
    assert.equal(report.outcome, 'failed');
    assert.ok('message' in report && report.message === text, 'message is the final message');
    assert.match((report as { reason: string }).reason, new RegExp(named));
  });
}

test('needs-input without questions and without messages is a failed report that names both', () => {
  for (const none of ['', 'questions: null\n', 'messages: null\n']) {
    const report = readReport(ending(`outcome: needs-input\n${none}`));
    assert.equal(report.outcome, 'failed');
    for (const key of ['questions', 'messages']) assert.ok((report as { reason: string }).reason.includes(key), `${key} in ${JSON.stringify(report)}`);
  }
});

test('readAnswers reads each question and its answer, in order', () => {
  const text = '- question: Which schema?\n  answer: lets-minimal\n- question: Split it?\n  answer: no\n';
  assert.deepEqual(readAnswers(text, 'a.yaml'), [{ question: 'Which schema?', answer: 'lets-minimal' }, { question: 'Split it?', answer: 'no' }]);
});

// Answers files that are not a non-empty list of pairs with text in both.
const BAD_ANSWERS: [string, string][] = [
  ['not YAML', '- question: [x\n'],
  ['a mapping', 'question: Which?\nanswer: x\n'],
  ['an empty list', '[]\n'],
  ['an empty file', ''],
  ['an entry that is not a mapping', '- Which?\n'],
  ['a pair with no answer', '- question: Which?\n'],
  ['a pair with no question', '- answer: x\n'],
  ['a blank answer', '- question: Which?\n  answer: "  "\n'],
  ['a blank question', '- question: ""\n  answer: x\n'],
  ['an answer that is not text', '- question: Which?\n  answer: [a]\n'],
];

for (const [name, text] of BAD_ANSWERS) {
  test(`an answers file holding ${name} is a usage error naming --answers-file`, () => {
    assert.throws(() => readAnswers(text, 'a.yaml'), (error) => error instanceof UsageError && /--answers-file a\.yaml/.test(error.message));
  });
}

test('withAnswers appends the answers section after the prompt', () => {
  assert.equal(withAnswers('PROMPT TEXT\n', [{ question: 'Which schema?', answer: 'lets-minimal' }]),
    'PROMPT TEXT\n\n## Answers\n\nThese questions from the last step report are settled. Do not ask them again.\n\n- Q: Which schema?\n  A: lets-minimal\n');
});

test('withAnswers keeps the pairs in order', () => {
  const prompt = withAnswers('P', [{ question: 'First?', answer: '1' }, { question: 'Second?', answer: '2' }]);
  assert.ok(prompt.indexOf('First?') < prompt.indexOf('Second?'));
});

test('withAnswers keeps a multi-line answer inside its item', () => {
  const prompt = withAnswers('P', [{ question: 'Which?', answer: 'one\n- Q: two\nthree\n' }]);
  assert.ok(prompt.endsWith('- Q: Which?\n  A: one\n  - Q: two\n  three\n'), prompt);
  assert.equal(prompt.match(/^- Q:/gm)?.length, 1);
});

test('withAnswers keeps a multi-line question inside its item', () => {
  const prompt = withAnswers('P', [{ question: 'Which\nschema?', answer: 'x' }]);
  assert.ok(prompt.endsWith('- Q: Which\n  schema?\n  A: x\n'), prompt);
});

// 2026-11-04T09:30:00.250Z, a time with milliseconds.
const NOW = Date.UTC(2026, 10, 4, 9, 30, 0, 250);

test('a printed done report carries the date to the second, after its evidence', () => {
  assert.equal(printedReport({ outcome: 'done', evidence: ['commit 3f2a1c0'] }, NOW),
    '{"outcome":"done","evidence":["commit 3f2a1c0"],"date":"2026-11-04T09:30:00Z"}\n');
});

test('a printed needs-input report carries no date', () => {
  assert.equal(printedReport({ outcome: 'needs-input', questions: [{ question: 'Which?', ask: true }] }, NOW),
    '{"outcome":"needs-input","questions":[{"question":"Which?","ask":true}]}\n');
});

test('a printed failed report carries no date', () => {
  assert.equal(printedReport({ outcome: 'failed', reason: 'no' }, NOW), '{"outcome":"failed","reason":"no"}\n');
});

// Every text of up to four pieces, each of which could end the section or
// start another one if lets let it through.
test('no line of the instructions stands outside the quote, whatever the text and its line ends', () => {
  const pieces = ['a', '## Answers', '```', '> b', '\n', '\r\n', '\r'];
  let texts = [''];
  for (let length = 1; length <= 4; length++) texts = [...texts, ...texts.filter((text) => text !== '' || length === 1).flatMap((text) => pieces.map((piece) => text + piece))];
  // The instructions lets gets are never blank. A break at either end may be kept or dropped.
  const inner = [...new Set(texts)].filter((text) => text !== '' && !/^[\r\n]|[\r\n]$/.test(text));
  assert.ok(inner.length > 100, String(inner.length));
  for (const source of ['role', 'default'] as const) {
    for (const text of inner) {
      const what = `${source}: ${JSON.stringify(text)}`;
      const prompt = withInstructions('PROMPT', 'build', text, source);
      assert.ok(prompt.startsWith('PROMPT'), what);
      assert.ok(!prompt.includes('\r'), what);
      const added = prompt.slice('PROMPT'.length).split('\n');
      assert.deepEqual(added.filter((line) => /^(#|`{3})/.test(line)), ['## Operator instructions'], what);
      assert.deepEqual(added.filter((line) => line.startsWith('>')).map((line) => line.replace(/^> ?/, '')), text.split(/\r\n|\r|\n/), what);
    }
  }
});
