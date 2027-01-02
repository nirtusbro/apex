-- Accounts. An account is a player who has signed in with Google or Discord, so that the same player can be had on another device.
-- Everyone else stays what they were: a key in a browser, and the hash of it as their id.

-- `subject` is the number Google or Discord has for the person. Nothing else about them is asked for or kept.
CREATE TABLE logins (
  provider TEXT NOT NULL,
  subject TEXT NOT NULL,
  player TEXT NOT NULL REFERENCES players (id),
  at INTEGER NOT NULL,
  PRIMARY KEY (provider, subject)
);
CREATE INDEX logins_by_player ON logins (player);

-- The browsers that signed in to a player made elsewhere. `id` is the hash of the browser's own key. Without a row here that hash is the player.
CREATE TABLE devices (
  id TEXT PRIMARY KEY,
  player TEXT NOT NULL REFERENCES players (id),
  at INTEGER NOT NULL
);
CREATE INDEX devices_by_player ON devices (player);

-- The name of each account, which nobody else can take. `fold` is the name without what the eye passes over: see `foldOf` in src/accounts.js.
-- Every account has exactly one row, so this also tells an account from a guest.
CREATE TABLE names (
  fold TEXT PRIMARY KEY,
  player TEXT NOT NULL UNIQUE REFERENCES players (id)
);
