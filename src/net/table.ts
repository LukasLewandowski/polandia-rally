/** SQL that the server (functions/api/scores.ts) and the check from outside (tools/check_runs.mjs) share: makes the finished answer of GET anew. ?1 = board, ?2 = now, milliseconds */
import { PODIUM, TOP } from './rules.ts';

export const MAKE = `INSERT INTO boards (board, top, hist, at) SELECT ?1,
  (SELECT json_group_array(json_array(tag, name, time, s1, s2, s3, pen, top, gear, help, day, ok)) FROM (SELECT * FROM runs WHERE board = ?1 ORDER BY time, day LIMIT ${TOP})),
  (SELECT json_group_array(json_array(bin, n)) FROM (SELECT bin, n FROM hist WHERE board = ?1 AND n > 0 ORDER BY bin)), ?2
  WHERE true ON CONFLICT (board) DO UPDATE SET top = excluded.top, hist = excluded.hist, at = excluded.at`;

/** The first lines of every table in which somebody stands, out of the finished answers: one row read per table, and the database cuts them, so the function has hardly anything to compute. The numbers are our own, no parameters needed. */
export const ALL = (boards: readonly number[]) => `SELECT board, json_extract(top, ${Array.from({ length: PODIUM }, (_, i) => `'$[${i}]'`).join(', ')}) AS top, (SELECT COALESCE(SUM(json_extract(value, '$[1]')), 0) FROM json_each(hist)) AS n FROM boards WHERE board IN (${boards.join()}) AND json_array_length(top) > 0`;
