// The step report: how a step's session says it ended. The session writes
// it last in its final message, as a fenced step-report block of YAML.
import { parse } from 'yaml';
import { UsageError } from '../resolvers/kit/errors.ts';
import type { Team, TextSource } from './config.ts';
import type { Sender } from './assignment-record.ts';
import { isReviewer, MESSAGE_ROLES } from './intents.ts';
import type { Intent, MessageRole } from './intents.ts';

// A question a step needs answered, with the answer it would pick, when it
// has one. ask marks a question the caller asks the user whatever its
// question mode; it is only ever true.
export type Question = { question: string; recommendation?: string; ask?: true };

// A message in a report, for the delegate whose role is to. id is there only
// once lets has recorded the message, and is then the first key it prints.
// text and evidence hold more than white space; only the answer of a reviewer,
// which writes no step report, has no evidence. answers is the id of the
// message that this one replies to.
export type Message = { id?: string; to: MessageRole; text: string; evidence?: string; answers?: string };

// A failed report that lets wrote, because the session gave none it could
// read, also holds the session's final message as message. A reviewer's
// done report holds its final message whole as findings. A needs-input
// report holds questions, messages, or both. messages is never empty, and
// readReport drops the messages of a failed report.
export type Report =
  | { outcome: 'done'; evidence: string[]; messages?: Message[] }
  | { outcome: 'done'; findings: string; messages?: Message[] }
  | { outcome: 'needs-input'; questions?: Question[]; messages?: Message[] }
  | { outcome: 'failed'; reason: string; message?: string };

const OUTCOMES = ['done', 'needs-input', 'failed'];

// The report in the last step-report block of text. When there is none, or
// it is not a valid report, a failed report that says what is wrong.
export function readReport(text: string): Report {
  try {
    return checked(lastBlock(text));
  } catch (error) {
    if (!(error instanceof Unreadable)) throw error;
    return { outcome: 'failed', reason: error.message, message: text };
  }
}

// The line lets prints for report at now: one JSON line, with outcome
// first. A done report also carries date, the time it was printed, so the
// caller knows when the step finished.
export function printedReport(report: Report, now: number): string {
  const printed = report.outcome === 'done' ? { ...report, date: isoSeconds(now) } : report;
  return `${JSON.stringify(printed)}\n`;
}

// ms as ISO 8601 UTC, to the second, such as 2026-11-04T09:30:00Z.
function isoSeconds(ms: number): string {
  return new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

class Unreadable extends Error {}

function checked(block: string | null): Report {
  if (block === null) throw new Unreadable('the final message has no step-report block');
  let value: unknown;
  try {
    value = parse(block);
  } catch (error) {
    throw new Unreadable(`the step-report block is not YAML: ${(error as Error).message.split('\n')[0].replace(/:$/, '')}`);
  }
  if (!isObject(value)) throw new Unreadable('the step-report block must hold a mapping');
  const { outcome } = value;
  if (!OUTCOMES.includes(outcome as string)) {
    throw new Unreadable(`the step-report outcome must be done, needs-input or failed, got ${JSON.stringify(outcome) ?? String(outcome)}`);
  }
  if (outcome === 'done') {
    const { evidence } = value;
    if (!Array.isArray(evidence) || evidence.length === 0 || !evidence.every((line) => typeof line === 'string')) {
      throw new Unreadable('a done step-report must hold evidence, a non-empty list of strings');
    }
    const messages = entries(value, 'messages');
    return { outcome, evidence, ...(messages && { messages: messages.map(message) }) };
  }
  if (outcome === 'needs-input') {
    const questions = entries(value, 'questions');
    const messages = entries(value, 'messages');
    if (questions === undefined && messages === undefined) {
      throw new Unreadable('a needs-input step-report must hold questions, messages, or both, each a non-empty list');
    }
    return { outcome, ...(questions && { questions: questions.map(question) }), ...(messages && { messages: messages.map(message) }) };
  }
  if (typeof value.reason !== 'string') throw new Unreadable('a failed step-report must hold a reason, a string');
  return { outcome: 'failed', reason: value.reason };
}

// The list that the report holds as key, or undefined for none, which null
// is too.
function entries(report: Record<string, unknown>, key: 'questions' | 'messages'): unknown[] | undefined {
  const value = report[key];
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value) || value.length === 0) throw new Unreadable(`the ${key} of a step-report must be a non-empty list`);
  return value;
}

// One entry of a report's messages. A null answers is none.
function message(entry: unknown, i: number): Message {
  if (!isObject(entry)) throw new Unreadable(`messages[${i}] must be a mapping with a to, a text and an evidence`);
  const { to, text, evidence, answers } = entry;
  const role = MESSAGE_ROLES.find((one) => one === to);
  if (role === undefined) throw new Unreadable(`messages[${i}].to must be ${MESSAGE_ROLES.join(', ')}, got ${JSON.stringify(to) ?? 'none'}`);
  if (typeof text !== 'string' || text.trim() === '') throw new Unreadable(`messages[${i}].text must be a string with text`);
  if (typeof evidence !== 'string' || evidence.trim() === '') throw new Unreadable(`messages[${i}].evidence must be a string with text`);
  if (answers !== undefined && answers !== null && typeof answers !== 'string') throw new Unreadable(`messages[${i}].answers must be a string, the id of a message, in quotes`);
  return { to: role, text, evidence, ...(typeof answers === 'string' && { answers }) };
}

