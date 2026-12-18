# Safely copy the existing Globe Roam database to hosted PostgreSQL

This procedure preserves the complete PostgreSQL database: schema, migration history, IDs,
relationships, password hashes, admin role, stories, saved destinations, reviews, reports,
contact messages, settings, audit records, destination data, and session rows.

## Safety rules

- Do not delete, reset, or modify the local `globeroam` database.
- Keep the backup file in a safe place. It contains private user data and password hashes.
- Create a brand-new, empty hosted database for the restore. Do not restore over a database
  that already contains data.
- Do not run `pg_restore --clean` or `pg_restore --create` for this procedure.
- Use the provider's **direct/unpooled** connection for backup/restore and migrations. Use its
  **pooled** connection for the Vercel runtime.
- Never send database URLs, passwords, or the backup file through chat or commit them to Git.

## 1. Back up the local database (Windows PowerShell)

Open PowerShell in the project folder (`globe-roam`). Confirm PostgreSQL's command-line tools
are installed (`pg_dump --version`). Then run:

```powershell
New-Item -ItemType Directory -Force .\private-backups | Out-Null
pg_dump --host=localhost --port=5432 --username=globeroam --dbname=globeroam --format=custom --no-owner --no-acl --file=.\private-backups\globeroam-before-hosting.dump --password
```

PostgreSQL prompts for the local `globeroam` password. The password is not part of the command.
The backup should be a non-empty `.dump` file. Keep a second copy somewhere safe. Do not upload
this backup to GitHub. The `.gitignore` should be extended locally or the file kept outside the
repository; this project ignores `.env` and build artifacts, not arbitrary backup folders.

Optional: inspect the archive's table list without restoring it:

```powershell
pg_restore --list .\private-backups\globeroam-before-hosting.dump
```

## 2. Create the hosted database

Create a new PostgreSQL project/database with your provider. Do not create application tables
manually. Copy both connection options from the provider:

- **Direct/unpooled** connection: used for `pg_restore` and migrations.
- **Pooled** connection: used as Vercel's `DATABASE_URL`.

Keep both private. The database must be empty before restoring this full backup.

## 3. Restore to the empty hosted database (PowerShell)

Use the host, port, database name, and username from the provider's **direct** connection
settings. Set SSL as required by the provider. For example, with Neon:

```powershell
$env:PGSSLMODE = "require"
pg_restore --host=YOUR_DIRECT_HOST --port=5432 --username=YOUR_DATABASE_USER --dbname=YOUR_DATABASE_NAME --no-owner --no-acl --exit-on-error --verbose --password .\private-backups\globeroam-before-hosting.dump
Remove-Item Env:PGSSLMODE
```

Replace only the four `YOUR_...` placeholders with the non-password connection details shown by
the provider. `pg_restore` prompts for the database password. Do not add `--clean` or `--create`.
If the restore reports an error, stop and keep the local database untouched; do not repeatedly
restore into a partially restored database. Create another empty hosted database before retrying.

A full custom-format restore creates the schema and then restores its data. It also restores
`schema_migrations` and the destination-seed marker, so the database remembers which migrations
were already applied. This is safer for this project than applying the SQL migrations first and
then trying to import overlapping tables.

## 4. Verify the restored database

Use the provider's SQL editor or `psql` with the **direct** connection. Check at least:

```sql
SELECT name FROM schema_migrations ORDER BY name;
SELECT count(*) AS users, count(*) FILTER (WHERE role = 'admin') AS admins FROM users;
SELECT count(*) AS stories FROM stories;
SELECT count(*) AS destinations FROM destinations;
SELECT count(*) AS saved_destinations FROM saved_destinations;
SELECT count(*) AS reviews FROM reviews;
SELECT count(*) AS reports FROM reports;
SELECT count(*) AS contact_messages FROM contact_messages;
SELECT count(*) AS sessions FROM "session";
```

Compare these counts with the local database before switching the live app. Also confirm the
administrator row by checking its email and `role = 'admin'` in the SQL editor; do not share the
email or query output publicly. Do not paste user records or hashes into chat.

## 5. Run the migration runner as a verification

After a successful full restore, the migration runner should report that the database is up to
date. If a later migration has been added to the project, it will apply only that new migration.
Use the **direct** hosted connection string in the current PowerShell process; do not put it in
`.env` or source control. For a hidden prompt, run:

```powershell
$secureUrl = Read-Host "Paste the DIRECT hosted PostgreSQL URL" -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureUrl)
try {
    $env:DATABASE_URL = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
    npm run db:migrate
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
    Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
    Remove-Variable secureUrl -ErrorAction SilentlyContinue
}
```

Expected output for the current archive is `database is up to date`. If it proposes applying a
migration that you believe is already applied, stop and inspect `schema_migrations` before
proceeding.

## 6. Important session detail

The PostgreSQL session rows are included in the backup, but production must use a new
`SESSION_SECRET`. Therefore existing browser session cookies will not be valid after the move.
That does not delete accounts or password hashes: sign in again with the existing account and
password. Confirm the administrator can sign in and reach `/admin` before announcing the site.

## 7. Keep the local copy

Do not delete the local `globeroam` database or the backup file after deployment. Keep the local
database unchanged as a fallback until the production site and data have been checked carefully.
