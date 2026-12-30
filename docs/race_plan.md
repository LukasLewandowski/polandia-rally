# Race with a friend: off for now, and the plan

*Open a room, your friend clicks the link and you are in.* The original has this race, and its code is here: [race.md](race.md) describes how it works. In this version it is **switched off** (30 December 2026). This page keeps what was found out and what is to be done when it comes back.

## How it is today

* `ONLINE` in `src/content/features.ts` is `false`: no entry in the menu, no search for an opponent, nobody is counted.
* The site at Cloudflare has no rooms. `/api/race` does not exist there, only `/api/scores` does.
* On your own computer it can be tried: `npm run dev`, then `/?race=ABC234` in two windows side by side. `tools/rooms.ts` is the server for that.
* A first version for Cloudflare lies in the draft [pull request 19](https://github.com/LukasLewandowski/polandia-rally/pull/19). It is not finished and not on the web.

## What was found out

**The missing piece is a small server that brings two browsers together.** Most of the race then goes straight from browser to browser. The server also carries the race where a network forbids the straight way.

**Cloudflare can do it in the free plan**, with one Durable Object for each room:

| Free per day | | What that means |
| --- | --- | --- |
| Requests | 100,000; 20 messages that come in over a WebSocket count as one | a race that goes over the server all the way sends about 40 messages a second, some 180 requests in 90 s: about 500 such races. A straight one needs next to nothing |
| Time awake | 13,000 GB-s | with the WebSocket Hibernation API a room sleeps while nobody talks, and its lines stay open |

The numbers of races are estimates, nothing was measured. When a limit is reached, calls fail until 00:00 UTC, and there is no bill in the free plan. See the [prices](https://developers.cloudflare.com/durable-objects/platform/pricing/).

* A Pages project can use a Durable Object but not hold it. So the rooms are a Worker of their own, and a function at `/api/race` leads there.
* `Link` in `src/net/link.ts` asks the server every .6 s how quick it is, for as long as two are connected. That keeps a room awake, so it has to ask less often while the straight way is good.
* The rate limiting rule covers `/api/scores` only, and the free plan has just one rule. For the race its path becomes `/api/`.

**The other stages work.** `test/race.test.ts` always loads the road of Trollvei 84, also with another `RALLY_STAGE`. With the real roads, tried with JERV, the other car was seen within centimetres nearly all the time, and both arrived, with one exception: in the mud of Biebrza one car did not arrive within the 100 s of the test. The other three cars were not tried there.

**Privacy.** In a straight connection the two learn each other's IP address. Between friends that is acceptable, but the page has to say so before the link is sent, and *Your data* as well.

**Not only the switch.** `ONLINE = true` would bring back everything: strangers, the count of people and "follow the author". The page of a race takes the same way today (`net` in `src/ui/ui.ts`). The friend needs a switch of its own.

## Plan

1. **Rooms:** the Worker with one Durable Object per room and the function `/api/race`, with the rules of `tools/rooms.ts`: two seats, a line of eight, limits for each line, a seat that is kept for 12 s after a cut. Everything that is no room is refused before it wakes one. *Drafted, tested with pretended sockets only.*
2. **Game:** a switch `FRIENDS`, *Race online* with a friend only, the word about IP addresses, all pages of the race, contact and voice chat in Polish. *Drafted.*
3. **Try it for real:** in the runtime of Cloudflare on one computer (`npx wrangler dev`), between two browsers, then on the test address with two computers in two networks, once also with `&way=served`.
4. **Check:** every stage with every car, all parts of `test/ui_keys.ts`, the pages in Polish in all window shapes.
5. **Docs:** `race.md`, `hosting.md`, `content.md` and both READMEs; this page goes.
6. **Put it on the web:** first the Worker, then its binding in `wrangler.jsonc`, the rate limiting rule, and the site last. The other way round the site points to rooms that do not exist.

## Later: a random opponent

It is not part of this plan. It needs many players at the same moment, or nobody is ever found. The search knows only one stage and one car. And strangers would learn each other's IP address, unless a server hands everything on (TURN, `tools/turn.ts`), which may cost money.
