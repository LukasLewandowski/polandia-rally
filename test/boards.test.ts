/** The list of the tables of times belongs to the physics of this version, and no two stages or cars share a table.  node test/boards.test.ts */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import assert from 'node:assert/strict';
import { BOARDS } from '../src/net/boards.ts';
import { boards } from '../tools/boards.ts';

assert.deepEqual(await boards(2), BOARDS.map(b => [...b]), 'out of date: node tools/boards.ts');
assert.equal(new Set(BOARDS.map(b => b[0])).size, BOARDS.length, 'two tables with one number: change `proof` of a stage');
console.log(`  ok   ${BOARDS.length} tables, all different`);
