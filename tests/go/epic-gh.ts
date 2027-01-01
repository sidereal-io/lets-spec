// Stand-in GitHub answerer for tests/go/epic.test.ts: answers the gh calls
// that lets go epic and the GitHub backlog provider make from one shared
// EpicWorld state. The one write it answers is gh pr edit <number> --base. Imported by the stand-in script for each call, so
// it has no runtime imports. Not named *.test.ts, so node --test skips it.
import type { StandInAnswer, StandInReply } from '../support/lets.ts';

export interface MockRelated {
  number: number;
  title?: string;
  state?: 'OPEN' | 'CLOSED';
  repo?: string;
  url?: string;
}

export interface MockIssue {
  number: number;
  title: string;
  body?: string;
  state?: 'OPEN' | 'CLOSED';
  url?: string;
  kind?: string | null;
  priority?: string | null;
  size?: string | null;
  status?: string | null;
  assignees?: string[];
  blockedBy?: MockRelated[];
  subIssues?: MockRelated[];
  createdAt?: string;
  lastEditedAt?: string | null;
  onProject?: boolean;
}

export interface MockPr {
  number: number;
  url?: string;
  state: 'OPEN' | 'MERGED' | 'CLOSED';
  isDraft?: boolean;
  headRefName: string;
  baseRefName?: string;
  isCrossRepository?: boolean;
  createdAt?: string;
  closedAt?: string | null;
  mergedAt?: string | null;
}

export interface MockProject {
  number: number;
  title: string;
  url: string;
  owner: string;
}

/** Makes each `gh pr list` or `gh pr edit` call it matches fail with `stderr`. */
export interface PrFailure {
  sub: 'list' | 'edit';
  /** For `list`, the `--head` value; `null` matches only a call with no `--head`. */
  head?: string | null;
  /** For `list`, the `--state` value; absent matches every state. */
  state?: string;
  stderr: string;
  code?: number;
}

export interface EpicWorld {
  repo: string;
  defaultBranch: string;
  login: string;
  projects: MockProject[];
  issues: Record<string, MockIssue>;
  prs: MockPr[];
  failures?: PrFailure[];
}

const json = (value: unknown): StandInReply => ({ stdout: `${JSON.stringify(value)}\n` });

function flagValue(args: string[], flag: string): string | undefined {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === flag && i + 1 < args.length) return args[i + 1];
    if (args[i].startsWith(`${flag}=`)) return args[i].slice(flag.length + 1);
  }
  return undefined;
}

function fieldPairs(args: string[]): Record<string, string> {
  const fields: Record<string, string> = {};
  for (let i = 0; i < args.length - 1; i++) {
    if (args[i] !== '-f' && args[i] !== '-F') continue;
    const eq = args[i + 1].indexOf('=');
    if (eq > 0) fields[args[i + 1].slice(0, eq)] = args[i + 1].slice(eq + 1);
  }
  return fields;
}

function issueUrl(world: EpicWorld, number: number, repo?: string, url?: string): string {
  return url ?? `https://github.com/${repo ?? world.repo}/issues/${number}`;
}

function relatedNode(world: EpicWorld, rel: MockRelated) {
  return {
    number: rel.number,
    title: rel.title ?? `story-${rel.number} — outcome`,
    state: rel.state ?? 'OPEN',
    url: issueUrl(world, rel.number, rel.repo, rel.url),
  };
}

function createdAtOf(issue: MockIssue): string {
  return issue.createdAt ?? new Date(Date.UTC(2026, 0, 1) + issue.number * 60_000).toISOString();
}

function selectFields(issue: MockIssue) {
  return {
    kind: issue.kind ? { name: issue.kind } : null,
    priority: issue.priority ? { name: issue.priority } : null,
    size: issue.size ? { name: issue.size } : null,
    status: issue.status ? { name: issue.status } : null,
  };
}

