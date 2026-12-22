# Documents under docs/ may be written in Spanish

The team and the course that receive them read Spanish, so the documents under `docs/` may be written in Spanish, and no other folder holds documents in Spanish. The project classifies them as product content, which ADR-0024 carves out of *Artifact* and has the project record as a product invariant (invariant 28). Commit messages, issues, pull requests, ADRs, specs, plans, code comments and test names stay in English (S20).

## Consequences

ADR-0024 defines product content as the text a product shows its users. A user manual fits that; a study guide or a risk register stretches it, so a strict reviewer may still hold S20 against them. The lasting fix belongs in the scaffold's definition of *Artifact*, which this project does not own.
