# Chat and backups stay although the spec leaves them out

The governing spec excludes direct communication with recruiters from the scope (§3, §3.2) and never
mentions backups, yet the code has a chat per Application and a backup and restore module. Both
stay, on purpose, as an exception to ADR-0101: the chat becomes useful once every Application has a
responsible Recruiter, and removing working features would gain only a closer match with the
document. In return neither is exempt from the product's own rules: each endpoint carries its Accion
(invariant 10), chat attachments are served only to the two parties of the Application, and backups
belong to the Administrador alone. That last rule is about the default grants: no other role is
given a backup Accion, and, as with every Accion, an Administrador can still grant one in the matrix.

Backups need two exceptions to those rules, because a restore is not possible without them:

- **A restore deletes Sesiones** (invariant 14). It replaces the content of every table, and
  `sesiones` references `usuarios`.
- **A backup file carries `passwordHash`** (invariant 3). Without it nobody could sign in after a
  restore. The file stays on the API's own disk, in a folder named `backups`, which git ignores, or
  outside the repository, and no endpoint returns its content.

The chat contradicts §3.2 until the document is amended; the spec of iteration 1 lists it among the
errata.
