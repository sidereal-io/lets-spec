// What lets-go's loop decides on: whether each step is done, which records
// disagree, and each step's entry of the steps key. Pure functions of the
// facts lets go records read.
import type { Check, Checks } from './checks.ts';

export const STEPS = ['plan', 'review-plan', 'build-contracts', 'test', 'build', 'review-build'] as const;
export type Step = typeof STEPS[number];

export type Done = Record<Step, boolean>;

export type Disagreement = { row: string; found: string };

export type Facts = {
  name: string;
  // The paths git status lists outside .workspace/.
  dirty: string[];
  // The folders in openspec/changes/archive/ whose whole name is
  // <YYYY-MM-DD>-<name>, by name.
  archives: string[];
  // openspec/changes/<name>/ exists.
  changeFolder: boolean;
  // The change state openspec printed: null when it was not read, because
  // there is no change folder or there is an archive folder.
  state: string | null;
  // The schema: line of the change's .openspec.yaml, then of the first
  // archive folder's; null when neither file names one.
  changeSchema: string | null;
  // The schema: line of openspec/config.yaml, or null.
  flowSchema: string | null;
  // Review plan's answer by the rules of Check an earlier review, for a
  // change folder with no archive folder.
  reviewPlan: boolean;
  // The checks key.
  checks: Checks | null;
  // The branch's pull request, or null when it has none. planReview: the
  // body has a Plan review section with a Reviewed: and a - **Verdict:** line.
  // omitted: for each review that the body records as omitted, the commit
  // that the record names, also when the choice no longer stands; else null.
  pr: { number: number; isDraft: boolean; codeReview: boolean; planReview: boolean; omitted: Record<Check, string | null> } | null;
  // HEAD's tree holds openspec/changes/<name>/brainstorm.md.
  brainstorm: boolean;
  // Whether the change needs a contracts round: HEAD's delta specs add,
  // change or remove a requirement. null when it was not read, because the
  // change state is not ready.
  needsContracts: boolean | null;
  // Whether the change needs a test step: it needs a contracts round, or
  // HEAD's .openspec.yaml records the change as a bug. null when it was not
  // read, because the change state is not ready.
  needsTests: boolean | null;
  // The test record's tests match the plan that the code must follow.
  testIsCurrent: boolean;
  // HEAD's tasks.md holds a ticked task.
  ticked: boolean;
  // Each step's record is not null.
  recorded: Record<Step, boolean>;
};

// Whether the minimal flow leaves review plan out of the change's route.
const noPlanReviewInRoute = (facts: Facts) => facts.changeSchema === 'lets-minimal' && facts.flowSchema !== 'lets-standard';

// Each step's answer, by the first rule that matches: an archived change is
// done; with no change folder nothing is; otherwise the change state says.
// Build contracts is done once every task is ticked, and on a ready plan
// when the change needs no contracts round or one is on record. Test is
// done once every task is ticked, and on a ready plan when the change needs
// no test step, when a task is ticked, or when one is on record.
export function done(facts: Facts): Done {
  if (facts.archives.length > 0) return { plan: true, 'review-plan': true, 'build-contracts': true, test: true, build: true, 'review-build': true };
  if (!facts.changeFolder) return { plan: false, 'review-plan': false, 'build-contracts': false, test: false, build: false, 'review-build': false };
  return {
    plan: facts.state === 'ready' || facts.state === 'all_done',
    'review-plan': noPlanReviewInRoute(facts) || facts.checks?.['plan-review'].choice?.choice === 'omit' || facts.reviewPlan,
    'build-contracts': facts.state === 'all_done'
      || (facts.state === 'ready' && (facts.needsContracts === false || facts.recorded['build-contracts'])),
    test: facts.state === 'all_done'
      || (facts.state === 'ready' && (facts.needsTests === false || facts.ticked || facts.testIsCurrent)),
    build: facts.state === 'all_done',
    'review-build': false,
  };
}

// The rows of lets-go's Records that disagree that match, in the table's
// order. A branch that has diverged from origin is not here: lets-go finds
// it when it fast-forwards the branch.
export function disagreements(facts: Facts, answers: Done): Disagreement[] {
  const { name, pr } = facts;
  const change = `openspec/changes/${name}/`;
  const archived = facts.archives.length > 0;
  const minimal = facts.changeSchema === 'lets-minimal';
  const omitted = (check: Check) => pr !== null && pr.omitted[check] !== null;
  const found: Disagreement[] = [];
  const add = (row: string, things: string[]) => {
    if (things.length > 0) found.push({ row, found: things.join(', ') });
  };
  add('dirty-tree', facts.dirty);
  if (archived && facts.changeFolder) add('change-and-archive', [change, ...facts.archives.map((folder) => `openspec/changes/archive/${folder}/`)]);
  if (archived) {
    if (pr === null) add('archive-not-ready', ['no pull request']);
    else add('archive-not-ready', [
      ...(pr.isDraft ? ['isDraft: true'] : []),
      ...(facts.flowSchema === 'lets-standard' && !pr.codeReview && !omitted('code-review') ? ['no Code review section'] : []),
    ]);
  }
  if (facts.brainstorm && pr === null) add('brainstorm-without-pull-request', [`${change}brainstorm.md`]);
  const noPlanReview = archived && !minimal && !omitted('plan-review') && (pr === null || !pr.planReview);
  if (noPlanReview) add('archive-without-plan-review', ['no Plan review section']);
  // On lets-minimal, review plan is in the route only on the standard flow,
  // and not in that of a change archived before lets-go chose the reviews.
  const skip = (step: Step) => step === 'build-contracts' || step === 'test' || (step === 'review-plan' && (minimal || omitted('plan-review') || noPlanReview));
  add('null-record', STEPS.filter((step) => answers[step] && !facts.recorded[step] && !skip(step)));
  return found;
}

