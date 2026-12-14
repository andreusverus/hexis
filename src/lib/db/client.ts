import Database from "@tauri-apps/plugin-sql";
import { rebalancedOrders } from "../entryTree";

export type SqlParam = string | number | null;

export interface DbClient {
  execute(sql: string, params?: SqlParam[]): Promise<void>;
  select<T>(sql: string, params?: SqlParam[]): Promise<T[]>;
  /** Run `fn` atomically; rolls back and rethrows on error. */
  transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T>;
}

/** Minimal driver surface: unserialized, no transaction support. */
export interface RawDb {
  execute(sql: string, params: SqlParam[]): Promise<void>;
  select<T>(sql: string, params: SqlParam[]): Promise<T[]>;
}

/**
 * Wrap a raw driver. All statements run through a single FIFO queue so that
 * BEGIN/COMMIT of one transaction can never interleave with other callers.
 */
export function createDbClient(raw: RawDb): DbClient {
  let tail: Promise<unknown> = Promise.resolve();
  const enqueue = <T>(job: () => Promise<T>): Promise<T> => {
    const run = tail.then(job, job);
    tail = run.catch(() => undefined);
    return run;
  };

  const direct: DbClient = {
    execute: (sql, params = []) => raw.execute(sql, params),
    select: (sql, params = []) => raw.select(sql, params),
    transaction: () => {
      throw new Error("Nested transactions are not supported");
    },
  };

  return {
    execute: (sql, params) => enqueue(() => direct.execute(sql, params)),
    select: (sql, params) => enqueue(() => direct.select(sql, params)),
    transaction: (fn) =>
      enqueue(async () => {
        await raw.execute("BEGIN", []);
        try {
          const result = await fn(direct);
          await raw.execute("COMMIT", []);
          return result;
        } catch (err) {
          await raw.execute("ROLLBACK", []).catch(() => undefined);
          throw err;
        }
      }),
  };
}

/** Reassign 1000-spaced sort_order values to an ordered slice of rows. */
export async function rebalanceRows(
  q: DbClient,
  table: "entries" | "habits",
  rows: ReadonlyArray<{ id: string }>,
): Promise<void> {
  const orders = rebalancedOrders(rows.length);
  for (const [i, row] of rows.entries()) {
    await q.execute(`UPDATE ${table} SET sort_order = ? WHERE id = ?`, [orders[i], row.id]);
  }
}

const DB_URL = "sqlite:hexis.db";

/** Open the app database through tauri-plugin-sql. */
export async function openTauriDb(): Promise<DbClient> {
  const db = await Database.load(DB_URL);
  return createDbClient({
    execute: async (sql, params) => {
      await db.execute(sql, params);
    },
    select: (sql, params) => db.select(sql, params),
  });
}
