# Command: review-plan

Review a plan before anything implements it, on two axes — **Code** (does the proposed code fit
this repository as it is, and follow its standards?) and **Business** (does the plan serve its
goal, and respect the product's domain?). Present both side by side under one **gate line**, then
loop **rework rounds** until the user approves. This is the canonical plan review: a command that
needs one runs this procedure rather than duplicating it. The two axis briefs are in
`.agents/skills/code-and-business-review/SKILL.md`.

This command reads, reviews and reworks plan text. It never commits, never pushes, and never
**writes** to GitHub — it does *read* the issue or epic it was asked to review. In local mode
(`USE_GITHUB=false`) that is a plan file under `.agents/plans/`, read from disk: no GitHub call
and no remote git command at all.

`$ARGUMENTS` is the **target**.

## Targets (`$ARGUMENTS`)

| Target | Resolves to |
|--------|-------------|
| a path to an existing file | that plan file (an `.agents/plans/` file or a draft) |
| `#<n>` or `<n>` (GitHub mode) | issue `<n>`. Its body is fetched with `gh issue view <n> --repo <owner>/<repo> --json body -q .body` into `.worktrees/.plan-drafts/issue-<n>/plan.md` — **never** with `mcp__github__issue_read`, which strips `<...>` placeholders |
| `local-<n>` (local mode) | the file `sh .agents/scripts/local-issues.sh find local-<n>` prints, used in place; nothing is copied |
| an **epic** — on GitHub an issue whose body carries a ` ```waves ` block, locally a plan whose header carries `> Integration branch:` | the epic and every child, reviewed as **one breakdown**. GitHub children come from the epic's task list and are fetched like an issue. Local children are the plans whose header reads `> Epic: #local-<n>` |

- The epic row wins over the others: whichever form names it, an epic is reviewed as a
  breakdown.
- A target from the other backend — `local-<n>` in GitHub mode, `#<n>` or `<n>` in local mode —
  is refused, naming the active mode.
- A `.agents/specs/` file is a design spec, not a plan: refuse it.
- An empty `$ARGUMENTS` asks the user for a target and stops.

## User-invocable only

This command must never run inside a headless parallel-runner child
(`.agents/scripts/run-parallel-issues.sh`). Its gate ends in a human decision: with nobody
there the run either hangs waiting or the agent approves its own work — exactly the
independence the gate exists to enforce. This is the same boundary `design-interrogation.md`
draws around `/grill` and `supervise-epic.md` draws around itself. It holds just as much for a
command that runs this procedure.

| Agent | Enforcement |
|-------|-------------|
| Claude Code | `disable-model-invocation: true` in `.claude/commands/review-plan.md` — user-invoked only |
| OpenCode | No equivalent frontmatter field; this paragraph is the enforcement — never dispatch `/review-plan` from inside a headless run |

## Context injected by the wrapper

- **Harness mode** — the injected `sh .agents/scripts/harness-mode.sh` output, two lines. The
  first is `Mode: github`, `Mode: local`, or `Mode: refused`.
  - `Mode: refused` — print the second line (`Reason: …`) verbatim and **stop**: resolve
    nothing, write nothing, call no tool. The reason names the fix (a rename of
    `.agents/parallel.config`, or a `USE_GITHUB` value other than `true`/`false`).
  - `Mode: github` — the second line is the **repository remote URL** (`Remote: <url>`); parse
    `owner`/`repo` from it (HTTPS or SSH). If it reads `Remote: (none)` and the target is an
    issue or an epic, stop and say there is no `origin` to resolve the repository from.
  - `Mode: local` — `USE_GITHUB=false` (`.agents/rules/local-mode.md`). The second line is
    ignored. For the whole run: no `mcp__github__*` tool, no `gh`, and no remote git command
    (`fetch`, `pull`, `push`, `ls-remote`).
  - **State the mode** (`Mode: github` or `Mode: local`) before this command writes anything.
- **Current branch** — the injected `git rev-parse --abbrev-ref HEAD` output. Context only: the
  target, never the branch, decides what is reviewed.

## When another command runs this procedure

A command that drafts a plan runs the procedure below on it. Instead of `$ARGUMENTS`, the caller
passes:

- **(a) the plan text**, as one or more paths already on disk. Two or more paths are one
  breakdown.
- **(b) the source**: a settled spec path, the requirement it wrote to
  `.worktrees/.plan-drafts/<slug>/requirement.md`, or none.
- **(c) the `<slug>`** that names the report.

The caller checks for `skip plan-review` **itself**, before running anything, and states a skip
in its own final report. A caller whose wrapper injects no harness mode runs
`sh .agents/scripts/harness-mode.sh` itself and handles its two lines as above.

The procedure ends by returning the human's decision. On **approve** the caller continues; on
anything else it stops and creates nothing.

---

## Instructions

### 1 — Resolve the target and its sources

Under a caller the plans, the source and the slug are already given: go straight to printing
them.

- Resolve the target per the table above. A GitHub body is fetched to its path first:

  ```sh
  mkdir -p .worktrees/.plan-drafts/issue-<n>
  gh issue view <n> --repo <owner>/<repo> --json body -q .body > .worktrees/.plan-drafts/issue-<n>/plan.md
  ```

- Find the **source**: an `.agents/specs/*.md` file the plan or the epic names, else none.
- Compute `<slug>`, which names the report. For an epic it is the epic's slug: its title without
  the `epic:` prefix, in kebab case (on GitHub,
  `gh issue view <n> --repo <owner>/<repo> --json title -q .title`; locally, the plan's H1).
  Otherwise it is `issue-<n>` or `local-<n>` for a target given by ID, and the plan file's stem
  for one given by path.
- **Print the mode, the target, each plan path and the source** before anything expensive runs.

### 2 — Materialize the sources

Every source each axis needs must be **on disk before its prompt is written**.

```sh
mkdir -p .worktrees
sh .agents/scripts/build-corpus-pack.sh .worktrees/.corpus-pack.md
```

- **Corpus pack** (ADR-0013) — the complete standards sources, for the **Code** dispatch only,
  never the Business one.
- **Plan text** — write every fetched body to disk, as the Targets table says. A plan that is
  already a file is named by its path.
- **Source** — the spec file, or the caller's requirement file, by path.
- **Product vocabulary, product invariants and ADRs** — already on disk:
  `.agents/ubiquitous-language.md`, `.agents/ubiquitous-language-invariants.md` and
  `.agents/adr/`.
- **Evidence contract and recipe** — already on disk: `.agents/rules/evidence.md` and
  `.agents/evidence-recipe.md`, for the **Business** dispatch.

**Guard:** with no plan text — no file, or an empty one — stop and say so. Do not dispatch
reviewers against nothing.

### 3 — Dispatch one reviewer process per axis

```sh
sh .agents/scripts/run-review-agent.sh "<Code prompt>"       # dispatch A
sh .agents/scripts/run-review-agent.sh "<Business prompt>"   # dispatch B
```

Issue **both calls in a single message** so they run concurrently (ADR-0014). Each is an
independent process with its own wall-clock cap, and each one's stdout **is** that axis's report.
The script resolves `REVIEW_AGENT_EXEC_CMD`, falling back to `AGENT_EXEC_CMD` when empty — never
to "skip the review". The reviewer runs outside this session so that it is not the context that
wrote the plan, and may be a different model (ADR-0012).

Each prompt states:

- its axis, and that it is one of two processes working alone: it dispatches no sub-agents and
  reports nothing about the other axis;
- that its brief is in `.agents/skills/code-and-business-review/SKILL.md`, under single-axis
  invocation — the axis's own section, and the hard-violation vs judgement-call split under
  Severity;
- its exact source paths:
  - **Code** — the corpus pack, the plan paths, and the repository files the plan names;
  - **Business** — the plan paths, the spec or requirement path (or that there is none), the two
    product files, `.agents/adr/`, `.agents/rules/evidence.md` and `.agents/evidence-recipe.md`;
- for a breakdown, that the plan paths are one breakdown, and which of them is the epic;
- that every source it needs is already on disk: no GitHub tools, and no searching for sources
  it was not given;
- that the run is non-interactive: it never stops to ask;
- that its **entire final message is the report**, under 400 words, with no leading heading.

Build each prompt from **paths and refs only**, never from the planning agent's own account of
its plan — that account is the contamination a fresh reviewer exists to avoid.

#### Handling the outcome

| Exit | Meaning | What to do |
|------|---------|------------|
| `0` | report on stdout | use it |
| `124` | exceeded `REVIEW_TIMEOUT` and was killed | report that axis as **timed out**, say so at the gate, and offer to re-run it with a larger `REVIEW_TIMEOUT`. Never present a timed-out axis as a pass |
| `3` / `4` | no reviewer configured / CLI not on `PATH` | fall back (below) |
| `5` | the harness config was refused | relay its stderr verbatim (it names the fix) and stop the review. Do **not** fall back: the fix is the user's, and an in-session review would only hide it |
| other | the reviewer failed | surface its stderr; treat the axis as unreviewed, not as a pass |

One axis can fail while the other returns a full report. Present what you have and name what you
do not.

**Fallback.** On exit `3` or `4`, say so plainly and run the skill's **whole-skill invocation**
in this session instead: fresh sub-agents, handed the same paths. Announce it as the weaker
check — a same-model reviewer shares the author's blind spots. Skipping the review is not an
option.

### 4 — Present the gate

- Print the two axis reports under `## Code` and `## Business`, verbatim, side by side. **Never
  merge or rerank them** (S3).
- Below them print the **gate line**, exactly one line:

  ```
  **Gate:** N hard violation(s), M judgement call(s).
  ```

  A count is not a rerank. There is no combined verdict, by design.
- Name any axis that did not report: the count covers only what did.
- If `N > 0`, **pre-select rework** and list each hard violation's reason. A **judgement call**
  pre-selects nothing — the user weighs it.
- Ask for an explicit **approve** or **rework**, and wait for the answer. On rework, ask for
  written feedback; it may be left blank, in which case the two reports alone are the feedback.

### 5 — Rework loop

Record the round (step 6) before changing anything.

- **You** do the rework — the session's own agent — from the written feedback (if any) plus both
  reports.
- Edit the plan text **in place**, whether it is a draft or an `.agents/plans/` file. In a local
  issue, every header line and every appended record stays verbatim, and no plan file is deleted,
  renamed or renumbered.
- **A published GitHub issue is never edited from here.** Record the decision, point the user at
  `/update-issue`, and go to step 7. Running `/review-plan` on the corrected issue reviews it
  again.
- After each round, **go back to step 2** to re-materialize what changed, then to step 3 for
  fresh dispatches, and re-present the gate. A rework can break what the previous round passed.
- There is **no round cap**: the human present ends the loop.

### 6 — Write the report

- **Path:** `.worktrees/<slug>.plan-review.md`. The directory is already gitignored.
- **This command writes the file**, not the skill, which stays read-only.
- **Append** one `## Round N` section per review pass, as soon as the user decides, so the
  decision travels with the findings that produced it. Never overwrite (ADR-0011): N is one more
  than the last round already in the file, else **1**.

  ```markdown
  ## Round N

  **Gate:** N hard violation(s), M judgement call(s).

  ### Code
  <the Code report, verbatim>

  ### Business
  <the Business report, verbatim>

  **Decision:** approve | rework — <written feedback, or "no written feedback">
  ```

- An axis that did not report gets a line saying so, and why, in place of its report.
- On the first write, precede the sections with a header:

  ```markdown
  # Plan review — <slug>

  > Target: <the target>
  > Plans: <the plan paths>
  > Source: <the spec path, the requirement path, or "none">
  > Reviewer: `<the REVIEW_AGENT_EXEC_CMD used, or "in-session sub-agents (fallback)">`
  ```

The report is an artifact, never state: nothing reads it back to decide anything (S12).

### 7 — Close out

Report the path of the report and the final decision. Under a caller, return the decision to it.

---

## Rules

- **The two axes are never merged or reranked.** The gate line is a count, never a verdict.
- **A hard violation pre-selects rework; a judgement call never does.** Either way the human
  decides.
- **The reviewer is a fresh context that did not write the plan**, handed paths and refs only.
- **One dispatch per axis, run concurrently, under `REVIEW_AGENT_EXEC_CMD`** (ADR-0012,
  ADR-0014). In-session sub-agents are the stated fallback, never the default.
- **Every source arrives by path, pre-materialized.**
- **A timed-out or failed axis is never presented as a pass.** Say which axis did not report.
- **The report appends, never overwrites** — one `## Round N` per pass.
- **No round cap.** The human present ends the loop.
- **Never write to GitHub and never commit.** In local mode nothing touches GitHub or the remote.
- **State the mode first.** On `Mode: refused`, stop before step 1.
- **Never run inside a headless parallel-runner child** — see User-invocable only, above.
- **It reviews plans** — never a diff (that is `/review-branch`), and never the design spec.
