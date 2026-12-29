-- The multiplayer rooms with someone in them, for the list in the game. Each room keeps its own row up to date: see room.js.
-- `about` is what the list says about the room, as JSON. `open` is 1 when there is a seat free and no password.
-- `seen` is when the room last wrote here. A row that is too old belongs to a room that is gone.
CREATE TABLE rooms (
  code TEXT PRIMARY KEY,
  about TEXT NOT NULL,
  open INTEGER NOT NULL,
  made INTEGER NOT NULL,
  seen INTEGER NOT NULL
);
