-- A player is whoever holds a key. Only a hash of the key is kept, as the id.
CREATE TABLE players (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  joined INTEGER NOT NULL
);

-- One row for each player on each board: their best lap there.
-- `board` is map/seed/rules, so a changed track or driving model starts a fresh board.
-- `log` is the tape of the lap. `checked` is 1 when this server drove the tape itself and timed it.
CREATE TABLE laps (
  board TEXT NOT NULL,
  player TEXT NOT NULL REFERENCES players (id),
  ms INTEGER NOT NULL,
  cones TEXT NOT NULL,
  checked INTEGER NOT NULL,
  log TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (board, player)
);
CREATE INDEX laps_by_time ON laps (board, ms, at);
