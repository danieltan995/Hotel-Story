# HoTeL StoRy II

Use Node 24 LTS or newer and npm. Run `npm ci`, then `npm run dev`. Open **http://127.0.0.1:5173**. Fastify listens on loopback port 3100; Vite proxies `/api`. No external credentials required. Until you create an account, a year-long HTTP-only cookie identifies your hotel, so keep the same hostname and browser profile. Back up `haven.sqlite` with the server stopped.

**Playing.** Guests walk in along the street, through the front door to reception, then on to their room. They stay a minute (90 seconds in a suite) and leave the room dirty.

Everyone walks on floors: between bays they go through doorways whose doors open for them, and they change floor only in a lift. Rearranging rooms reroutes people from where they are.

- **Build:** add bays sideways or upward, then place rooms in them. Your level limits how many bays you may own (9 up to 30). Suites, the bistro, cinema and hot spring pool need two bays side by side. Upper bays stand on the bay below, or hang beside a tower that is solid to the ground. Move or swap rooms, pack them into storage, or sell a stored room for half its price. Only empty bays can be removed (75 coins back).
- **Design:** beds, wall pieces, wallpaper, floors and furniture. Replaced pieces go to storage for reuse, or sell for 40%. Each room has a value meter; bigger rooms need more. A full meter earns a bonus and keeps guests happier.
- **Facilities:** café, fitness room, games room, bistro, cinema and pool. Guests visit them during a stay and passers-by drop in, each paying once, up to the room's capacity. Guests wish for particular facilities and are happier when they find them.
- **Shifts:** the hotel only welcomes people while open. The first shift is free (8 hours, or 48 for older saves). Buy 1, 8, 24 or 48 hours at the Front desk; longer shifts cost more per hour, and unstaffed facilities need costlier temporary cover. With an empty till you can take a free 15 minutes. Earnings continue while you are away until the shift ends.
- **Pests:** a room left dirty for four hours gets pests, which only pest control (120 coins, or whatever you have) can clear.
- **Guests:** they ask for towels, a snack tray or a trail map and wait 35 seconds. Fetch it yourself (+15) or let staff (+10). Tuck in dozing guests. A crowned VIP (the first arrival, then every sixth) wants a golden welcome basket from the lobby for 150 extra coins.
- **Staff:** housekeepers clean and bring towels, café servers bring snacks, concierges bring maps and baskets, and trainers, hosts, chefs, ushers and lifeguards run facilities. A Manager's office lets you pick uniforms.
- **Extras:** rename your hotel, collect a daily gift that grows for up to a week, and catch Sprig the squirrel as he climbs your wall (the higher he is, the more he drops).
- **Tall rooms:** the Treetop loft (level 4) and Summit penthouse (level 6, also two bays wide) span two floors with a gallery walkway upstairs.
- **Weekly stock:** one furniture piece is 30% off each week and one of four seasonal pictures is on sale.
- **Introduction and settings:** a four-step checklist with a one-time 250 coin bonus (skip or replay it), synthesised sound effects, optional music, volume, and a low-detail mode, stored in this browser.
- **Progression:** eight levels unlock rooms, decorations and space; five stars bring guests sooner and add to each stay.

**The Hub (compass button).** Everything here is optional.

- **Guests:** 24 named travelers of seven types with budgets, wanted qualities, favorite themes and habits. Satisfaction shows its parts. A guestbook tracks loyalty, remembered rooms and three story quests.
- **Events:** four group bookings, each with a smaller alternative; five minutes of play to prepare. Breakdowns and complaints have several answers. Their timers only run while you play.
- **Staff:** traits, three skills, work experience, timed courses and promotion up to property manager.
- **Design:** rooms have comfort, luxury, atmosphere, entertainment, privacy and cleanliness; three matching pieces make a theme. Six budgeted challenges award furniture that cannot be bought.
- **Money:** nightly rates per room type, demand, and a seven game-day report.
- **Play:** coffee, repair and luggage mini-games. Staff never need you to play them.
- **Book:** collection and 16 achievements.
- **Contest:** weekly design rounds between accounts (one week of entries, one of voting, then results). `CONTEST_HOURS` changes the round length.
- **Empire:** a seaside cove (level 4) and canal city tower (level 6) with their own buildings, staff, coins and rules. A promoted manager keeps a hotel earning a modest hourly amount while you are elsewhere, for up to 24 hours between collections.

