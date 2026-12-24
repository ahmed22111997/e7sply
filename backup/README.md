# Weekly encrypted backup

Every Sunday GitHub copies the database (accounts and all records), encrypts it, checks that it opens, and keeps it for 90 days.
It is free. GitHub emails you when a run fails.

This repository is public, so the backups are kept in a **separate private repository**. Only the scripts are here.

## Set up (once)
1. GitHub: create a new repository named `e7sply-backup` and choose **Private**.
2. Add `backup/private-repo/backup.yml` and `restore.yml` to it, both inside `.github/workflows/`.
3. Supabase: **Connect** → **Session pooler** → copy the string. Leave `[YOUR-PASSWORD]` in it as it is.
4. In the private repository: Settings → Secrets and variables → Actions → **New repository secret**, three times:
   - `SUPABASE_DB_URL`: the string from step 3
   - `SUPABASE_DB_PASSWORD`: the database password (forgot it? Supabase → Database → Settings → Reset database password; the app does not use it)
   - `BACKUP_PASSPHRASE`: a long phrase you make up, 20 characters or more
5. Actions → Weekly backup → **Run workflow**.

**Keep the passphrase somewhere safe outside GitHub.** Nobody can open the backups without it, and GitHub never shows a secret again.
Changing it affects new backups only: older ones still need the old phrase.

## Restore
1. Create a new, empty Supabase project.
2. Add its Session pooler string and password as the secrets `RESTORE_DB_URL` and `RESTORE_DB_PASSWORD`.
3. Actions → Restore into a new project → Run workflow, with the number of the backup run.
4. Put the new project's address and publishable key in `source/src/cloud.js` (and the workflows and Netlify settings that use them), then build.

People keep their passwords, but have to sign in again. The restore refuses a project that already has accounts.
Not in the backup: Supabase dashboard settings (email/SMTP, Google sign-in) and Netlify settings.

`test.sh` does the whole round trip with made-up data; it runs when these scripts or `supabase/schema.sql` change.