function prObject(world: EpicWorld, pr: MockPr): Record<string, unknown> {
  const closed = pr.state === 'CLOSED' || pr.state === 'MERGED';
  const closedAt = pr.closedAt !== undefined ? pr.closedAt : closed ? '2026-12-10T00:00:00Z' : null;
  const mergedAt = pr.mergedAt !== undefined ? pr.mergedAt : pr.state === 'MERGED' ? closedAt : null;
  return {
    number: pr.number,
    url: pr.url ?? `https://github.com/${world.repo}/pull/${pr.number}`,
    state: pr.state,
    isDraft: pr.isDraft ?? false,
    headRefName: pr.headRefName,
    baseRefName: pr.baseRefName ?? world.defaultBranch,
    isCrossRepository: pr.isCrossRepository ?? false,
    createdAt: pr.createdAt ?? '2026-12-01T00:00:00Z',
    closedAt,
    mergedAt,
  };
}

function pickJsonFields(obj: Record<string, unknown>, fieldsCsv: string | undefined): Record<string, unknown> {
  if (!fieldsCsv) return obj;
  const out: Record<string, unknown> = {};
  for (const field of fieldsCsv.split(',').map((s) => s.trim()).filter((s) => s !== '')) {
    if (Object.hasOwn(obj, field)) out[field] = obj[field];
  }
  return out;
}

