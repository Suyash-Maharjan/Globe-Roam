-- Session table used by connect-pg-simple (express-session store).
CREATE TABLE "session" (
  "sid"    VARCHAR NOT NULL COLLATE "default" PRIMARY KEY,
  "sess"   JSON NOT NULL,
  "expire" TIMESTAMP(6) NOT NULL
);
CREATE INDEX "IDX_session_expire" ON "session" ("expire");
-- Lets us sign a user out everywhere after a password change.
CREATE INDEX session_user_idx ON "session" (((sess ->> 'userId')));
