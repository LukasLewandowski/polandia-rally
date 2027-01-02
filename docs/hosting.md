# Putting the game on the web

The game is a folder of files: `npm run build` makes `dist/` (about 540 MB in 240 files, none larger than 17 MB; a first visit loads about 250 MB, each further stage its own data). Any web server with HTTPS can deliver it, also from a sub-folder.
Two things need more. The world board of times: one small function and a database (`functions/`, `schema.sql`); without them the game runs as before and the board says that it is not available. The [race for two](race.md): a server that keeps lines open, `tools/serve.ts` below; without it the menu does not offer the race.

## What a rush costs (December 2026)

50,000 visitors x 250 MB = 12 TB and about 8 million requests in a few days. That is the upper limit: phones and tablets get a page of 130 kB instead of the game, and a second visit loads next to nothing, because the browser keeps the files.

| Host | What matters | Price of such a rush |
| --- | --- | --- |
| **Cloudflare Pages** | requests for files are "free and unlimited" on every plan; 25 MiB per file, 20,000 files; about 330 cities | **0 $** |
| AWS CloudFront, flat rate "Pro" | 50 TB and 10 million requests a month | 15 $ a month |
| bunny.net, volume network | .005 $ per GB, 10 places in the world | about 60 $ |
| Vercel Pro with flat rate network | 50 TB, 10 million requests; delivering large files is not what it is meant for | 40 $ a month |
| Netlify | 20 credits per GB | about 1,500 $ |
| GitHub Pages | 1 GB per site, 100 GB a month | impossible, enough for 450 visitors |
| Hugging Face, static Space | free, 3,000 files per address in 5 minutes | good as a second address |
| itch.io | 1,000 files, 500 MB together, 200 MB per file | good as a second address |

Recommended: Cloudflare Pages with an own domain (about 10 $ a year), and the same build on itch.io or Hugging Face as a second address.

## The world board in a rush

| Per day | Free | Workers Paid, 5 $ a month |
| --- | --- | --- |
| calls of functions | 100,000 | 10 million a month, then .30 $ per million |
| processor time | 10 ms per call | up to 30 s per call, 30 million ms a month |
| database: rows read / written | 5 million / 100,000 | 25 billion / 50 million a month |
| size of the database | 500 MB | 10 GB |

* 50,000 visitors who look at the board 1.5 times and send .5 times on average make 100,000 calls and about 150,000 written rows (a run writes 5 or 6): more than a free day has. **Take the paid plan for the month of the release**, go back afterwards.
* Faked times: with `CHECK` = "1" (`wrangler.jsonc`, paid plan only) the server drives every run again from the recording of wheel and pedals before it counts. That takes .2 s of processor time on a fast laptop, more there; 25,000 runs are 5 to 15 of the 30 million ms that are included. Without it `tools/check_runs.mjs` does the same for the first hundred of every table from your computer, see [scores.md](scores.md).
* When a limit is reached the function answers with an error until 00:00 UTC. Files are still delivered if the project is set to "Fail open" (below). The game waits 4 seconds at most and goes on without the board.
* A look at the board reads one row (the finished list as JSON), not a hundred. Calls that are answered from the cache count as well, so the page asks only when the board is opened and after a finish. One address may send 120 better runs an hour.
* `public/_routes.json` makes sure that only `/api/*` calls a function. Never switch on "Workers Caching" for this project: then every file counts as a call.

## First time

On your own computer, without any account: site, function and database run in Cloudflare's own runtime, nothing is uploaded.

```sh
npm ci && npm run build                                    # ends with an error when something private is in dist/
cp wrangler.example.jsonc wrangler.jsonc                   # git ignores the copy
npx wrangler d1 execute rally-one-board --local --file=schema.sql
npx wrangler pages dev                                     # http://localhost:8788: drive to the finish, look at "Best times"
```

