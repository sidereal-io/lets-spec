// The packet check and the route of lets go request: whether the run's
// issue is ready to plan, and which schema its change takes. Both are pure:
// request.ts makes every read and passes the values in.
import type { Thread } from '../backlog/adapter.ts';
import type { ItemView } from '../backlog/policy.ts';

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
  throw new Error('not implemented');
}

// The issue's route, from the first row that matches in the go-request spec.
//
// Pre: item's packet is complete, and the line holds no stop, or a blocked
// stop; the caller decides this and passes no other item. Post: readSchema
// is called at most once, and only for a row whose schema is the flow's
// schema. Errors: whatever readSchema throws, such as the SpawnError for an
// openspec/config.yaml with no schema: line, which exits 4.
export function routeOf(item: ItemView, readSchema: () => string): Route {
  throw new Error('not implemented');
}
