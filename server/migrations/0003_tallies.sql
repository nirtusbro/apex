-- How many laps are on each board, so that a board can say how many drivers it has and where one of them stands without reading every lap.
-- `slot` is the half second a lap falls in, ms / 500, and slot -1 counts the whole board. `asked` in src/index.js reads them.
-- The triggers keep the counts in step with `laps`, also when a row is changed or removed by hand.
CREATE TABLE tallies (
  board TEXT NOT NULL,
  slot INTEGER NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (board, slot)
) WITHOUT ROWID;

CREATE TRIGGER laps_added AFTER INSERT ON laps BEGIN
  INSERT INTO tallies (board, slot, n) VALUES (new.board, -1, 1), (new.board, new.ms / 500, 1) ON CONFLICT (board, slot) DO UPDATE SET n = n + 1;
END;
CREATE TRIGGER laps_improved AFTER UPDATE OF ms ON laps BEGIN
  UPDATE tallies SET n = n - 1 WHERE board = old.board AND slot = old.ms / 500;
  INSERT INTO tallies (board, slot, n) VALUES (new.board, new.ms / 500, 1) ON CONFLICT (board, slot) DO UPDATE SET n = n + 1;
END;
CREATE TRIGGER laps_removed AFTER DELETE ON laps BEGIN
  UPDATE tallies SET n = n - 1 WHERE board = old.board AND slot IN (-1, old.ms / 500);
END;

-- The laps there are already. This comes after the triggers and replaces what they counted, so a lap posted in between is not missed or counted twice.
INSERT OR REPLACE INTO tallies (board, slot, n) SELECT board, ms / 500, COUNT(*) FROM laps GROUP BY board, ms / 500;
INSERT OR REPLACE INTO tallies (board, slot, n) SELECT board, -1, COUNT(*) FROM laps GROUP BY board;
