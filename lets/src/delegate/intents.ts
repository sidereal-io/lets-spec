// The intents of lets delegate: what a session is for. The intent alone
// decides the kind of session asked for, and it is the session's role, which
// picks the guidance of the team section.
import type { Kind } from './lookup.ts';

// The six steps, in the order they run.
export const STEP_INTENTS = ['shape', 'plan', 'review-plan', 'build', 'test', 'review-build'] as const;
// Every intent: the six steps, then story, which runs a story run in a
// child lets-go session. A story run is not a step.
export const INTENTS = [...STEP_INTENTS, 'story'] as const;
export type Intent = (typeof INTENTS)[number];
// The intents that start a reviewer: a read-only session that reviews a
// plan or a branch's code.
export const REVIEWER_INTENTS = ['review-plan', 'review-build'] as const;
export type ReviewerIntent = (typeof REVIEWER_INTENTS)[number];

// The roles that a message can be for: every intent but shape, which works
// before the change has a branch, and story, which gives out work and makes
// none.
export const MESSAGE_ROLES = ['plan', 'review-plan', 'build', 'test', 'review-build'] as const satisfies readonly Intent[];
export type MessageRole = (typeof MESSAGE_ROLES)[number];

export const isReviewer = (intent: Intent): intent is ReviewerIntent => (REVIEWER_INTENTS as readonly string[]).includes(intent);
// A reviewer asks for a read-only session; every other intent for one that
// may write files.
export const kindFor = (intent: Intent): Kind => (isReviewer(intent) ? 'run' : 'step');

// The steps whose prompt names the model lets asks for, so that each commit
// they make credits it. Review build reads that line to pick a reviewer
// from another family.
export const AUTHOR_INTENTS = ['plan', 'build', 'test'] as const;
export const recordsAuthor = (intent: Intent): boolean => (AUTHOR_INTENTS as readonly string[]).includes(intent);
