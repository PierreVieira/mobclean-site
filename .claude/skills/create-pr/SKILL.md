---
name: create-pr
description: "Open a pull request in the mobclean-site repository (mobclean.app): the three languages and the images in step, an AI review with its findings fixed, the local checks, title, description and label; then, when it can go live, add merge-when-green and fix what comes up until it merges. Use whenever asked to open, create or send a PR here."
---

# Create a pull request

Takes the change from the working tree to `main`: checks and reviews it, opens the pull request, then drives it until
`merge-when-green` merges it. **Merging publishes**: every commit on `main` deploys to mobclean.app (`docs/deploy.md`),
so step 8 first decides whether the change may go live.

## Steps

### 1. Gather context

Run these in parallel, from the checkout the task is in (its worktree, if it has one):

- `git status -s`, `git diff --stat` and `git branch --show-current`
- `git fetch -q origin`, then `git log --oneline origin/main..HEAD` and `git diff origin/main...HEAD --stat`
- `gh pr view --json number,state,url`, to see whether the branch already has a pull request

On `main`, create a branch first: `git switch -c <type>/<short-description>`, in lowercase with hyphens. A branch that
already exists keeps its name, `claude/…` ones included.

| Type | When | Label |
| --- | --- | --- |
| `feat` | Something new, or something that works better, for whoever uses it | `enhancement` |
| `fix` | Something that was wrong | `bug` |
| `docs` | Documentation or texts only | `documentation` |
| `refactor`, `test`, `build`, `ci`, `chore` | Nothing the user sees | none |

### 2. Keep the site in step

Look for what the change makes incomplete, and fix it in the same pull request:

| The change | Goes with |
| --- | --- |
| A text of a page | The same key in `strings/en.json`, `pt-BR.json` and `es.json`, each written for its reader |
| `static/legal/` | The three languages, with the same new `updated` date, and only the Markdown `docs/legal.md` lists |
| `src/cli.html` | What the released command does: the mobclean repository's `README.md` and `mobclean --help` |
| An event or what is measured | `docs/analytics.md`, and the privacy policy if it stops being true |
| How it builds or deploys | `docs/deploy.md` |

- **The look of the home page changed:** run `npm run readme-hero` and commit the two images of `docs/images/`.
- **The title or the look of the shared card changed:** run `npm run social` and commit `static/social/` and the touch
  icon.
- **A legal text changed:** the mobclean repository carries a copy (`internal/legal/texts`). Say in the description that
  it has to be copied there, and tell the user.

### 3. Write the description

Write it before the review: the reviewers don't see this conversation. In English, short:

- What changes for who visits the site, in which pages, and any decision a reviewer could take for a mistake
- What ran and its result, and what was **not** checked (a real phone, a screen reader…)
- What has to happen before merging, if anything (step 8)

No list of files and no line by line account.

### 4. Review the change

Skip it, saying so in one line, when the user asked to or when only Markdown and images changed. The legal texts
(`static/legal/`) are Markdown too, but they are part of the site: they always get the review.

Run `git add -N` on the new files, so the diff has them. Then run the `pre-pr-review` skill, on every commit ahead of
`origin/main` plus the uncommitted changes:

```bash
ai-review --provider antigravity --fallback claude --effort high --base origin/main
```

