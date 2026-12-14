// A small in-memory stand-in for the Supabase client, enough for server-action tests.
type Row = Record<string, unknown>;

export function fakeSupabase(opts: { user: { id: string } | null; tables?: Record<string, Row[]> }) {
  const tables: Record<string, Row[]> = opts.tables ?? {};
  const calls = {
    insert: [] as { table: string; row: Row }[],
    update: [] as { table: string; values: Row; filters: [string, unknown][] }[],
  };

  function from(table: string) {
    const rows = (tables[table] ??= []);
    const filters: [string, unknown][] = [];
    let pendingUpdate: Row | null = null;
    const match = () => rows.filter((r) => filters.every(([c, v]) => r[c] === v));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const builder: any = {
      select: () => builder,
      eq: (col: string, val: unknown) => {
        filters.push([col, val]);
        return builder;
      },
      insert: (row: Row) => {
        calls.insert.push({ table, row });
        const duplicate =
          table === "practice_logs" && rows.some((r) => r.request_id === row.request_id);
        if (!duplicate) rows.push({ id: `row-${rows.length + 1}`, ...row });
        return Promise.resolve({
          data: null,
          error: duplicate ? { code: "23505", message: "duplicate key" } : null,
        });
      },
      update: (values: Row) => {
        pendingUpdate = values;
        return builder;
      },
      maybeSingle: () => Promise.resolve({ data: match()[0] ?? null, error: null }),
      single: () => {
        const row = match()[0] ?? null;
        return Promise.resolve({ data: row, error: row ? null : { code: "PGRST116", message: "no rows" } });
      },
      then: (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) => {
        if (pendingUpdate) {
          calls.update.push({ table, values: pendingUpdate, filters: [...filters] });
          match().forEach((r) => Object.assign(r, pendingUpdate));
          return Promise.resolve({ data: null, error: null }).then(resolve, reject);
        }
        return Promise.resolve({ data: match(), error: null }).then(resolve, reject);
      },
    };
    return builder;
  }

  const client = {
    auth: { getUser: async () => ({ data: { user: opts.user }, error: null }) },
    from,
  };
  return { client, calls, tables };
}
