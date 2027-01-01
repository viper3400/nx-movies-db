---
description: Create a branch, commit the intended changes, push it, and open a pull request
---

Ship the current work in this repository. $ARGUMENTS

Follow this workflow:

1. Inspect `git status`, the current branch, staged and unstaged diffs, and the repository's contribution instructions.
2. Identify the exact changes intended for this delivery. If there are unrelated, ambiguous, or potentially user-owned changes mixed in, stop and ask which changes to ship. Never discard or overwrite changes.
3. If there are no changes to ship, stop and report that. Otherwise, run the relevant focused tests and checks for the changed projects. Fix failures caused by this work; report unrelated failures and do not ship until the user decides how to proceed.
4. Create a new descriptive branch from the repository's default branch, preserving the intended work. Do not reuse or overwrite an existing branch. If the current work cannot safely be moved to a new branch without disturbing other work, stop and ask.
5. Stage only the confirmed changes for this delivery. Review the staged diff, then create one concise, conventional commit whose message accurately describes the changes.
6. Push the new branch to `origin` with upstream tracking.
7. Open a pull request against the repository's default branch using `gh pr create`. Write a concise title and a body with a summary and the checks actually run. Use `$ARGUMENTS` as additional delivery context and honor any requested PR title or description.
8. If this delivery is associated with a GitHub issue, briefly check whether the change makes the issue complete or whether the issue should be rejected as invalid/out of scope. Close the issue only if that check supports closure, and include a concise explanation when closing it. If the change only partially addresses the issue or the outcome is unclear, leave it open and report why.
9. Report the branch, commit, PR URL, issue status (if applicable), and verification results. If any step fails, stop there and report what remains; do not claim the work shipped.
