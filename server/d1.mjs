// Enough of D1 for the Worker to run in Node, on the schema it uses in production. For tests.
import {readFileSync, readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';

export function database() {
  const db = new DatabaseSync(':memory:');
  const folder = new URL('./migrations/', import.meta.url);
  for (const file of readdirSync(folder).sort()) db.exec(readFileSync(new URL(file, folder), 'utf8'));
  const prepare = (sql, args = []) => ({
    bind: (...next) => prepare(sql, next),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({results: db.prepare(sql).all(...args)}),
    run: async () => (db.prepare(sql).run(...args), {success: true}),
  });
  return {prepare, batch: list => Promise.all(list.map(s => s.all())), raw: db};
}
