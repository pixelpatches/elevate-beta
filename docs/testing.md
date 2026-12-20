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
