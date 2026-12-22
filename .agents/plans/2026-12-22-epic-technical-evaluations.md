# Plan: Epic — technical evaluations

> Status: **draft**
> Created: 2026-12-22
> Issue: #60
> Integration branch: epic/60-technical-evaluations

## Goal
Build iteration D of the governing document (RF21–RF25, CU-21 to CU-25), from
`.agents/specs/2026-12-21-iteration-2-evaluations.md`: a bank of tests, assigning one to a branch, taking it against the
server's clock, correcting it, and feeding its result to the analytics.

## Children & Waves

| Wave | Issue | Branch | Title | Status |
|------|-------|--------|-------|--------|
| 1 | #61 | `61-bank-of-test-templates` | feat: keep a bank of test templates | pending |
| 2 | #62 | `62-assign-an-evaluation` | feat: assign a technical evaluation to a branch | pending |
| 3 | #63 | `63-expire-and-remind` | feat: expire and remind technical evaluations | pending |
| 4 | #64 | `64-take-a-timed-test` | feat: take a timed test | pending |
| 5 | #65 | `65-correct-and-issue-the-verdict` | feat: correct code answers and issue the verdict | pending |
| 6 | #66 | `66-result-by-technology` | feat: show an evaluation's result by technology | pending |
| 7 | #67 | `67-measured-results-in-the-analytics` | feat: feed the analytics with measured results | pending |
| 8 | #68 | `68-seed-and-document` | docs: seed and document the technical evaluations | pending |

## Dependency Edges

```
62 -> 61
63 -> 62
64 -> 63
65 -> 64
66 -> 65
67 -> 66
68 -> 67
```
