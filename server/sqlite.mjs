import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');

// Limit the local adapter to the three database operations the game uses.
// A conditional update returns its affected row count in meta.changes.
export function openTableDatabase(filename = ':memory:') {
  const db = new DatabaseSync(filename);
  db.exec(schema);
  return {
    close: () => db.close(),
    prepare(query) {
      const statement = db.prepare(query);
      return {
        bind(...args) {
          return {
            async first() { return statement.get(...args); },
            async run() { return { meta: statement.run(...args) }; }
          };
        }
      };
    }
  };
}