On the web, with an account at Cloudflare. The number of the database belongs to your account, so `wrangler.jsonc` stays on your computer. The game was named rally-one first: project and database keep that name, because Cloudflare cannot rename a project. Secret is only `SALT`: without it nobody can trace the numbers of the spam brake back to addresses.

```sh
npx wrangler login                                         # opens the browser
npx wrangler pages project create rally-one --production-branch main
npx wrangler d1 create rally-one-board --location weur    # prints the number of the database: put it into wrangler.jsonc
npx wrangler d1 execute rally-one-board --remote --file=schema.sql
openssl rand -hex 32 | npx wrangler pages secret put SALT --project-name rally-one
npx wrangler pages deploy dist --project-name rally-one --branch main
```

The address of the game is <https://polandia-rally.automatedpandastudio.online>. Whoever puts a copy somewhere else changes it in `index.html`.

The first address, `polandia-rally.devqa.space`, sends everyone to the new one since January 2027: a redirect rule (301, path and query stay) in the zone `devqa.space`, *Rules > Redirect Rules*. Its DNS record must stay proxied, else the rule does nothing. Times and settings saved in a browser belong to one address and did not move.

Then in the dashboard, project `rally-one`: *Settings > Runtime > Fail open / closed*: **open**. *Custom domains*: add `polandia-rally.automatedpandastudio.online`; the DNS record is a proxied `CNAME` from `polandia-rally` to `rally-one.pages.dev` (the dashboard offers to make it), and a record for this one name goes before a wildcard. If the domain is managed at Cloudflare too, *Security > Rate limiting rules*: path starts with `/api/scores`, more than 20 calls in 10 seconds from one address = block for 10 seconds. The free plan has one such rule for the whole domain and knows no host name in it. It works in front of a Pages project: of 32 quick calls 10 got 429, the page itself stayed open.
Without the board the folder can also be dropped into the dashboard by hand (at most 1,000 files); functions need the command.

## A server of your own

`node tools/serve.ts --dir dist --port 8484 --data .scores/live.db` delivers the files and the world board, with Node 24 and nothing else. It listens on 127.0.0.1 only and holds all files in memory; after a new build start it again.

