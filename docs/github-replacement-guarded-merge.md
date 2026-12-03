# GitHub replacement: guarded merge rollout

This DEV change broadens reviewed merge sources from `nyx/*` to eligible same-repository working branches. It does not relax the destination lock: `main`, `master`, repository default, and other protected destinations remain manual-only. Both NYX `pulls:write` and `contents:write` grants are required; the REST merge call uses a repository-scoped Contents-write token. A final PR/base/default-branch check and post-merge PR readback are mandatory. If a response or readback is uncertain, inspect the existing PR before retrying; never repeat an unknown merge.

GitHub's merge API accepts an expected head SHA, not an atomic expected base SHA. Provider-side protection with no app bypass is required for a hard production lock against concurrent retargeting. The application guard complements, not replaces, those rules.

Existing source on DEV already registers tree listing, bounded search of explicit paths, PR changed files/discussion, bounded file ranges, CI logs/artifacts and atomic multi-file commits. Verify these tools on deployed DEV, refresh ChatGPT's tool inventory if necessary, and run scoped positive/negative acceptance tests before removing the native connector. Keep production parity a separate tested promotion. CI reruns and review/comment mutations require a separate provider-grant and workflow-risk review (a rerun can execute deployment code); do not introduce general Actions-write or approval-as-user bypasses.

Release PRs to default/master must remain manual: user reviews and merges through GitHub. No automated merge, branch-protection change, or production deployment is authorized by this change.