Weather changes every ten minutes and a day–night cycle lasts 24, both from the server clock. To preview a sky, set `localStorage['haven-sky'] = 'rain,night'`.

**Accounts and friends.** Open Friends to create an account (3–16 character username, 10+ character password). Registering moves the hotel you are playing into the account. Friends must accept a request; they can then visit (read only, never seeing your coins), take a daily money bag, wake a dozing guest, send one gift a day, refer guests (needs a Booking desk), and apply to run your facilities for a sign-on bonus and a daily tip jar. Rewards are recorded server-side and cannot be repeated by re-adding a friend. To try it locally, use two browser profiles.

Passwords are hashed with Argon2; sessions are HTTP-only cookies lasting 30 days, stored hashed. Register, sign-in and social calls are rate limited per IP, and repeated wrong passwords lock that username for 15 minutes. There is **no password recovery**, email verification, blocking or reporting, or moderation of usernames.

Time advances from the server clock. Guests raise no requests while you are away. The visible game refreshes every two seconds. Older saves are converted on their next load, keeping coins, ledger totals, rooms, furniture and staff. The conversion is one-way, so back up `haven.sqlite` before upgrading. A very large hotel returning after three days takes about two seconds to settle.

Not included: premium currency or purchases, and integration with outside social networks.

`npm test` runs the rules, migration, account and API checks. `npm run build` type-checks and bundles the client. With the dev server running, `node gameplay.mjs` plays the game in installed Chrome with a mouse and on an emulated touch phone (set `BROWSER_CHANNEL=msedge` for Edge, `SHOTS=<folder>` for screenshots). The check adds test hotels to the local `haven.sqlite` and deletes the accounts it creates.

## Hosting path (not deployed)

1. Provision a dedicated PostgreSQL database in the same region as the API, for example Supabase. Use a private schema on the role's search path, not a schema exposed to the Data API. Grant the server role schema usage and initial table creation, then restrict to SELECT, INSERT, UPDATE, DELETE on the ten tables (`hotels`, `accounts`, `sessions`, `friendships`, `claims`, `inbox`, `vacancies`, `jobs`, `entries`, `votes`). The server creates them at startup. Use a TLS-verified connection URL with the provider's trusted CA (for example `sslmode=verify-full` and `NODE_EXTRA_CA_CERTS` where required). Supabase's session pooler supports IPv4. Keep credentials only on Render. Enable backups and test restores. SQLite saves are not imported automatically. The PostgreSQL path has not been run against a live database.
2. On Render create a Node web service from the project root, Node 24, build `npm ci`, start `npm start`. Set `NODE_ENV=production` and secret `DATABASE_URL`; Render supplies `PORT`. Use `/health` for liveness. Production refuses SQLite. The API uses a five-connection pool per instance and conditional revision updates. Do not rely on Render's ephemeral disk.
3. In Cloudflare Pages connect the same source root, Node 24, build `npm ci --include=dev && npm run build`, output `dist`. Set the Pages Functions runtime variable `API_ORIGIN` to the HTTPS Render origin, without a path. Deploy with Pages Functions enabled, not static drag-and-drop. The included function forwards `/api/*` POST requests and cookies same-origin; do not cache API traffic or enable wildcard CORS. Use separate staging services and databases for previews.
4. On staging, verify secure cookies are received, build and reload, restart the API and check persistence. Verify a separate profile gets its own hotel. Check database access policies and connection limits before inviting players.

Cloudflare distributes static assets globally; saves still depend on one API/database region. This is not a hardened public service. **Before public launch:** behind a proxy every player currently shares one IP address, so rate limits must be keyed on a trusted client address and the API must accept traffic only from the proxy; also add account recovery, schema migrations, monitoring and load tests. Each visible tab writes about once every two seconds; budget database and function usage accordingly. Concurrent tabs can receive a stale-action notice; retry after refresh. No billing or admin console.
