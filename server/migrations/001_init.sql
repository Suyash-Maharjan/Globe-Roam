-- Globe Roam core schema.
-- Destinations and attractions stay in the frontend data file (src/data/destinations.js),
-- so destination_id columns hold the destination slug (e.g. 'pokhara'); the API
-- validates slugs against that file.

CREATE TABLE users (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name             TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 40),
  email            TEXT NOT NULL CHECK (char_length(email) <= 254),
  password_hash    TEXT NOT NULL,
  profile_picture  TEXT NOT NULL DEFAULT '' CHECK (char_length(profile_picture) <= 500),
  role             TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Case-insensitive unique email.
CREATE UNIQUE INDEX users_email_lower_key ON users (lower(email));

CREATE TABLE stories (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug         TEXT NOT NULL UNIQUE,
  user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title        TEXT NOT NULL CHECK (char_length(title) BETWEEN 5 AND 120),
  destination  TEXT NOT NULL,
  category     TEXT NOT NULL,
  description  TEXT NOT NULL CHECK (char_length(description) BETWEEN 20 AND 240),
  content      TEXT NOT NULL CHECK (char_length(content) BETWEEN 200 AND 20000),
  cover_image  TEXT NOT NULL DEFAULT '' CHECK (char_length(cover_image) <= 500),
  status       TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'rejected')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX stories_status_created_idx ON stories (status, created_at DESC);
CREATE INDEX stories_user_idx ON stories (user_id, created_at DESC);
CREATE INDEX stories_destination_idx ON stories (destination) WHERE status = 'published';

CREATE TABLE saved_destinations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  destination_id  TEXT NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT saved_destinations_user_destination_key UNIQUE (user_id, destination_id)
);
CREATE INDEX saved_destinations_user_idx ON saved_destinations (user_id, created_at DESC);

CREATE TABLE reviews (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  destination_id  TEXT NOT NULL,
  rating          SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment         TEXT NOT NULL DEFAULT '' CHECK (char_length(comment) <= 1500),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT reviews_user_destination_key UNIQUE (user_id, destination_id)
);
CREATE INDEX reviews_destination_idx ON reviews (destination_id, created_at DESC);
