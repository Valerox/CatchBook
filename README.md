# Catchbook

**Dein digitales Fangbuch. — Your personal fishing log.**

Catchbook is a self-hosted fishing log for anglers. You document your catches,
collect fish species, and Catchbook works out your personal bests. A public area
shows the community's biggest documented catches per species — separately by
length and by weight — with a top 10 for each.

It is built to run on a Raspberry Pi in your own home: one container, one
directory of data, no cloud services, no third-party accounts.

- **German and English**, switchable at any time, with per-language URLs.
- **Private by design.** Your fishing spot, your notes and your photos are only
  ever visible to you. Public pages show a species, a measurement and a display
  name — nothing else.
- **No social layer.** No likes, comments, followers or timeline. It is a
  logbook and a record database, deliberately.

---

## Table of contents

1. [Requirements](#requirements)
2. [Quick start with Docker](#quick-start-with-docker)
3. [Local development](#local-development)
4. [Configuration](#configuration)
5. [Environment variables](#environment-variables)
6. [Database](#database)
7. [Seed data and demo data](#seed-data-and-demo-data)
8. [Photo storage](#photo-storage)
9. [Start and stop](#start-and-stop)
10. [Backup and restore](#backup-and-restore)
11. [Updating](#updating)
12. [Raspberry Pi deployment](#raspberry-pi-deployment)
13. [Testing](#testing)
14. [Project structure](#project-structure)
15. [Design](#design)
16. [Architecture notes](#architecture-notes)
17. [Replacing the artwork](#replacing-the-artwork)
18. [Known limitations](#known-limitations)

---

## Requirements

**To run with Docker (recommended):**

- Docker Engine 24+ and the Compose plugin
- ARM64 (Raspberry Pi 4/5, 64-bit OS) or x86-64
- ~1 GB RAM available to the container, ~2 GB disk for the image

**To run from source:**

- Node.js 22 or newer
- npm 10 or newer

No database server is required. Catchbook stores its data in SQLite — see
[Architecture notes](#architecture-notes) for why.

---

## Quick start with Docker

```bash
git clone <your-repository-url> catchbook
cd catchbook

# Optional: set the address anglers will actually use
export SITE_URL="http://raspberrypi.local:3000"

docker compose up -d
```

That is the whole installation. On first start the container creates the
database, applies the migrations and seeds the Bavarian fish catalogue, then
serves the app on <http://localhost:3000>.

Check that it came up:

```bash
docker compose ps                       # STATUS should become "healthy"
curl http://localhost:3000/api/health   # {"status":"ok","species":20}
docker compose logs -f app              # follow the startup log
```

Then open the app, register an account, and log your first catch.

---

## Local development

```bash
npm install
cp .env.example .env

npm run db:migrate      # create the SQLite database and apply migrations
npm run db:seed         # load regions and the fish species catalogue
npm run art:generate    # (optional) regenerate the species illustrations

npm run dev             # http://localhost:3000
```

Useful scripts:

| Script | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run typecheck` | TypeScript, no emit |
| `npm test` | Unit and integration tests |
| `npm run db:migrate` | Create/apply migrations (development) |
| `npm run db:deploy` | Apply existing migrations (production) |
| `npm run db:seed` | Seed regions and species (idempotent) |
| `npm run db:reset` | Drop, re-migrate and re-seed the database |
| `npm run db:studio` | Browse the database in Prisma Studio |
| `npm run db:demo` | Add clearly-labelled demo anglers and catches |
| `npm run db:demo:clear` | Remove the demo data again |
| `npm run art:generate` | Regenerate `public/species/*.svg` |
| `npm run smoke` | End-to-end smoke test against a running instance |

---

## Configuration

All configuration is environment variables. For local development they live in
`.env` (copy `.env.example`); for Docker they are set in `docker-compose.yml`.

`src/lib/env.ts` reads and validates them in one place, so nothing else in the
codebase reads `process.env` directly.

---

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `file:./prisma/dev.db` | SQLite database location. Use an absolute path in Docker (`file:/app/data/catchbook.db`) so the file lands on the mounted volume. |
| `UPLOAD_DIR` | `./data/uploads` | Directory for uploaded catch photos. Must be writable and included in backups. |
| `SITE_URL` | `http://localhost:3000` | Public origin, used for canonical URLs, Open Graph tags and `sitemap.xml`. Set this to the address anglers actually use. |
| `PORT` | `3000` | Port the server listens on. |
| `HOST_PORT` | `3000` | Compose only: host port mapped to the container. |
| `SESSION_COOKIE_NAME` | `catchbook_session` | Name of the session cookie. |
| `SESSION_DURATION_DAYS` | `30` | Session lifetime. Refreshed automatically while a user stays active. |
| `MAX_UPLOAD_BYTES` | `8388608` (8 MB) | Per-file upload limit. |
| `MAX_PHOTOS_PER_CATCH` | `8` | Maximum photos per catch. |
| `IMAGE_MAX_EDGE` | `1600` | Longest edge of the stored display image, in pixels. |
| `THUMB_MAX_EDGE` | `480` | Longest edge of the generated thumbnail. |
| `SEED_ON_START` | `true` | Docker only: re-run the (idempotent) species seed on every container start. |
| `ALLOW_DEMO_DATA` | unset | Must be `true` to let the demo script run when `NODE_ENV=production`. |
| `NODE_ENV` | — | `production` enables secure cookies. Set automatically in Docker. |

> **Secure cookies:** with `NODE_ENV=production` the session cookie is marked
> `Secure`, so the browser only sends it over HTTPS. If you expose Catchbook over
> plain HTTP on your LAN, either use `http://` with a reverse proxy terminating
> TLS, or be aware that login will not persist until you serve it over HTTPS.

---

## Database

Catchbook uses **SQLite** through **Prisma**. There is no separate database
container: the entire database is one file inside your data directory.

### Initialising

Docker does this for you on first start. Manually:

```bash
npm run db:deploy       # apply migrations (production)
npm run db:migrate      # create a new migration (development, after schema edits)
npm run db:seed         # load regions and species
```

### Resetting

```bash
npm run db:reset        # drops everything, re-migrates, re-seeds
```

In Docker, delete the database file and restart:

```bash
docker compose down
rm ./data/catchbook.db
docker compose up -d
```

### Schema

```
User ──< Catch >── FishSpecies >── Region
           │
           └──< CatchPhoto
```

| Model | Notes |
| --- | --- |
| `User` | `email` (private, unique), `passwordHash`, `displayName` (unique — the only public identity), `locale` |
| `Session` | Stores the SHA-256 digest of the session token, never the token itself |
| `Region` | `code`, `nameDe`, `nameEn` — the extension point for further regions |
| `FishSpecies` | Per-language names and descriptions, `scientificName`, `image`, `active`, `regionId` |
| `Catch` | `caughtAt`, optional `lengthMm` / `weightG`, private `location` and `privateNote` |
| `CatchPhoto` | `path`, `thumbPath`, dimensions, `sortOrder` (0 = cover image) |

Lengths are stored as integer **millimetres** and weights as integer **grams**.
Users always enter and read centimetres and kilograms; integers keep record
comparisons and tie-breaks exact rather than at the mercy of float rounding.

**There are no record tables.** Personal bests, community records and the top 10
are derived from the `Catch` rows on every read. That is what makes deletion
correct for free: remove a record catch and the next-biggest simply becomes the
answer, with no reconciliation step that could be missed.

### Moving to PostgreSQL later

Nothing in the application uses SQLite-specific SQL — all data access goes
through Prisma. To switch: change the `provider` in `prisma/schema.prisma` to
`postgresql`, swap `@prisma/adapter-better-sqlite3` for the Postgres adapter in
`src/lib/db.ts`, regenerate the migrations, and add a database service to
`docker-compose.yml`.

---

## Seed data and demo data

### Seed data (always)

`npm run db:seed` loads one region (**Bavaria**) and **20 Bavarian fish species**:

Hecht · Zander · Wels · Flussbarsch · Karpfen · Schleie · Aal · Bachforelle ·
Regenbogenforelle · Äsche · Huchen · Seeforelle · Seesaibling · Renke · Barbe ·
Nase · Döbel · Rapfen · Rotauge · Brachse

Each has a German, English and scientific name, a description in both languages,
and an illustration. The seed is **idempotent** — it upserts by `Region.code` and
`FishSpecies.slug`, so re-running it after adding species updates the catalogue
without touching anyone's catches.

To add a species or a whole region, edit `prisma/seed-data/species.ts`, run
`npm run art:generate`, then `npm run db:seed`. No application code changes.

### Demo data (opt-in, clearly labelled)

A production instance should never contain invented records — a leaderboard is
only worth reading if every row is a real catch. Demo data is therefore a
separate, opt-in script:

```bash
npm run db:demo         # 4 demo anglers, 17 catches
npm run db:demo:clear   # remove them again
```

Every demo account is named `[Demo] …` so it is obvious wherever it appears, and
the script refuses to run when `NODE_ENV=production` unless `ALLOW_DEMO_DATA=true`.

---

## Photo storage

Photos are written to `UPLOAD_DIR` as WebP, in two sizes (display and thumbnail),
sharded by year and month.

Every upload is **decoded and re-encoded server-side** rather than stored as
received. That does three jobs at once:

- it proves the bytes really are an image, so the declared MIME type is never
  trusted — a renamed script cannot survive the round-trip;
- it **strips EXIF**, which routinely carries GPS coordinates. Catchbook promises
  that a fishing spot stays private, and a geotagged photo would break that
  promise more thoroughly than the location field ever could;
- it normalises orientation and size, so a 12 MP phone photo is not shipped back
  to a phone on a riverbank.

Photos are served from `/uploads/<photoId>` by a route that checks ownership on
every request. Nothing in the public part of the app displays a photo.

The storage backend is behind a small interface (`src/server/storage.ts`), so
replacing local disk with object storage later means adding one implementation
and changing one factory function — no call site has to know.

---

## Start and stop

```bash
docker compose up -d          # start (and build on first run)
docker compose stop           # stop, keep containers
docker compose start          # start again
docker compose restart        # restart
docker compose down           # stop and remove containers (data is kept)
docker compose logs -f app    # follow logs
```

Your data lives in `./data` on the host and survives `down`, rebuilds and
upgrades. To start a machine at boot, Docker's `restart: unless-stopped` policy
(already set) is enough once the Docker service itself is enabled.

---

## Backup and restore

Everything Catchbook owns is in **one directory**:

```
data/
├── catchbook.db      # the whole database
└── uploads/          # every photo, in two sizes
```

### Backup

Stop the container first so the database file is not mid-write:

```bash
docker compose stop
tar czf catchbook-backup-$(date +%F).tar.gz data/
docker compose start
```

For a backup without downtime, use SQLite's own consistent copy:

```bash
docker compose exec app sh -c \
  "sqlite3 /app/data/catchbook.db \".backup '/app/data/backup.db'\"" \
  || echo "sqlite3 CLI not present in the image — use the stop/copy method above"
tar czf catchbook-backup-$(date +%F).tar.gz data/
```

A nightly cron job on the Pi is a sensible habit:

```cron
30 3 * * * cd /home/pi/catchbook && docker compose stop && \
  tar czf /mnt/backup/catchbook-$(date +\%F).tar.gz data/ && docker compose start
```

### Restore

```bash
docker compose down
rm -rf data/
tar xzf catchbook-backup-2026-08-29.tar.gz
docker compose up -d
```

---

## Updating

```bash
cd catchbook
git pull
docker compose build
docker compose up -d
```

The entrypoint applies any new migrations and refreshes the species catalogue on
start; both steps are idempotent, so a restart is always safe and your catches
are never touched. **Take a backup before a major update anyway.**

---

## Raspberry Pi deployment

Tested target: Raspberry Pi 4 or 5 with a 64-bit OS (Raspberry Pi OS Bookworm
64-bit or Ubuntu Server 24.04 ARM64).

### 1. Install Docker

```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
# log out and back in so the group membership applies
```

### 2. Deploy

```bash
git clone <your-repository-url> ~/catchbook
cd ~/catchbook
echo "SITE_URL=http://raspberrypi.local:3000" > .env
docker compose up -d
```

The first build takes roughly 5–15 minutes on a Pi 4 — most of it is `npm ci`
and the Next.js build. Later builds reuse Docker's layer cache.

### 3. Notes specific to the Pi

- **Use a 64-bit OS.** The image is `linux/arm64`; a 32-bit Raspberry Pi OS will
  not run it.
- **Native modules.** `sharp` and `better-sqlite3` both publish `linux/arm64`
  prebuilt binaries for glibc, which is why the image is Debian-based rather than
  Alpine — on Alpine (musl) they would compile from source. The build toolchain
  is present anyway, so an unusual architecture still succeeds; it just takes
  longer.
- **Prefer an SSD over an SD card.** Image processing and SQLite writes are the
  two things a Pi's SD card is worst at, and SD cards wear out.
- **Memory.** The container is capped at 1 GB in `docker-compose.yml`. Resizing
  an 8 MP photo needs roughly 150–250 MB transiently; lower `IMAGE_MAX_EDGE` if
  you are running on a 2 GB Pi and see the container being killed.
- **Reaching it from other devices.** `raspberrypi.local` works from most phones
  and laptops on the same network. For access from outside your home, put a
  reverse proxy with TLS (Caddy or nginx) in front of it — and remember that
  `NODE_ENV=production` marks the session cookie `Secure`, so HTTPS is required
  for login to persist.

---

## Testing

```bash
npm test              # unit + integration (120 tests)
npm run typecheck     # TypeScript
npm run smoke         # end-to-end against a running server
```

**Unit tests** (`tests/unit/`) cover the pure logic with no I/O: the ranking and
tie-break rules, every validation schema, unit conversion and locale formatting,
password hashing, storage-key path-traversal defence, rate limiting, and
dictionary parity between German and English (matching keys, no empty strings,
identical placeholders).

**Integration tests** (`tests/integration/`) run against a real SQLite database
built from the actual migrations, so they exercise the real Prisma queries rather
than mocks. They cover registration and login, the full catch lifecycle,
ownership enforcement, and the record logic in depth: independence of the length
and weight records, catches without a measurement, ties, deleted record holders,
deleted users, cleared measurements, the top 10 re-ranking after a deletion, the
community comparison shown on a catch (including that its rank agrees with the
leaderboard), and the top-10 placement count.

**The smoke test** (`scripts/smoke-test.sh`) walks the whole user journey over
real HTTP against a running instance — register, log in, create catches, upload
photos, read the personal and public views, watch a record change hands, delete
it and watch it change back — plus the access-control checks that one angler
cannot read, edit or delete another's data. It needs a freshly seeded database
and will tell you if it does not have one:

```bash
npm run db:reset
npm run dev
# in another terminal:
BASE=http://localhost:3000 DATABASE_URL=file:./prisma/dev.db npm run smoke
```

---

## Project structure

```
catchbook/
├── prisma/
│   ├── schema.prisma            # data model
│   ├── migrations/              # applied by `db:deploy`
│   ├── seed.ts                  # regions + species (idempotent)
│   ├── demo.ts                  # opt-in, clearly-labelled demo data
│   └── seed-data/species.ts     # THE fish catalogue — edit here to add species
├── public/
│   ├── species/                 # generated species illustrations
│   └── fonts/                   # self-hosted Manrope (variable, latin + latin-ext)
├── scripts/
│   ├── generate-species-art.ts  # draws public/species/*.svg
│   └── smoke-test.sh            # end-to-end HTTP journey
├── src/
│   ├── app/
│   │   ├── [locale]/            # every page, per language
│   │   │   ├── page.tsx         # landing page
│   │   │   ├── species/         # public catalogue + detail with top 10
│   │   │   ├── records/         # public community records
│   │   │   ├── dashboard/       # private: "Meine Sammlung" — stats, filters, grid
│   │   │   ├── profile/         # private: identity, progress, records, settings
│   │   │   ├── catchbook/       # private: list, detail, new, edit
│   │   │   ├── login/ register/
│   │   │   ├── error.tsx  not-found.tsx
│   │   ├── api/                 # JSON endpoints (auth, catches, photos, health)
│   │   ├── uploads/[...segments]/ # owner-only photo delivery
│   │   ├── sitemap.ts  robots.ts  globals.css
│   ├── components/              # UI, shared between pages
│   ├── i18n/
│   │   ├── config.ts            # locales
│   │   └── dictionaries/        # de.ts (source of truth), en.ts (typed against it)
│   ├── lib/                     # env, db, validation, units, api helpers
│   ├── server/
│   │   ├── auth/                # password hashing, sessions, guards
│   │   ├── services/            # catches, records, species, photos, users
│   │   └── storage.ts           # photo storage interface + local disk
│   └── proxy.ts                 # locale routing
├── tests/{unit,integration}/
├── Dockerfile  docker-compose.yml  docker-entrypoint.sh
└── .env.example
```

---

## Design

The interface follows the Claude Design mockups for Catchbook (Login, Fischarten,
Fang hinzufügen, Fangdetail, Profil — mobile 390px and desktop 1280px).

**Tokens.** Every colour, radius, shadow and font in the app is declared once, in
the `@theme` block of `src/app/globals.css`. Nothing else hard-codes a colour, so
a rebrand is a change to that block alone.

| | |
| --- | --- |
| Brand | `#274C77` navy, `#1D3A5C` on hover |
| Ground | `#EFF2F5` page, `#FFFFFF` cards, `#E7ECEF` tint |
| Text | `#12171C` ink, `#3C4A57`–`#68757F` slate |
| Lines | `#DCE3E8`, `#C9D3DB` |
| Type | Manrope 400–800 |

**Fonts are self-hosted.** Manrope is a variable font, so two `woff2` files in
`public/fonts/` (~40 KB total) cover every weight. They are served from the app
rather than from Google Fonts, because a Raspberry Pi install must work without
outbound internet and a webfont request to a third party is exactly the kind of
dependency this project avoids.

**Navigation follows the mockups' two shapes.** On desktop, a top bar with a pill
nav, the language switch, the primary "+ Fang" action and the profile avatar. On
phones, a fixed bottom tab bar (Start · Arten · **+** · Rekorde · Profil) with the
raised centre action, so logging a catch is one thumb-reach away while standing at
the water. The tab bar only renders for signed-in anglers — a visitor has nothing
to log — and the credential screens drop the app chrome entirely, because the
split panel carries its own wordmark.

**Two screens go beyond a re-skin**, both built on data the app already had:

- The **catch detail** places each catch against the community: the record, who
  holds it, the catch's rank, and a bar showing how close it came
  (`compareCatchToCommunity`). The rank uses the same tie-break as the
  leaderboards, so the two can never disagree.
- The **profile** shows how many species the angler holds a top-10 placement in
  (`countTop10Placements`), alongside collection progress and personal bests.

## Architecture notes

**Stack:** Next.js 16 (App Router, React 19), TypeScript, Prisma 7, SQLite,
Tailwind CSS v4, Zod, sharp, Vitest. One process, one container.

**Why SQLite rather than PostgreSQL.** The stated priority is simplicity over
scalability, and the target is a Raspberry Pi in someone's house. SQLite removes
a container, a network hop, a set of credentials and roughly 100 MB of RAM;
backup becomes a file copy; there is no connection pool to tune. Catchbook is
read-heavy with a handful of writers, which is exactly SQLite's strength. The
migration path to PostgreSQL is documented above and deliberately short.

**Why no record tables.** Storing records would mean recomputing them on every
create, edit and delete, and any missed path leaves a permanently wrong
leaderboard. Deriving them makes the correct answer the only possible answer.
Community records cost two queries per metric regardless of species count (a
grouped `MAX`, then a lookup of the catches sitting on those maxima); the top 10
is a single indexed query.

**Ties** are broken by the earlier `createdAt`, then by `id`. The first angler to
document a given size keeps the higher rank, and the order is total, so the same
data always produces the same leaderboard. The rule exists in exactly one place
(`rankingSpecs` in `src/server/services/records.ts`) and the SQL `orderBy`
clauses and the in-memory comparator both use it.

**Authentication** is session-based: a random token in an `httpOnly`, `SameSite=Lax`
cookie, with only its SHA-256 digest stored in the database. A leaked database
therefore hands out no usable sessions, and logout takes effect immediately —
unlike a self-contained JWT. Passwords use scrypt from Node's standard library:
memory-hard, no native module, and therefore no ARM64 build surprises.

**Authorisation** is enforced by the query, not by a branch. Every mutating
service takes the acting user id and scopes its `where` clause by it, so a
request for someone else's catch finds nothing and cannot be talked into finding
something by a later code path that forgets to check. Foreign resources return
404, not 403, so the API never confirms that an id exists.

**Privacy.** `location` and `privateNote` are read by exactly one component, the
owner's catch detail page. Public queries use an explicit `select` that cannot
return them. Photos are owner-only and EXIF is stripped on upload.

**Internationalisation.** Every string lives in `src/i18n/dictionaries/`. The
German dictionary is the source of truth; the `Dictionary` type is derived from
it, so adding a key there makes English fail to compile until it is translated. A
test also asserts key parity and placeholder consistency. Each language has its
own URL prefix (`/de`, `/en`), which keeps both crawlable.

---

## Replacing the artwork

The species illustrations in `public/species/` are **original placeholder
artwork generated by this project**, drawn from the shape parameters in
`prisma/seed-data/species.ts` by `scripts/generate-species-art.ts`. They were
generated rather than sourced so that every image in this repository is
unambiguously licensed with it — no photograph of uncertain provenance.

They are clearly stylised and are meant to be replaced with real photographs when
you have licensed ones. To swap them:

1. Put your images in `public/species/` (e.g. `hecht.jpg`).
2. Change the `image` field written by `prisma/seed.ts` to point at the new file
   (it currently writes `/species/<slug>.svg`).
3. Re-run `npm run db:seed`.
4. Drop the `unoptimized` flag in `src/components/species-image.tsx` so raster
   images go through Next's image optimiser.
5. Update the credit line in `src/i18n/dictionaries/*.ts` (`footer.imageCredit`).

---

## Known limitations

These are deliberate MVP boundaries or honest gaps, not oversights:

- **The Docker build has not been executed.** It was written and reviewed but no
  Docker daemon was available on the development machine. What *was* verified is
  the harder half: the production build runs correctly with all dev-only
  dependencies removed from `node_modules` (exactly what `npm ci --omit=dev`
  produces), the Prisma CLI loads its TypeScript config without the `typescript`
  package present, migrations and the seed run against an absolute
  `file:/…` database path, and the full end-to-end journey passes against
  `next start`. Please run `docker compose build` once before trusting it.
- **Rate limiting is per process and in memory.** Correct for one container on a
  Pi; it would need to move to the database or a shared cache behind multiple
  replicas.
- **Species search is filtered in memory** after a database query on the region.
  This is intentional — matching across German, English and scientific names
  while ignoring case and umlauts is not something SQLite's `LIKE` does correctly
  — and the catalogue is bounded at tens of rows per region. A catalogue of
  thousands would want a proper index.
- **The add-catch screen has no live preview panel.** The desktop mockup shows
  the form beside a card previewing the catch as you type. The form's inputs are
  uncontrolled, which is what keeps the "log it in 30 seconds" flow simple and
  fast; wiring a preview means making every field controlled, and that was not a
  trade worth making for a panel that repeats what the user just typed. The rest
  of that screen — the two-column layout, the unit suffixes inside the fields,
  the dashed drop zone — follows the mockup.
- **The profile's settings list is one row.** The mockups also show units,
  catch visibility, notifications and an account/data screen. None of those are
  implemented, so rather than render dead controls the profile lists only the
  language row plus logout. The layout has room for the rest.
- **No admin UI.** The catalogue is maintained through `prisma/seed-data/` and
  the seed script, as specified. The code is structured so an admin area can be
  added without touching the data model.
- **No password reset, no email verification.** Both need an SMTP server, which
  would be the first external dependency in an otherwise self-contained app.
  A self-hosted instance with a handful of anglers can reset a password directly
  in the database.
- **No image EXIF orientation for HEIC.** Only JPEG, PNG and WebP are accepted.
  iPhones convert HEIC to JPEG on upload through a web form by default, but a
  user who has changed that setting will see a rejection.
- **The top 10 lists catches, not anglers.** One angler can hold several slots.
  That is the honest reading of "the ten biggest fish"; if you want one row per
  angler, that is a change to `getSpeciesLeaderboard`.
- **`npm audit` reports one advisory** (`deepmerge-ts`, reachable only through
  the Prisma CLI's own config loader, which parses a file from this repository).
  There is no non-breaking fix published; it is not on any request path.

---

## Next steps

Sensible things to build next, roughly in order of value:

1. **Password reset** via SMTP, plus email verification.
2. **An admin area** for the species catalogue, so a new region does not need a
   deploy — the data model already supports it.
3. **Filters and sorting in the catchbook**: by species, by year, by size.
4. **A public angler profile** — opt-in, showing only species and personal bests.
5. **Export**: CSV or a printable PDF of a season, which anglers in Germany often
   need for their association's records.
6. **PWA / offline capture**, so a catch can be logged at the water with no
   signal and synced later. This is the single biggest usability win for the
   "standing on the bank" case the app is designed around.
7. **Postgres option** for anyone who outgrows a single Pi.

---

## License

Add the license you intend to publish under. The species illustrations in
`public/species/` are original to this project and are covered by whatever
license you choose.