Both come from [Quartel-Enterprise/ai-review](https://github.com/Quartel-Enterprise/ai-review), installed on the
maintainer's Mac. Without them, use the `code-review` skill, which Claude Code has built in. Fix every finding, small
ones included, after checking it against the code: one that is wrong stays as it is. Then tell the user what was fixed,
and what wasn't and why, and update the description if the behavior changed.

### 5. Run the checks

Skip it when the branch only touches `README.md`, `docs/`, `.claude/` or `.github/`. The legal texts are Markdown too, but
they are part of the site: they always get the checks. In a new worktree, run `npm ci` first.

```bash
npm test && npm run test:html && npm run test:e2e
```

`test:e2e` runs Chromium and WebKit; Firefox runs only in CI. It uses whatever already answers on port 8787, which may be
another worktree's `npm run dev`: check with `lsof -nP -iTCP:8787 -sTCP:LISTEN` first, and if one is there that isn't this
worktree's, ask the user before stopping it. Never push with a check failing.

For a change to a workflow (`.github/workflows/`), run `actionlint <file>`. One that runs on pull requests and is new or
renamed also goes in the `workflow_run` list of `merge-when-green.yml`.

### 6. Commit and push

Stage the files of this change by name, after looking at `git status -s`: another session may have left files in a shared
checkout. Then commit, and push with `git push -u origin HEAD`. The message is the title of step 7, plus a body when
the why isn't obvious.

Never force push, and never rewrite commits that are already on `origin`.

### 7. Create the pull request

If the branch already has an open pull request, don't create another: update its body with `gh pr edit --body-file` if
the description changed, and go on to step 8 with it. Otherwise, with the description of step 3 in a file outside the
repository:

```bash
gh pr create --base main --assignee @me --title "<title>" --body-file <file> --label "<label>"
```

The title is `<type>: <what it does>`: `feat: serve llms.txt and the pages as Markdown for AI agents`. It becomes the
commit on `main`. Leave `--label` out for a type with no label.

### 8. Merge when green and auto fix

Skip this step when the user said not to merge ("só abre o PR"): give them the address and stop.

**Don't add the label, and ask the user when to publish**, when the change:

- describes something of mobclean that isn't released yet (`gh release list -R PierreVieira/mobclean`)
- changes the privacy policy or the terms (`static/legal/`)
- turns `RELEASED` on in `scripts/build.mjs` (`docs/deploy.md` has the order of that day)

Anything else may go live as soon as it is green. A branch that only touches the paths `docs/deploy.md` lists as excluded
deploys nothing.

Otherwise, from here on the pull request is this session's to drive until it merges, without asking:

```bash
gh pr edit <number> --add-label merge-when-green
```

The `merge-when-green` workflow squash merges it once every check on its head commit has passed and every review
conversation is resolved, the checks of the fix commit `ai-review` may push included
([docs/ci.md](../../../docs/ci.md#merge-when-green)). It is this project's merge, not GitHub's: don't use
`set_auto_merge` or `gh pr merge --auto`.

- **The label doesn't exist:** `gh label create merge-when-green --color 0e8a16 --description "Squash merge once every
  check passes and every conversation is resolved"`.
- **`gh secret list` works and doesn't show `MERGE_WHEN_GREEN_TOKEN`:** the label would only fail the workflow. Leave it
  out, tell the user the secret is missing (`docs/ci.md` says how to create it), and merge directly as below. When the
  command itself fails (it needs admin rights), nothing is known: add the label, and outcome 2 shows a missing token.

Then wait without blocking the turn, and tell the user the label and the wait are on:

- **With the `ccd_pr` tools** (the Claude desktop app): call `get_status`, `bind_pr` if it doesn't report this pull
  request, then `set_monitor` with `auto_fix: true`. Asking for this skill is asking for that switch. The app wakes the
  session with a `<ci-monitor-event>` on a failed check, a conflict or a new comment, but not on a merge, a close, or a
  cancelled or stuck check, so also run the loop below with `autofix=1`. If the app refuses the switch, tell the user
  they can turn it on from the pull request's bar, and run the loop with `autofix=0`.
- **With `subscribe_pr_activity`** (a cloud session): call it and end the turn. Its events wake the session.
- **With neither:** run the loop with `autofix=0`.

Run the loop with the Bash tool's `run_in_background`, which calls you back when it exits:

```bash
pr=<number>
autofix=0 # 1 while the app's Auto-fix reports the checks and the label's removal
for _ in $(seq 120); do
  # A failed read (network, rate limit) is no answer: keep waiting.
  case $(gh pr view "$pr" --json state,labels -q '.state + " " + ([.labels[].name] | join(","))' || echo ERROR) in
    MERGED*) exit 0 ;;
    CLOSED*) exit 1 ;;
    ERROR | *merge-when-green*) ;;
    *) [ "$autofix" = 1 ] || exit 3 ;;
  esac
  # A cancelled merge-when-green run was only replaced by a newer one.
  if [ "$autofix" = 0 ] && gh pr checks "$pr" --json workflow,bucket -q '.[]
    | select((.workflow == "merge-when-green" and .bucket == "cancel") | not) | .bucket' 2>/dev/null \
    | grep -qxE 'fail|cancel'; then exit 2; fi
  sleep 60
done
exit 4
```

#### When something needs a fix

Pull first (`git pull --ff-only`: `ai-review` may have pushed its fix commit), fix, run the checks of step 5 for what the
fix touches, commit, push, and wait again as above. Never skip, disable or loosen a test or a check to get it green.

Push once per round, since a push starts every check again. Before fixing what woke the session, look at everything the
pull request is waiting on (`gh pr checks <number>`, `gh pr view <number> --json mergeable`, the open conversations) and
put it all in the same push.

- **0, merged:** go to step 9.
- **1, closed without merging:** tell the user and stop.
- **2, a check failed or was cancelled:** read its log (`gh run view <run> --log-failed`).
  - The branch's fault: reproduce it, fix it. The label stays, so the green checks of the fix merge it.
  - The runner's or the network's: `gh run rerun <run> --failed`, once, and wait again.
  - `merge-when-green` itself: only an error that names `MERGE_WHEN_GREEN_TOKEN` is a missing or expired token. Then take
    the label off, tell the user, and merge directly as below. When GitHub refused the merge, the label is off and a
    comment says why: outcome 3. Anything else: `gh run rerun <run> --failed`, once, and wait again.
  - Can't be reproduced, or the same check still fails after two fixes: report it and stop, with the label on.
- **3, the label was removed:** the workflow says why in the last comment (`gh pr view <number> --comments`).
  - **Unresolved conversations**, usually `ai-review`'s findings. List them:

    ```bash
    gh api graphql -F pr=<number> -F owner='{owner}' -F repo='{repo}' -f query='
      query($owner: String!, $repo: String!, $pr: Int!) {
        repository(owner: $owner, name: $repo) {
          pullRequest(number: $pr) {
            reviewThreads(first: 100) {
              nodes { id isResolved path comments(first: 1) { nodes { databaseId body } } }
            }
          }
        }
      }' -q '.data.repository.pullRequest.reviewThreads.nodes[] | select(.isResolved | not)
        | {id, path, comment: .comments.nodes[0].databaseId, body: .comments.nodes[0].body}'
    ```

    Check each one against the code, then fix it, or reply with why the code stays as it is
    (`gh api repos/{owner}/{repo}/pulls/<number>/comments/<comment>/replies -f body=…`). After the push, resolve each one
    and add the label again, even when nothing was pushed:

    ```bash
    gh api graphql -f id=<id> -f query='
      mutation($id: ID!) { resolveReviewThread(input: {threadId: $id}) { thread { isResolved } } }'
    ```

    Show the user what was fixed and what was answered. One exception: a finding about the legal texts or about what the
    site measures, answered instead of fixed, stays open until the user agrees with the reply.
  - **A conflict with `main`:** as below, then add the label again.
  - **GitHub refused the merge for another reason:** tell the user what the comment says and stop. When it names the
    `workflow` scope, the token lacks the Workflows permission, which only the user can give.
  - **No such comment:** someone took the label off by hand. Tell the user and stop.
- **4, still open after two hours:** on `CONFLICTING`, solve the conflict as below. On a cancelled check, re-run it once.
  Otherwise report what is pending and stop, with the label on.

**A conflict with `main`:** GitHub starts no check while there is one. Merge `origin/main` into the branch (a merge
commit, never a rebase), keep what both sides meant, and push. The images of `docs/images/` and
`static/social/` can't be merged: take `main`'s, finish the merge, and draw them again.

Ask the user only when a fix needs a choice nobody wrote down yet, and fix the rest meanwhile.

#### Merging directly

When the user asked to merge right away, or the token is missing. Wait for every check, `review` included, since it may
push a fix commit:

```bash
gh pr checks <number> --watch --interval 15
```

If the head moved meanwhile, watch again. Then answer or fix every open conversation, as in outcome 3, and merge the
commit the checks ran on:

```bash
gh pr merge <number> --squash --match-head-commit <sha>
```

Never use `--admin`. If GitHub refuses, tell the user why and stop.

### 9. After the merge

1. Turn Auto-fix off (`set_monitor` with `auto_fix: false`), if it was on.
2. Check that it merged: `gh pr view <number> --json state` says `MERGED`.
3. Delete the branch on GitHub if it is still there:
   `git ls-remote --exit-code --heads origin <branch> > /dev/null && git push origin --delete <branch>`.
4. In the main checkout, with nothing uncommitted: `git switch main && git pull --ff-only && git branch -D <branch>`. A
   squash merge never looks merged to git, hence `-D`, only after point 2. In a worktree, leave the worktree and its
   branch, and tell the user it can go: the session may still be in it.
5. Unless it deploys nothing, check that it went live: the `Workers Builds: mobclean-site` check of the commit on `main`
   passed, and the change shows on https://mobclean.app. If the deploy failed, read why and tell the user.
6. Say what is left in other places: the copy of the legal texts in the mobclean repository.
