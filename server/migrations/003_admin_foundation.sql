-- Admin dashboard foundation. Additive only: earlier migrations are never edited.

-- 1. Account activation (preferred over deleting users).
ALTER TABLE users
  ADD COLUMN is_active      BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN deactivated_at TIMESTAMPTZ;
CREATE INDEX users_active_role_idx ON users (role, is_active);

-- 2. Story moderation: a "pending" state and an optional note from the moderator.
ALTER TABLE stories DROP CONSTRAINT stories_status_check;
ALTER TABLE stories ADD CONSTRAINT stories_status_check
  CHECK (status IN ('draft', 'pending', 'published', 'rejected'));
ALTER TABLE stories ADD COLUMN moderation_note TEXT NOT NULL DEFAULT ''
  CHECK (char_length(moderation_note) <= 300);

-- 3. Small key/value tables.
CREATE TABLE app_meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE app_settings (
  key        TEXT PRIMARY KEY,
  value      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL
);
-- New community stories wait for approval by default; admins can switch this off in Settings.
INSERT INTO app_settings (key, value) VALUES ('require_story_approval', 'true'::jsonb);

-- 4. Destinations move into PostgreSQL. The seed (from src/data/destinations.js) runs once
--    from `npm run db:migrate`; slugs stay the same so every existing URL keeps working.
CREATE TABLE destinations (
  slug        TEXT PRIMARY KEY CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) <= 60),
  name        TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  province    TEXT NOT NULL,
  region      TEXT NOT NULL,
  categories  TEXT[] NOT NULL DEFAULT '{}',
  position    INTEGER NOT NULL DEFAULT 0,
  is_active   BOOLEAN NOT NULL DEFAULT true,
  data        JSONB NOT NULL,   -- tagline, overview, tips, attractions, activities, wiki, image ...
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by  UUID REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX destinations_active_pos_idx ON destinations (is_active, position);

-- 5. Content reports from users.
CREATE TABLE reports (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content_type    TEXT NOT NULL CHECK (content_type IN ('story', 'review')),
  content_id      UUID NOT NULL,                 -- stories.id or reviews.id (no FK: content may be removed)
  content_excerpt TEXT NOT NULL DEFAULT '',      -- snapshot so the report stays readable after removal
  reason          TEXT NOT NULL CHECK (reason IN ('spam', 'inappropriate', 'harassment', 'misinformation', 'copyright', 'other')),
  description     TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 500),
  status          TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewing', 'resolved', 'dismissed')),
  resolution_note TEXT NOT NULL DEFAULT '' CHECK (char_length(resolution_note) <= 300),
  handled_by      UUID REFERENCES users(id) ON DELETE SET NULL,
  handled_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT reports_one_per_reporter UNIQUE (reporter_id, content_type, content_id)
);
CREATE INDEX reports_status_idx ON reports (status, created_at DESC);
CREATE INDEX reports_content_idx ON reports (content_type, content_id);

-- 6. Contact form messages.
CREATE TABLE contact_messages (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  email      TEXT NOT NULL CHECK (char_length(email) <= 254),
  subject    TEXT NOT NULL CHECK (char_length(subject) BETWEEN 3 AND 120),
  message    TEXT NOT NULL CHECK (char_length(message) BETWEEN 10 AND 3000),
  status     TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX contact_messages_status_idx ON contact_messages (status, created_at DESC);

-- 7. Audit trail of administrative actions.
CREATE TABLE audit_log (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  admin_id    UUID REFERENCES users(id) ON DELETE SET NULL,
  admin_name  TEXT NOT NULL DEFAULT '',
  action      TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id   TEXT NOT NULL DEFAULT '',
  details     JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX audit_log_created_idx ON audit_log (created_at DESC);
