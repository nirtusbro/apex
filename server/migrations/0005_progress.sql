-- What an account has besides its laps on the boards: medals, cars, the laps of each day and best times, as JSON. See dist/js/progress.js.
CREATE TABLE progress (
  player TEXT PRIMARY KEY REFERENCES players (id),
  data TEXT NOT NULL,
  at INTEGER NOT NULL
);
