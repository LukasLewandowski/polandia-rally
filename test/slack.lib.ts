declare const process: { env: Record<string, string | undefined> };
/** Limits on elapsed time hold for a test that runs alone. `npm test` runs many at once, on GitHub on a slow shared machine too: there only something ten times too slow is a mistake. Node sets this variable for files under `node --test`. */
export const SLACK = process.env.NODE_TEST_CONTEXT ? 10 : 1;
