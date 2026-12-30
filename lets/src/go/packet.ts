// The packet check and the route of lets go request: whether the run's
// issue is ready to plan, and which schema its change takes. Both are pure:
// request.ts makes every read and passes the values in.
import type { Thread, ThreadComment } from '../backlog/adapter.ts';
import type { ItemView } from '../backlog/policy.ts';
import { CLAIM_BODY } from '../backlog/policy.ts';

// The values of a packet's result.
export const PACKET_RESULTS = ['complete', 'needs-shape', 'epic'] as const;
export type PacketResult = (typeof PACKET_RESULTS)[number];

// Why a packet needs shaping, in the order reasons lists them.
export const PACKET_REASONS = ['no-kind', 'missing-line', 'placeholder', 'unread-comments'] as const;
export type PacketReason = (typeof PACKET_REASONS)[number];

// A required line, by the name the table of the go-request spec writes.
export type RequiredLine =
  | 'one-line outcome'
  | 'Expected'
  | 'Actual'
  | 'How to reproduce'
  | 'Relevant code'
  | 'Scope'
  | 'Persona served'
  | 'Journey segment'
  | 'MoSCoW'
  | 'Why this story / why now'
  | 'Depends on';

// The required lines of each Kind, in the order reasons lists them. Story
// stands for a Story, any Kind not named here, and no Kind. Changed paths is
// never required.
export const REQUIRED_LINES: Readonly<Record<'Chore' | 'Bug' | 'Story', readonly RequiredLine[]>> = {
  Chore: ['one-line outcome'],
  Bug: ['one-line outcome', 'Expected', 'Actual', 'How to reproduce', 'Relevant code', 'Scope'],
  Story: ['one-line outcome', 'Persona served', 'Journey segment', 'MoSCoW', 'Why this story / why now', 'Depends on', 'Scope', 'Relevant code'],
};

// An unread comment, with no text of it: author is the login, or ghost for
// a deleted account; date is the UTC day, YYYY-MM-DD, of its last edit, or
// else of its creation.
export type UnreadComment = { author: string; date: string };

export type Reason =
  | { reason: 'no-kind' }
  | { reason: 'missing-line'; line: RequiredLine }
  | { reason: 'placeholder'; line: RequiredLine }
  | { reason: 'unread-comments'; comments: UnreadComment[] };

// The packet key. line is the Skipped shape line that lets-go prints for a
// complete packet; message is the text that lets-go shows for one that
// needs shaping.
export type Packet =
  | { result: 'epic' }
  | { result: 'complete'; line: string }
  | { result: 'needs-shape'; reasons: Reason[]; message: string };

// The route key: the schema the change takes, and the Route line lets-go
// prints.
export type Route = { schema: string; line: string };

// The issue's packet result.
//
// Pre: thread is what readThread returned for the issue, or null when the
// backlog provider keeps no comments, or readThread gave error: unsupported.
// For an epic, the caller reads no thread and passes null. Post: an epic
// gives { result: 'epic' } whatever thread holds. Otherwise reasons lists
// every reason, in PACKET_REASONS order, and neither reasons nor message
// holds any text of a comment. Throws nothing.
export function packetOf(item: ItemView, thread: Thread | null): Packet {
  if (item.kind === 'Epic') return { result: 'epic' };
  const reasons: Reason[] = [];
  if (item.kind === null) reasons.push({ reason: 'no-kind' });
  for (const name of requiredLines(item.kind)) {
    const value = valueOf(item.body, name);
    if (value === null || !/\S/.test(value)) reasons.push({ reason: 'missing-line', line: name });
    else if (holdsPlaceholder(value)) reasons.push({ reason: 'placeholder', line: name });
  }
  const comments = unread(thread);
  if (comments.length > 0) reasons.push({ reason: 'unread-comments', comments });
  if (reasons.length === 0) return { result: 'complete', line: shapeLine(item.label, thread) };
  return { result: 'needs-shape', reasons, message: `${item.label}'s packet needs shaping: ${reasons.map(part).join('; ')}.` };
}

const requiredLines = (kind: string | null) => (kind === 'Chore' || kind === 'Bug' ? REQUIRED_LINES[kind] : REQUIRED_LINES.Story);

