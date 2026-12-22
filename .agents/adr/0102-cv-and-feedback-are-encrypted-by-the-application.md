# CV and feedback are encrypted by the application

The spec requires CVs and feedback to be stored encrypted (§8, GDPR). The API encrypts a CV file,
its cover letter and the free text of a Feedback before writing them, with a key read from its
environment, instead of relying on the database or the disk: the data then stays unreadable in a
database dump and in the project's own JSON backups, which disk encryption and `pgcrypto` with a
key passed in SQL do not guarantee.

## Consequences

- **Losing the key loses the data.** Neither the rows nor any backup taken with that key can be
  read again. The API refuses to start without one rather than fall back to plain text.
- Feedback scores and missing skills stay in clear, because analytics reads them.
- The observations of a CorreccionManual are encrypted too: they are a written opinion about a person,
  like a Feedback. The candidate's answers and every score of an evaluation stay in clear.
- Encrypted columns cannot be searched or filtered in SQL.
