/** The table with the best times of the world. It needs one function and a database (functions/, docs/hosting.md), both free at Cloudflare. false = times stay on this computer; without the server the game runs as well and says that the table cannot be reached. */
export const WORLD: boolean = true;

/** The parts of the original that need its server or its author: the race against a stranger, how many people are here, and the step "follow the author" before the first start.
 *
 *  false = none of it is shown and nothing is asked of a server. The code stays as it is, because the original goes on and is merged again: whoever adds to these parts puts it behind the same switch.
 *  The page of a race still opens by its address (/?race=CODE), and test/ui.html shows everything: both are for the tests. */
export const ONLINE: boolean = false;

/** The race with a friend: one opens a room, the other one clicks the link. It needs the rooms (worker/rooms.ts at Cloudflare, tools/rooms.ts here), but nobody is counted and nobody is brought together with a stranger: that is ONLINE. false = the entry in the menu is gone. */
export const FRIENDS: boolean = true;
