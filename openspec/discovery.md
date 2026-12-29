# Discovery: Let's Spec

> The living map behind the backlog: who the product serves and the journeys it supports.
> Stories are GitHub issues; each discovery run's scope and decisions live in its parent issue.

## Personas

### People who use Let's Spec

#### Mo — maintainer of a project that uses Let's Spec

- **Who**: a developer who plans with AI coding agents across several repositories
- **Goal**: the same planning rules in every repository, followed by the agents
- **Pain today**: each project keeps its own copy of the rules and the copies drift apart; agents jump to code before anyone has planned; Mo manages the agents by hand: chooses who does what, carries work between sessions and keeps track of it
- **Success looks like**: a change goes from idea to merged pull request with a plan and a second opinion, in every repository, without hand-fixing the tooling first; Mo hands over a goal and steers the team that delivers it, not each task

### People who build Let's Spec

#### Andrew — maintainer of Let's Spec

- **Who**: the person who writes the skills and the `lets` command, and releases them
- **Goal**: see the workflow fail on their own repository before a user does
- **Pain today**: a workflow tool is hard to test without running it for real on a project
- **Success looks like**: this repository plans every change with Let's Spec, and each release carries the fixes that found

> **Implication**: Andrew walks Mo's journey on this repository after every release. A stage that is partial for Mo is partial for Andrew too, so the maintainer feels each gap first.

## Journey Map

Stage status checked against the code on 2026-12-29.

### People who use Let's Spec

**Plan and build with agents** (Mo):

```
  Set it up ──► Set up the backlog ──► Shape ──► Build ──► Review ──► Merge ──► Update
      │               │                 │          │          │          │         │
   partial         partial           partial    partial   supported  supported supported
```