export const answerEpicGh: StandInAnswer = ({ args, state }) => {
  const world = state as EpicWorld;
  const [group, sub] = args;

  if (group === 'repo' && sub === 'view') {
    if (args.includes('--jq') || args.includes('-q')) return { stdout: `${world.defaultBranch}\n` };
    return json({ defaultBranchRef: { name: world.defaultBranch } });
  }

  if (group === 'api' && sub === 'user') {
    return json({ login: world.login });
  }

  if (group === 'api' && sub === 'graphql') {
    const fields = fieldPairs(args);
    const query = fields.query ?? '';

    // Project lookup
    if (fields.owner === '{owner}' && fields.name === '{repo}') {
      return json({ repo: world.repo, projects: world.projects });
    }

    // Comment thread read
    if (args.includes('--paginate') && query.includes('comments(') && fields.number !== undefined) {
      const issue = world.issues[fields.number];
      if (!issue) return { stderr: `Could not resolve to an Issue with the number of ${fields.number}.\n`, code: 1 };
      return json([{
        data: {
          repository: {
            issue: {
              createdAt: createdAtOf(issue),
              lastEditedAt: issue.lastEditedAt ?? null,
              comments: { pageInfo: { hasNextPage: false, endCursor: 'cursor-1' }, nodes: [] },
            },
          },
        },
      }]);
    }

    // Single item read
    if (fields.number !== undefined && query.includes('projectItems(')) {
      const issue = world.issues[fields.number];
      if (!issue) return { stderr: `Could not resolve to an Issue with the number of ${fields.number}.\n`, code: 1 };
      const project = world.projects[0];
      const memberships = issue.onProject === false || !project
        ? []
        : [{ project: { url: project.url }, ...selectFields(issue) }];
      return json([{
        data: {
          repository: {
            issue: {
              number: issue.number,
              title: issue.title,
              body: issue.body ?? '',
              url: issueUrl(world, issue.number, undefined, issue.url),
              state: issue.state ?? 'OPEN',
              assignees: { nodes: (issue.assignees ?? []).map((login) => ({ login })) },
              parent: null,
              blockedBy: { nodes: (issue.blockedBy ?? []).map((b) => relatedNode(world, b)) },
              subIssues: { nodes: (issue.subIssues ?? []).map((s) => relatedNode(world, s)) },
              projectItems: { pageInfo: { hasNextPage: false }, nodes: memberships },
            },
          },
        },
      }]);
    }

    // Project candidates read
    if (fields.project !== undefined) {
      const items = Object.values(world.issues)
        .filter((issue) => issue.onProject !== false)
        .map((issue) => ({
          content: {
            number: issue.number,
            title: issue.title,
            url: issueUrl(world, issue.number, undefined, issue.url),
            repository: { nameWithOwner: world.repo },
          },
          ...selectFields(issue),
        }));
      return json({
        data: {
          repositoryOwner: {
            projectV2: {
              items: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: items },
            },
          },
        },
      });
    }

    // Wave items read
    const waveAliases = [...query.matchAll(/\bi([1-9][0-9]*):\s*issue\(/g)].map((m) => m[1]);
    if (waveAliases.length > 0) {
      const repository: Record<string, unknown> = {};
      for (const key of waveAliases) {
        const issue = world.issues[key];
        repository[`i${key}`] = issue
          ? {
            number: issue.number,
            url: issueUrl(world, issue.number, undefined, issue.url),
            body: issue.body ?? '',
            blockedBy: { nodes: (issue.blockedBy ?? []).map((b) => relatedNode(world, b)) },
          }
          : null;
      }
      return json({ data: { repository } });
    }
  }

  if (group === 'issue' && sub === 'list') {
    const search = flagValue(args, '--search') ?? '';
    const open = Object.values(world.issues).filter((issue) => (issue.state ?? 'OPEN') === 'OPEN');
    const openBlockers = (issue: MockIssue) => (issue.blockedBy ?? []).filter((b) => (b.state ?? 'OPEN') === 'OPEN');

    if (search === 'is:open no:assignee -is:blocked') {
      return json(
        open
          .filter((i) => (i.assignees ?? []).length === 0 && openBlockers(i).length === 0)
          .map((i) => ({ number: i.number, createdAt: createdAtOf(i) })),
      );
    }
    if (search === 'is:open no:assignee is:blocked') {
      return json(
        open
          .filter((i) => (i.assignees ?? []).length === 0 && openBlockers(i).length > 0)
          .map((i) => ({
            number: i.number,
            createdAt: createdAtOf(i),
            blockedBy: { nodes: (i.blockedBy ?? []).map((b) => relatedNode(world, b)) },
          })),
      );
    }
    if (search === 'is:open assignee:@me') {
      return json(
        open
          .filter((i) => (i.assignees ?? []).includes(world.login))
          .map((i) => ({
            number: i.number,
            createdAt: createdAtOf(i),
            blockedBy: { nodes: (i.blockedBy ?? []).map((b) => relatedNode(world, b)) },
          })),
      );
    }
  }

  const failure = group === 'pr' && world.failures?.find((f) => f.sub === sub
    && (f.head === undefined || (flagValue(args, '--head') ?? null) === f.head)
    && (f.state === undefined || (flagValue(args, '--state') ?? 'open') === f.state));
  if (failure) return { stderr: failure.stderr, code: failure.code ?? 1 };

  if (group === 'pr' && sub === 'edit') {
    const pr = world.prs.find((p) => String(p.number) === args[2]);
    const base = flagValue(args, '--base');
    if (!pr || base === undefined || args.length !== 5) return { stderr: `epic-gh stand-in has no answer for ${JSON.stringify(args)}\n`, code: 127 };
    pr.baseRefName = base;
    return { stdout: `${pr.url ?? `https://github.com/${world.repo}/pull/${pr.number}`}\n` };
  }

  if (group === 'pr' && sub === 'list') {
    const stateFilter = flagValue(args, '--state') ?? 'open';
    const head = flagValue(args, '--head');
    const base = flagValue(args, '--base');
    const fieldsCsv = flagValue(args, '--json');
    const matched = world.prs.filter((pr) => {
      if (stateFilter === 'open' && pr.state !== 'OPEN') return false;
      if (stateFilter === 'merged' && pr.state !== 'MERGED') return false;
      if (stateFilter === 'closed' && pr.state !== 'CLOSED' && pr.state !== 'MERGED') return false;
      if (head !== undefined && pr.headRefName !== head) return false;
      if (base !== undefined && (pr.baseRefName ?? world.defaultBranch) !== base) return false;
      return true;
    });
    return json(matched.map((pr) => pickJsonFields(prObject(world, pr), fieldsCsv)));
  }

  if (group === 'pr' && sub === 'view') {
    const ref = args[2];
    const fieldsCsv = flagValue(args, '--json');
    const matched = world.prs.filter((pr) =>
      !pr.isCrossRepository && (pr.headRefName === ref || String(pr.number) === ref));
    const chosen = matched.find((pr) => pr.state === 'OPEN')
      ?? matched.find((pr) => pr.state === 'MERGED')
      ?? matched
        .filter((pr) => pr.state === 'CLOSED')
        .sort((a, b) => Date.parse(b.createdAt ?? '2026-12-01T00:00:00Z') - Date.parse(a.createdAt ?? '2026-12-01T00:00:00Z'))[0];
    if (!chosen) return { stderr: `no pull requests found for branch "${ref}"\n`, code: 1 };
    return json(pickJsonFields(prObject(world, chosen), fieldsCsv));
  }

  return { stderr: `epic-gh stand-in has no answer for ${JSON.stringify(args)}\n`, code: 127 };
};