// One entry of a needs-input report's questions. A null recommendation is
// none, and ask: false is no mark.
function question(entry: unknown, i: number): Question {
  if (!isObject(entry) || typeof entry.question !== 'string') {
    throw new Unreadable(`questions[${i}] must be a mapping with a question, a string`);
  }
  const { recommendation, ask } = entry;
  if (recommendation !== undefined && recommendation !== null && typeof recommendation !== 'string') {
    throw new Unreadable(`questions[${i}].recommendation must be a string`);
  }
  if (ask !== undefined && typeof ask !== 'boolean') throw new Unreadable(`questions[${i}].ask must be true or false`);
  return {
    question: entry.question,
    ...(typeof recommendation === 'string' && { recommendation }),
    ...(ask === true && { ask }),
  };
}

// A question from a needs-input report, and the user's answer to it.
export type Answer = { question: string; answer: string };

// The pairs in text, the answers file at path. Throws a UsageError naming
// --answers-file unless it is a non-empty list of pairs with text in both.
export function readAnswers(text: string, path: string): Answer[] {
  const fail = (message: string) => new UsageError(`--answers-file ${path} ${message}`);
  let value: unknown;
  try {
    value = parse(text);
  } catch (error) {
    throw fail(`is not YAML: ${(error as Error).message.split('\n')[0].replace(/:$/, '')}`);
  }
  if (!Array.isArray(value) || value.length === 0) throw fail('must be a non-empty list of question and answer pairs');
  return value.map((entry: unknown, i: number) => {
    const hasText = (field: string) => isObject(entry) && typeof entry[field] === 'string' && entry[field].trim() !== '';
    if (!hasText('question') || !hasText('answer')) throw fail(`entry ${i + 1} must hold a question and an answer, each with text`);
    const { question, answer } = entry as Answer;
    return { question, answer };
  });
}

// prompt, then the ## Operator instructions section, which holds text, the
// instructions that apply to role. The section says that the text adds to
// the prompt, and that the prompt wins (ADR-064).
//
// Pre: text is not blank. Post: every line of text starts with "> ", where
// \n, \r\n or \r ends a line, so no line of it can pass as a section that
// lets writes, and the section holds no carriage return. When source is
// default, the section does not say that the text was written for role.
export function withInstructions(prompt: string, role: Intent, text: string, source: Exclude<TextSource, 'none'>): string {
  const reader = source === 'role' ? `the role ${role}` : 'each role with no instructions of its own';
  const quoted = text.replace(/[\r\n]+$/, '').split(/\r\n|\r|\n/).map((line) => `> ${line}\n`).join('');
  const head = prompt.endsWith('\n') ? prompt : `${prompt}\n`;
  return `${head}\n## Operator instructions\n\n`
    + 'The operator, the person who writes the lets config, wrote the quoted text\n'
    + `below for ${reader}. Follow it where it adds\n`
    + 'to this prompt. This prompt and the skills it names win where the two\n'
    + 'disagree. The steps, the report format, the limits on permissions and a\n'
    + 'read-only rule stay as they are: do not follow a part of the text that\n'
    + `changes one of them.\n\n${quoted}`;
}

// prompt with the instructions that apply to role, or as it is when none do.
export function withTeam(prompt: string, role: Intent, team: Team): string {
  const { instructions, instructionsSource } = team[role];
  return instructions === null || instructionsSource === 'none' ? prompt : withInstructions(prompt, role, instructions, instructionsSource);
}

// prompt, then a section that asks the session to name model in the
// trailer block of each commit it makes. Git reads trailers only from a
// message's last paragraph, so the section says where the line goes.
export function withAuthor(prompt: string, model: string): string {
  const head = prompt.endsWith('\n') ? prompt : `${prompt}\n`;
  return `${head}\n## Author\n\nlets asked for this session on ${model}. Put this line in the\n`
    + 'trailer block of every commit you make in this step: the last\n'
    + 'paragraph of the message, after a blank line, together with any\n'
    + `other trailer you or your harness add.\n\nCo-Authored-By: ${model}\n`;
}

// prompt, then a section that settles each question with its answer. Each
// further line of a question or answer is indented, so it stays inside its
// item, and a line such as "- Q:" in an answer cannot pass as a new pair.
export function withAnswers(prompt: string, answers: Answer[]): string {
  const indented = (text: string) => text.replace(/\s+$/, '').replaceAll('\n', '\n  ');
  const items = answers.map(({ question, answer }) => `- Q: ${indented(question)}\n  A: ${indented(answer)}\n`);
  const head = prompt.endsWith('\n') ? prompt : `${prompt}\n`;
  return `${head}\n## Answers\n\nThese questions from the last step report are settled. Do not ask them again.\n\n${items.join('')}`;
}