1. **Set it up** — install with Nix or mise, run `lets sync`, describe the project — partial: setup remains several documented steps run by hand; flow and skills mode live outside the project's config ([#65](https://github.com/sidereal-io/lets-spec/issues/65)).
2. **Set up the backlog** — create or check the repository's linked GitHub Project — partial: GitHub Project creation and field checks exist, but setup does not converge views, options and workflows ([#65](https://github.com/sidereal-io/lets-spec/issues/65)). GitHub setup through `lets backlog` ([#381](https://github.com/sidereal-io/lets-spec/issues/381)) and selection/checking for Beads ([#138](https://github.com/sidereal-io/lets-spec/issues/138)), Linear ([#140](https://github.com/sidereal-io/lets-spec/issues/140)) and Jira Cloud ([#142](https://github.com/sidereal-io/lets-spec/issues/142)) remain open.
3. **Shape** — turn an idea, bug or chore into GitHub issues with packets and dependencies — partial: GitHub shaping reads comments, folds accepted decisions into packets, and publishes and resumes discovery through `lets backlog`. Publishing and resuming discovery remains open for Beads ([#139](https://github.com/sidereal-io/lets-spec/issues/139)), Linear ([#141](https://github.com/sidereal-io/lets-spec/issues/141)) and Jira Cloud ([#144](https://github.com/sidereal-io/lets-spec/issues/144)); shaping a single Jira Cloud packet is also open ([#143](https://github.com/sidereal-io/lets-spec/issues/143)).
4. **Build** — select and claim a ready GitHub issue, then plan and build it through a pull request — partial: GitHub selection, claiming and OpenSpec handoff exist; packet checks detect unread comments and brainstorm can cite confirmed comment evidence. A test writer from another family writes a change's failing tests, or a bug's reproduction, before the code. The Beads ([#138](https://github.com/sidereal-io/lets-spec/issues/138)), Linear ([#140](https://github.com/sidereal-io/lets-spec/issues/140)) and Jira Cloud ([#142](https://github.com/sidereal-io/lets-spec/issues/142), [#274](https://github.com/sidereal-io/lets-spec/issues/274)) paths remain open. The journey *Deliver a goal with a team*, below, maps the run itself.
5. **Review** — plan and code reviews request a fresh session and prefer another family, using the models the resolver reports — supported: each review reads the author's model family from the branch's commits.
6. **Merge** — the user merges the pull request; archive is the last commit — supported.
7. **Update** — move the pin, sync and commit — supported.

**Deliver a goal with a team** (Mo):

```
  Steer the team ──► Hand over a goal ──► Form the team ──► Do the work ──► Follow and answer ──► Take the pull requests
        │                   │                   │                │                  │                       │
     partial            supported            partial          partial            partial                 partial
```

1. **Steer the team** — say in the lets config who may work on a goal, and how — partial: the config names the resolvers and ranks the models for each step, but cannot set the team's size, its roles or its limits ([#438](https://github.com/sidereal-io/lets-spec/issues/438)), and the operator cannot state a project's own check patterns ([#445](https://github.com/sidereal-io/lets-spec/issues/445)).
2. **Hand over a goal** — give `lets-go` an idea, an epic, a story, a bug or a chore, or nothing for the next ready issue — supported.
3. **Form the team** — the run decides what work the goal needs and who does it — partial: a loop gives out the work that is due, and the run prints who has each assignment. But every goal gets the same steps, with one session for each step. Open: one delegate for several steps of a small goal ([#440](https://github.com/sidereal-io/lets-spec/issues/440)), added work such as research or a second reviewer ([#441](https://github.com/sidereal-io/lets-spec/issues/441)), a named team pattern to start from for each kind of goal ([#451](https://github.com/sidereal-io/lets-spec/issues/451)), and a short list of rules that the run judges by ([#450](https://github.com/sidereal-io/lets-spec/issues/450)).
4. **Do the work** — the team plans, tests, builds and reviews — partial: an epic's stories run at the same time, in waves, but inside one story the steps run one at a time, and so do the tasks of a build ([#446](https://github.com/sidereal-io/lets-spec/issues/446)).
5. **Follow and answer** — see who works on what, and answer what the team cannot — partial: questions reach the user under the question mode, and a stopped run resumes from Git and GitHub, but progress is one line when a session starts and one line per finished step or story, and nothing records which delegate has which work ([#442](https://github.com/sidereal-io/lets-spec/issues/442)). A run's last report does not open with the goal, and does not give the evidence for each claim ([#450](https://github.com/sidereal-io/lets-spec/issues/450)). The team's messages are in local files, so the user can follow a run only in the session that started it ([#452](https://github.com/sidereal-io/lets-spec/issues/452)), and can answer only there ([#453](https://github.com/sidereal-io/lets-spec/issues/453)).
6. **Take the pull requests** — each change ends at a pull request ready for review, with the checks that fit it — partial: which reviews a change gets follows its flow's schema, not what the change touched ([#439](https://github.com/sidereal-io/lets-spec/issues/439), [#445](https://github.com/sidereal-io/lets-spec/issues/445)). A change to a user interface gets no screenshots in its pull request ([#454](https://github.com/sidereal-io/lets-spec/issues/454)).

### People who build Let's Spec

**Release and dogfood** (Andrew):

```
  Change ──► Release ──► Bump the pin here ──► Walk Mo's journey
     │          │               │                     │
 supported  supported        partial               partial
```

1. **Change** — plan, implement and check one issue on one branch and pull request — supported: one Node runner runs every test, journey tests run `lets` commands in sequence, and a test checks the fields a text reads from `lets backlog`.
2. **Release** — push a tag; the workflow builds and publishes the tarball — supported.
3. **Bump the pin here** — move `mise.toml` to the release and run `lets sync` — partial: done by hand after each release.
4. **Walk Mo's journey** — use the skills for this repository's own work — partial: see Mo's journey above.

## Backlog

Stories are GitHub issues: <https://github.com/sidereal-io/lets-spec/issues>.
