# Testing on staging

## Start first-run Setup again

Staging only. This wipes one login's household (accounts, targets,
entries, everything in it) so the next sign-in starts Setup from the
welcome screen. The login itself stays. Nothing in the app can do this, so
prod data can't be wiped by accident.

1. Copy [scripts/staging/reset-household.sql](../scripts/staging/reset-household.sql)
   (on GitHub, the copy button sits at the top right of the file).
2. In Supabase, open the **staging** project (check the name: never prod),
   then **SQL Editor → New query**.
3. Paste it, and put the login's email between the quotes on both lines.
4. Click **Run**, then reload Elevate.

Tip: save it in the SQL Editor (**Save** → name it "Reset household") so
next time it's one click away, with your email already filled in.

Want to keep your own data? Use a second login instead: in the staging
project, **Authentication → Users → Add user**. It gets its own household
the first time it signs in.

## Reporting what you find: tickets

Every change request found while testing becomes a GitHub issue, so
nothing gets lost and every fix can be traced back to what you saw.

**Two ways to file one**

- **Tell Claude in project chat.** Say what you saw in your own words (a
  screenshot helps). Claude files it as a labeled issue and replies with
  the link.
- **File it yourself:** [New issue](https://github.com/pixelpatches/elevate-beta/issues/new/choose),
  then pick a form.

**Pick the form by what it is**

| Form | Label | Use it when |
|---|---|---|
| Bug | `bug` | Something is broken, wrong, or behaves oddly |
| Wording or copy | `copy` | A word, label or message reads wrong or off-tone |
| Design tweak | `design` | Spacing, color, motion or layout feels off, or it's hard to tap or read |
| New idea | `idea` | Something Elevate doesn't do yet |

Every form asks the same four things, and only the first is a must:

1. **What you did or saw**
2. **What you expected**
3. **What happened instead** (screenshot welcome)
4. **Device and browser**

**Priority** is a second label. Each form has an optional "How much does it
get in the way?" question to help pick it; Claude adds the label when
filing.

| Label | Means |
|---|---|
| `priority: high` | Blocks testing or gets money wrong. Fix first |
| `priority: medium` | Annoying, but you can carry on |
| `priority: low` | Small polish, whenever there's room |

**For Claude, filing from chat:** create the issue through the API with the
form's title prefix (`Bug:`, `Copy:`, `Design:`, `Idea:`), its type label,
a priority label when the priority is clear, and a body that uses the
form's headings (`### What you did or saw`, `### What you expected`,
`### What happened instead`, `### Device and browser`). Write
`_No response_` under a heading the report doesn't cover; don't guess.
Reply in chat with the issue link.

**Fixing a ticket:** the pull request says `Fixes #N` in its description
(one line per ticket it closes). GitHub links the two, and the issue
closes by itself when the PR merges into the repo's default branch. That
is `staging` once the shared Terraform workspace is applied (it is `main`
until then, so issues stay open until the promotion PR merges). A closed
ticket then means the fix is on staging, ready for you to check, not yet in prod.