// What each step of the loop runs: the skill, and the --for value that
// starts its own session. No entry is review-plan or review-build: those
// values start a read-only reviewer, which the review step's skill starts.
export const STEP_SKILL: Record<Step, string> = {
  plan: 'lets-plan', 'review-plan': 'lets-review-plan', 'build-contracts': 'lets-build', test: 'lets-test', build: 'lets-build', 'review-build': 'lets-review-build',
};
export const STEP_FOR: Record<Step, 'plan' | 'build' | 'test'> = {
  plan: 'plan', 'review-plan': 'plan', 'build-contracts': 'build', test: 'test', build: 'build', 'review-build': 'build',
};

export type CommitRecord = { commit: string; date: string };

// The six records that lets go records prints, by step.
export type Records = {
  plan: CommitRecord | null;
  'review-plan': (CommitRecord & { pr: number; verdict: string }) | null;
  'build-contracts': CommitRecord | null;
  test: CommitRecord | null;
  build: CommitRecord | null;
  'review-build': (CommitRecord & { pr: number | null }) | null;
};

// One entry of the steps key. line is the step's Skipped line, or null when
// the step is not done or a value the line needs is null. settled: the
// assignment record of the run holds the step as settled.
export type StepEntry = {
  step: Step;
  done: boolean;
  skill: string;
  for: 'plan' | 'build' | 'test';
  session: string;
  line: string | null;
  settled: boolean;
};

// The steps key: one entry per step, in STEPS order. settled: the steps that
// the assignment record holds as settled.
export function steps(facts: Facts, answers: Done, records: Records, settled: ReadonlySet<Step>): StepEntry[] {
  return STEPS.map((step) => ({
    step,
    done: answers[step],
    skill: STEP_SKILL[step],
    for: STEP_FOR[step],
    session: sessionOf(facts.name, step),
    line: answers[step] ? skippedLine(step, facts, answers, records) : null,
    settled: settled.has(step),
  }));
}

// The session label of the step of the change name.
export const sessionOf = (name: string, step: Step) => `${name}-${step}`;

// A done step's Skipped line, or null when a value it needs is null. The
// disagreements key then names that record, so lets-go stops first.
function skippedLine(step: Step, facts: Facts, answers: Done, records: Records): string | null {
  switch (step) {
    case 'plan': {
      const record = records.plan;
      return record && `Skipped plan: the plan is ready, tasks.md committed ${record.date} (${record.commit}).`;
    }
    case 'review-plan': {
      const notInRoute = 'Skipped review plan: not in the lets-minimal route.';
      if (noPlanReviewInRoute(facts)) return notInRoute;
      // Before the archive, a choice counts only while it stands.
      const sha = facts.archives.length > 0 || facts.checks?.['plan-review'].choice?.choice === 'omit' ? facts.pr?.omitted['plan-review'] : null;
      if (sha) return `Skipped review plan: omitted at ${sha}, as the Check choices of pull request #${facts.pr?.number} say.`;
      const record = records['review-plan'];
      if (record === null && facts.changeSchema === 'lets-minimal') return notInRoute;
      return record && `Skipped review plan: the Plan review in pull request #${record.pr} says ${record.verdict} for ${record.commit}, committed ${record.date}.`;
    }
    case 'build-contracts': {
      const record = records['build-contracts'];
      if (record) return `Skipped build contracts: contracts committed ${record.date} (${record.commit}).`;
      return answers.build
        ? 'Skipped build contracts: every task is ticked, and no contracts round is on record since the plan last changed.'
        : 'Skipped build contracts: the delta specs add, change or remove no requirement.';
    }
    case 'test': {
      const record = records.test;
      if (record) return `Skipped test: failing tests committed ${record.date} (${record.commit}).`;
      if (answers.build) {
        return records['build-contracts']
          ? 'Skipped test: every task is ticked, and no test step is on record since the contracts round.'
          : 'Skipped test: every task is ticked, and no test step is on record since the plan last changed.';
      }
      return 'Skipped test: no test step is due: the delta specs add, change or remove no requirement, or a task is already ticked.';
    }
    case 'build': {
      const record = records.build;
      return record && `Skipped build: every task is ticked, last task commit ${record.date} (${record.commit}).`;
    }
    case 'review-build': {
      const record = records['review-build'];
      return record && record.pr !== null
        ? `Skipped review build: archived ${record.date} (${record.commit}); pull request #${record.pr} is ready for review.`
        : null;
    }
  }
}