// The value of a required line, or null when the body has no such line. The
// one-line outcome is a whole line; another line's value runs past its colon
// over each next line that starts with white space, blank lines included.
function valueOf(body: string, name: RequiredLine): string | null {
  const lines = body.split(/\r?\n/);
  if (name === 'one-line outcome') {
    const first = lines.find((line) => /\S/.test(line) && !line.startsWith('>'));
    return first === undefined || /^(#|- |\* )/.test(first) ? null : first;
  }
  const head = new RegExp(`^[-*] \\*\\*${name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}\\*\\*(?:\\s*\\([^()]*\\))?:(.*)$`);
  const at = lines.findIndex((line) => head.test(line));
  if (at < 0) return null;
  const value = [head.exec(lines[at])![1]];
  for (const line of lines.slice(at + 1)) {
    if (/\S/.test(line) && !/^\s/.test(line)) break;
    value.push(line);
  }
  return value.join('\n');
}

// A person who can mark the thread read or claim the issue.
const trusted = (comment: ThreadComment) => !comment.bot && ['OWNER', 'MEMBER', 'COLLABORATOR'].includes(comment.association);
const isMarker = (comment: ThreadComment) => trusted(comment) && comment.body.split(/\r?\n/)[0] === 'lets-shape read this thread.';
const isClaim = (comment: ThreadComment) => trusted(comment) && CLAIM_BODY.test(comment.body);

// The comments past the watermark, oldest first, with no text of them. The
// watermark is the later of the body's last edit and the newest read marker;
// with neither, every comment is past it.
function unread(thread: Thread | null): UnreadComment[] {
  if (thread === null) return [];
  const marks = [thread.lastEditedAt, ...thread.comments.filter(isMarker).map((c) => c.createdAt)].flatMap((t) => (t === null ? [] : [Date.parse(t)]));
  const watermark = Math.max(-Infinity, ...marks);
  return thread.comments
    .filter((c) => !isMarker(c) && !isClaim(c))
    .map((c) => ({ author: c.author ?? 'ghost', time: c.lastEditedAt ?? c.createdAt }))
    .filter((c) => Date.parse(c.time) > watermark)
    .sort((a, b) => Date.parse(a.time) - Date.parse(b.time))
    .map((c) => ({ author: c.author, date: day(c.time) }));
}

// A code span: a run of backticks, up to the next run of the same length.
// An opening run with no closing run is text, as Markdown reads it.
const CODE_SPAN = /(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)/g;
const PLACEHOLDER = /<[^<>\n]+>/;

// Whether a value holds a placeholder outside code. A code span never
// crosses a blank line or a list item, as in Markdown, so the spans are
// taken out of one block at a time; a fenced block is code as a whole.
function holdsPlaceholder(value: string): boolean {
  const blocks: string[][] = [[]];
  let fence: string | null = null;
  for (const line of value.split(/\r?\n/)) {
    const run = /^\s*(`{3,})[^`]*$/.exec(line)?.[1];
    if (fence !== null) {
      if (run !== undefined && run.length >= fence.length && /^\s*`+\s*$/.test(line)) fence = null;
      continue;
    }
    if (run !== undefined) {
      fence = run;
      blocks.push([]);
      continue;
    }
    if (!/\S/.test(line) || /^\s*(?:[-*+]|\d+[.)])\s/.test(line)) blocks.push([]);
    blocks.at(-1)!.push(line);
  }
  return blocks.some((block) => PLACEHOLDER.test(block.join('\n').replace(CODE_SPAN, '')));
}

// The UTC day of a timestamp, as YYYY-MM-DD.
const day = (time: string) => new Date(time).toISOString().slice(0, 10);

function shapeLine(label: string, thread: Thread | null): string {
  if (thread === null) return `Skipped shape: ${label}'s packet is complete; the backlog gives no edit date.`;
  return `Skipped shape: ${label}'s packet is complete, last edited ${day(thread.lastEditedAt ?? thread.createdAt)}.`;
}

// One reason's part of the message.
function part(reason: Reason): string {
  switch (reason.reason) {
    case 'no-kind': return 'it is not on the Project or has no Kind';
    case 'missing-line': return `the line ${reason.line} is missing`;
    case 'placeholder': return `the line ${reason.line} holds a placeholder`;
    case 'unread-comments': {
      const { comments } = reason;
      const named = comments.map((c) => `${c.author} on ${c.date}`);
      if (named.length === 1) return `1 comment that shaping has not read, by ${named[0]}`;
      return `${named.length} comments that shaping has not read, by ${named.slice(0, -1).join(', ')} and ${named.at(-1)}`;
    }
  }
}

// The issue's route, from the first row that matches in the go-request spec.
//
// Pre: item's packet is complete, and the line holds no stop, or a blocked
// stop; the caller decides this and passes no other item. Post: readSchema
// is called at most once, and only for a row whose schema is the flow's
// schema. Errors: whatever readSchema throws, such as the SpawnError for an
// openspec/config.yaml with no schema: line, which exits 4.
export function routeOf(item: ItemView, readSchema: () => string): Route {
  const { label, kind, size } = item;
  const minimal = (line: string) => ({ schema: 'lets-minimal', line: `Route: lets-minimal, because ${line}.` });
  const flow = (line: string) => {
    const schema = readSchema();
    return { schema, line: `Route: ${schema}, because ${line}.` };
  };
  if (kind === 'Chore') return minimal(`${label} is a Chore`);
  if (size === null) return flow(`${label} has no Size`);
  const sized = `${label} is a ${kind} of Size ${size}`;
  if (size !== 'XS' && size !== 'S') return flow(sized);
  if (isNew(valueOf(item.body, 'Relevant code'))) return flow(`${sized}, and its Relevant code is new`);
  if (kind === 'Story' && item.parent !== null && hasSharedDecisions(item.parent.body)) {
    return flow(`${sized}, and its parent ${item.parent.label} has Shared decisions`);
  }
  return minimal(sized);
}

// Whether a Relevant code value is the word new, alone, in one code span or
// in one pair of quotes. A path that holds the word is not new.
function isNew(value: string | null): boolean {
  const trimmed = value?.trim() ?? '';
  const inner = /^(`+)([^`]*)\1$/.exec(trimmed)?.[2] ?? /^(["'])(.*)\1$/.exec(trimmed)?.[2] ?? trimmed;
  return inner.trim() === 'new';
}

// Whether a parent's body has a list item with text under ## Shared
// decisions, before the next heading of level one or two.
function hasSharedDecisions(body: string): boolean {
  const lines = body.split(/\r?\n/);
  const at = lines.findIndex((line) => /^## Shared decisions\s*$/.test(line));
  if (at < 0) return false;
  for (const line of lines.slice(at + 1)) {
    if (/^#{1,2}(\s|$)/.test(line)) return false;
    if (/^\s*(?:[-*+]|\d+[.)])\s+\S/.test(line)) return true;
  }
  return false;
}