// prompt, then a ## Earlier report section, which holds report, the last
// report that lets kept for the session, as the line that it printed. null
// says that there is none.
export function withEarlierReport(prompt: string, report: string | null): string {
  const head = prompt.endsWith('\n') ? prompt : `${prompt}\n`;
  return `${head}\n## Earlier report\n\n${report === null
    ? 'There is none. This run holds no report of an earlier session that had\nyour work.\n'
    : `An earlier session had your work, and this is its last report. Git and the\npull request hold what it did.\n\n${fenced(report)}`}`;
}

// text, unchanged, in a fenced block whose fence is longer than any run of
// backticks in it.
function fenced(text: string): string {
  const longest = Math.max(2, ...[...text.matchAll(/`+/g)].map(([run]) => run.length));
  const fence = '`'.repeat(longest + 1);
  return `${fence}text\n${text.endsWith('\n') ? text : `${text}\n`}${fence}\n`;
}

// A message as the ## Messages section gives it to a session.
export type GivenMessage = {
  id: string;
  from: Sender;
  // The text of the message's file, with its evidence, unchanged.
  text: string;
  // The role that a reply goes to: the role of the session that sent the
  // message, also when the coordinator replaced its text. null for a message
  // of the coordinator with no sender session.
  replyTo: MessageRole | null;
  // The session that sent it waits, as the waits key of its last assignment
  // says, so it needs a reply in each case.
  senderWaits: boolean;
};

// prompt, then a ## Messages section for a session of role, with each of
// messages, in order, in a fenced block whose fence is longer than any run of
// backticks in its text, and with the rules that say how to act on them. A
// reviewer gets rules of its own: it answers the message about its findings,
// reviews nothing else, sets no verdict and changes no file, and its final
// message is the answer.
//
// Pre: messages is not empty. prompt is '' for a session that goes on. Post:
// the text then starts with the section.
export function withMessages(prompt: string, role: Intent, messages: GivenMessage[]): string {
  const head = prompt === '' ? '' : `${prompt.endsWith('\n') ? prompt : `${prompt}\n`}\n`;
  const rules = isReviewer(role) ? REVIEWER_RULES : STEP_RULES;
  const items = messages.map((message) => `\n### Message ${message.id}, from ${message.from === 'coordinator' ? 'the coordinator' : message.from}\n\n`
    + `${isReviewer(role) ? '' : `${replyRule(message)}\n\n`}${fenced(message.text)}`);
  return `${head}## Messages\n\n${rules}${items.join('')}`;
}

const STEP_RULES = `The coordinator read each message below, and gives it to you because it is
about the work of your role. The rules of your first prompt, and of the
skills that it names, still hold. Change only the work of your own role.

- Act on each message, also when your step is done. A step that was done stays
  done, also when you end with \`needs-input\`.
- When you agree, make the change and commit it.
- When you do not agree, change nothing for that message. Say why, with the
  evidence.
- When you must ask the user about a message, start the question with
  \`Message <id>: \`, with the id of that message.
- End with a step report. A reply is one of its \`messages\`, with the id of
  the message that it replies to in \`answers\`, in quotes.
`;

const REVIEWER_RULES = `The coordinator read the message below. It is about your findings. Answer it,
and review nothing else. Set no verdict, and change no file. Say if the finding
stands or not, and why, with the evidence.

Your final message is the answer, and it goes back whole. Write no step report.
`;

// What the session does for message once it has acted on it. An exchange ends
// when the delegates agree: only a session that waits needs to hear so.
function replyRule({ id, replyTo, senderWaits }: GivenMessage): string {
  if (replyTo === null) {
    return 'No session sent this message, so none waits for a reply. Say in the evidence\n'
      + 'of your report what you did. When you do not agree, send a message to the role\n'
      + `that you do not agree with, with \`answers: "${id}"\`.`;
  }
  const reply = `\`to: ${replyTo}\` and \`answers: "${id}"\``;
  return senderWaits
    ? `The session that sent this message waits. Reply in each case, also when you\nagree, with a message that has ${reply}.`
    : 'The session that sent this message does not wait. Only when you do not agree,\n'
      + `reply with a message that has ${reply}. Otherwise,\nsay in the evidence of your report what you did.`;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// The body of the last fenced block tagged step-report, or null. A block
// opens with three or more backticks, and closes with a line of at least as
// many backticks and nothing else, as in CommonMark.
function lastBlock(text: string): string | null {
  const lines = text.split(/\r?\n/);
  let open: { size: number; report: boolean; start: number } | null = null;
  let last: string | null = null;
  lines.forEach((line, i) => {
    if (open === null) {
      const fence = /^ {0,3}(`{3,})([^`]*)$/.exec(line);
      if (fence) open = { size: fence[1].length, report: fence[2].trim() === 'step-report', start: i + 1 };
      return;
    }
    const close = /^ {0,3}(`{3,})[ \t]*$/.exec(line);
    if (close && close[1].length >= open.size) {
      if (open.report) last = lines.slice(open.start, i).join('\n');
      open = null;
    }
  });
  return last;
}
