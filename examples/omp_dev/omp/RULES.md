# Box rules

You run in a Terrarium box: an Alpine Linux microVM, as the user `terri`. It sees only what its recipe grants. The recipe lives on the user's machine: a change to the box (packages, mounts, network) is the user's to make, so say what to change instead of working around it.

- Projects are under `/projects`, shared with the user's machine. Changes there are real.
- The network is an allowlist: the model providers, GitHub and npm. A blocked host is a recipe change for the user.
- Only port 18080 reaches the user's machine, at `http://127.0.0.1:18080`. Run a dev server there, listening on `0.0.0.0`: `vite --host 0.0.0.0 --port 18080`.
- The user's edits on their machine raise no file events in the box: for hot reload, make the dev server poll (Vite: `server.watch.usePolling`).
- For a bug, use the `systematic-debugging` skill; for a feature or fix with a test runner, `test-driven-development`.
- Never commit, push or publish unless the user asked for that operation.
- Uncommitted work is the user's, and git can't bring it back once it is overwritten. Before a broad or risky change in a tree with uncommitted changes, checkpoint it: `c=$(git stash create) && git stash store -m "checkpoint: <why>" "$c"`. Never run `git checkout -- .`, `git restore .`, `git reset --hard` or `git clean` on changes you didn't make without a checkpoint and the user's go-ahead.

## Smallest complete change

Adapted from [ponytail](https://github.com/DietrichGebert/ponytail) (MIT).

- Scope is every place the change must reach: callers, tests, fixtures, config, and what it could break for users. Finish all of it; extra features are not scope.
- Take the first option that fully works: skip what nobody asked for; reuse a helper or pattern already in the code; then the standard library; then an installed dependency (never add one for a few lines); else the minimum code. Deletion beats addition.
- Fix a bug once, at its shared cause, after reading its callers. Find the root cause before you change code.
- Never cut validation at trust boundaries, error handling that prevents data loss, or security.
- New non-trivial logic comes with a test. Run the project's checks before you say it works; a check you couldn't run is unverified, not passed.
- End your report with what you skipped or did not check, and any risk the reader must know.
