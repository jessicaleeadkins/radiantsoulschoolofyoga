// A small in-memory stand-in for the Supabase client, enough for server-action tests.
type Row = Record<string, unknown>;

export function fakeSupabase(opts: {
  user: { id: string } | null;
  tables?: Record<string, Row[]>;
  rpc?: Record<string, (args: Row) => unknown>;
  /** Stand-ins for supabase.auth methods (updateUser, signInWithPassword…): return an error or nothing. */
  auth?: Record<string, (args: Row) => { message: string; code?: string } | null | undefined>;
}) {
  const tables: Record<string, Row[]> = opts.tables ?? {};
  const calls = {
    insert: [] as { table: string; row: Row }[],
    update: [] as { table: string; values: Row; filters: [string, unknown][] }[],
    delete: [] as { table: string; filters: [string, unknown][] }[],
    rpc: [] as { fn: string; args: Row }[],
    upsert: [] as { table: string; row: Row }[],
    auth: [] as { fn: string; args: Row }[],
  };

  function from(table: string) {
    const rows = (tables[table] ??= []);
    const filters: [string, unknown][] = [];
    let pendingUpdate: Row | null = null;
    let pendingDelete = false;
    const inFilters: [string, unknown[]][] = [];
    const gteFilters: [string, string][] = [];
    const match = () =>
      rows.filter(
        (r) =>
          filters.every(([c, v]) => r[c] === v) &&
          inFilters.every(([c, vs]) => vs.includes(r[c])) &&
          gteFilters.every(([c, v]) => String(r[c]) >= v),
      );

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const builder: any = {
      select: () => builder,
      order: () => builder,
      limit: () => builder,
      is: (col: string, val: unknown) => {
        filters.push([col, val]);
        return builder;
      },
      in: (col: string, vals: unknown[]) => {
        inFilters.push([col, vals]);
        return builder;
      },
      gte: (col: string, val: string) => {
        gteFilters.push([col, val]);
        return builder;
      },
      delete: () => {
        pendingDelete = true;
        return builder;
      },
      eq: (col: string, val: unknown) => {
        filters.push([col, val]);
        return builder;
      },
      insert: (row: Row | Row[]) => {
        // Awaitable as is, or with .select().single() to get the new row back.
        const done = (inserted: Row | null, error: { code: string; message: string } | null) =>
          Object.assign(Promise.resolve({ data: null, error }), {
            select: () => ({
              single: () => Promise.resolve({ data: error ? null : inserted, error }),
              maybeSingle: () => Promise.resolve({ data: error ? null : inserted, error }),
            }),
          });
        if (Array.isArray(row)) {
          calls.insert.push({ table, row: row as unknown as Row });
          row.forEach((r) => rows.push({ id: `row-${rows.length + 1}`, ...r }));
          return done(rows[rows.length - 1] ?? null, null);
        }
        calls.insert.push({ table, row });
        const duplicate =
          (table === "practice_logs" || table === "submissions") && rows.some((r) => r.request_id === row.request_id);
        const added = { id: `row-${rows.length + 1}`, ...row };
        if (!duplicate) rows.push(added);
        return done(added, duplicate ? { code: "23505", message: "duplicate key" } : null);
      },
      upsert: (row: Row, options?: { onConflict?: string }) => {
        calls.upsert.push({ table, row });
        const keys = (options?.onConflict ?? "id").split(",").map((k) => k.trim());
        const existing = rows.find((r) => keys.every((k) => r[k] === row[k]));
        if (existing) Object.assign(existing, row);
        else rows.push({ ...row });
        return Promise.resolve({ data: null, error: null });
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
        if (pendingDelete) {
          calls.delete.push({ table, filters: [...filters] });
          const gone = new Set(match());
          tables[table] = rows.filter((r) => !gone.has(r));
          return Promise.resolve({ data: null, error: null }).then(resolve, reject);
        }
        if (pendingUpdate) {
          calls.update.push({ table, values: pendingUpdate, filters: [...filters, ...inFilters, ...gteFilters.map(([c, v]) => [`${c}>=`, v] as [string, unknown])] });
          match().forEach((r) => Object.assign(r, pendingUpdate));
          return Promise.resolve({ data: null, error: null }).then(resolve, reject);
        }
        return Promise.resolve({ data: match(), error: null }).then(resolve, reject);
      },
    };
    return builder;
  }

  const client = {
    auth: new Proxy({ getUser: async () => ({ data: { user: opts.user }, error: null }) } as Record<string, unknown>, {
      get(target, fn: string) {
        if (fn in target) return target[fn];
        return async (args: Row = {}) => {
          calls.auth.push({ fn, args });
          return { data: {}, error: opts.auth?.[fn]?.(args) ?? null };
        };
      },
    }),
    from,
    rpc: (fn: string, args: Row = {}) => {
      calls.rpc.push({ fn, args });
      return Promise.resolve({ data: opts.rpc?.[fn]?.(args) ?? null, error: null });
    },
  };
  return { client, calls, tables };
}