* In front of it belongs something with HTTPS, WebGPU does not work without: a proxy like Caddy or nginx. The brake against spam needs the address of the visitor from it, in the header `CF-Connecting-IP` or in the one that you name with `--address`.
* The cache in front must keep `/assets/*` and `/code/*`, else every visitor pulls 250 MB from your server. Cloudflare knows the `.pack` files only after *Caching > Cache Rules*: these two folders "Eligible for cache". The program says itself what may be kept and for how long.
* Cloudflare may limit a site on the small plans that sends mostly large files through its cache instead of a product made for them, such as Pages ([terms](https://www.cloudflare.com/service-specific-terms-application-services/)). For a rush Pages is the safe way.
* The number of people online comes from this server only (`/api/online`, in memory, two short calls a minute for every open page). At Cloudflare Pages the menu goes without: there every sign of life would be a paid call and a written row.
* The race for two, [switched off for now](race_plan.md), needs this server as well: two players find each other over WebSockets at `/api/race`. The proxy in front must let them pass (Caddy and Cloudflare do it by themselves, nginx wants `proxy_http_version 1.1` and the headers `Upgrade` and `Connection`) and must not cut a line that is silent for less than a minute. Most races go straight from browser to browser, then the line carries next to nothing; a race that has to go over the server needs about 45 kB a second for the two together, in and out. A page that closes says goodbye with a `POST` to the same address.
* Whoever looks for a random opponent keeps such a line open too. Two strangers meet only when they look at the same time, so this lives from many visitors.
* [Voice chat](voice.md) goes from browser to browser, never through this server. It needs HTTPS and the header `Permissions-Policy: microphone=(self)`, which the program sends itself (at Pages: `public/_headers`). A proxy in front must not put one in its place that forbids the microphone.
* Some networks allow no straight way, and in a straight one the two players learn each other's internet address. A server that hands everything on (TURN) helps with both. `tools/turn.ts` can use the one of Cloudflare: make a TURN key there (it belongs to Realtime) and put `{ "id": "…", "token": "…" }` into `turn.json` beside the database. The program fetches passwords that are good for ten hours, and the pages get them together with their room; the key itself never leaves the server. Then strangers talk only over this server. Look at the price per GB before: a race needs up to 130 kB a second for both together. Without the file nothing changes.
* Every run is driven again before it counts, in worker threads (`--workers 5`). At most 200 runs wait; what does not fit is sent later by the game.
* Once a minute it prints how many are online, how many race and how many look for an opponent, requests, MB, runs and errors, never an address. The secret for the brake is made up at the first start and lies next to the database.

## Every release

1. `index.html`: put the address of the site in front of the picture (`og:image`), otherwise links on social networks have no picture. A new `public/preview.jpg` (1200 x 630) if the game looks different now, and then a higher `?v=` behind its address: social networks remember a picture by its address.
2. Delete what is only for development: `public/assets/car_dummy`, folders named `*_lab`, `*_wip`, `*_new`.
3. `node tools/check_release.mjs` (the repository) and `npm run build` (checks `dist/`). Both must say "Nothing private found". Names that only you know go into `.release-private`, one per line.
4. `npx wrangler pages deploy dist --project-name rally-one --branch test` gives a preview address. It writes into the same database as the real site: take trial runs back afterwards (menu, *Driver*). Open it in Chrome, Safari and Firefox, twice each: the second visit must start without loading.
5. The same with `--branch main`, better not in the busiest hour: whoever is loading data in that minute and gets a file of the new version has to load the page again. Players are not disturbed, and only files that changed are loaded anew. An older version comes back with *Deployments > Rollback*.
6. Second address: itch.io takes `dist/` as a zip ("This file will be played in the browser"), a static Space takes the files themselves.

## Visits

Cloudflare Web Analytics is switched on for the project (dashboard, project `rally-one`, *Metrics*). Pages puts its script (`static.cloudflareinsights.com`) into `index.html` while delivering it, so the page on the web differs from `dist/index.html` by this one line and nothing of it is in the repository. It counts visits with country, browser and referring page, without cookies or storage in the browser ([Cloudflare](https://www.cloudflare.com/web-analytics/)). The page *Your data* (`privacyPage` in `src/ui/pages.ts`) tells the players: whoever switches it off, or adds another counter, changes that page too.

## Afterwards

* `curl -sI https://ADDRESS/assets/manifest.json` must answer 200 and `cache-control: public, max-age=0, must-revalidate`, `/code/…` must say `immutable`, a wrong address 404.
* `npx wrangler pages deployment tail --project-name rally-one` shows the calls of the functions live. *D1 > Metrics* shows rows per day.
* Something wrong was written into the board: `npx wrangler d1 time-travel restore rally-one-board --timestamp=…` goes back up to 7 days (30 on the paid plan).

## Sources

Cloudflare: [Pages limits](https://developers.cloudflare.com/pages/platform/limits/), [price of functions](https://developers.cloudflare.com/pages/functions/pricing/), [Workers prices](https://developers.cloudflare.com/workers/platform/pricing/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/), [D1 prices](https://developers.cloudflare.com/d1/platform/pricing/), [routing and fail open](https://developers.cloudflare.com/pages/functions/routing/), [Workers Caching](https://developers.cloudflare.com/workers/cache/).
Others: [CloudFront](https://aws.amazon.com/cloudfront/pricing/), [bunny.net](https://bunny.net/pricing/cdn/), [Vercel](https://vercel.com/pricing), [Netlify](https://www.netlify.com/pricing/), [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), [Hugging Face](https://huggingface.co/docs/hub/rate-limits), [itch.io](https://itch.io/docs/creators/html5).
