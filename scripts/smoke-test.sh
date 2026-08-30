#!/usr/bin/env bash
#
# End-to-end smoke test for a running Catchbook instance.
#
# Walks the whole "definition of done" journey against real HTTP: register, log
# in, create catches, upload photos, read the personal and public views, watch a
# record change hands, delete it and watch it change back — plus the access
# control checks that one angler cannot touch another's data.
#
# Usage:
#   npm run dev                      # or docker compose up -d
#   BASE=http://localhost:3000 \
#   DATABASE_URL=file:./prisma/dev.db \
#     bash scripts/smoke-test.sh
#
# It writes to the database it talks to, so point it at a development or staging
# instance, never at a production one.
set -uo pipefail

BASE="${BASE:-http://127.0.0.1:3000}"
# A project-relative scratch directory, not the system temp dir: under Git Bash on
# Windows a `mktemp -d` path is a POSIX path that native Node cannot open, and the
# fixture images below are written by Node.
TMP="$(mktemp -d ./.smoke-XXXXXX)"
trap 'rm -rf "$TMP"' EXIT
A="$TMP/cookies-a.txt"
B="$TMP/cookies-b.txt"

# Unique identities so the script can be run repeatedly against the same database.
STAMP="$(date +%s)$$"
EMAIL_A="anna+${STAMP}@example.com"
EMAIL_B="max+${STAMP}@example.com"
NAME_A="Anna ${STAMP}"
NAME_B="Max ${STAMP}"
PASS_A="petriheil2026"
PASS_B="hechtjaeger2026"

pass=0
fail=0

check() { # check <label> <actual> <expected>
  if [ "$2" = "$3" ]; then echo "  PASS  $1 ($2)"; pass=$((pass + 1));
  else echo "  FAIL  $1 — got '$2', expected '$3'"; fail=$((fail + 1)); fi
}
contains() { # contains <label> <haystack> <needle>
  if printf '%s' "$2" | grep -qF "$3"; then echo "  PASS  $1"; pass=$((pass + 1));
  else echo "  FAIL  $1 — missing '$3'"; fail=$((fail + 1)); fi
}
absent() { # absent <label> <haystack> <needle>   (privacy assertions)
  if printf '%s' "$2" | grep -qF "$3"; then echo "  FAIL  $1 — leaked '$3'"; fail=$((fail + 1));
  else echo "  PASS  $1"; pass=$((pass + 1)); fi
}
code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }
json_field() { node -pe "JSON.parse(require('fs').readFileSync(0,'utf8')).$1 ?? ''"; }

# Two species ids are needed to exercise the catalogue. They are read from the
# database because the public API deliberately exposes no id listing.
species_id() {
  node -e "
    const Database = require('better-sqlite3');
    const file = (process.env.DATABASE_URL ?? 'file:./prisma/dev.db').replace(/^file:/, '');
    const db = new Database(file, { readonly: true });
    const row = db.prepare('SELECT id FROM FishSpecies WHERE slug = ?').get('$1');
    process.stdout.write(row ? row.id : '');
  "
}

echo "Catchbook smoke test against $BASE"
echo

# Several assertions are about *community* records, which are global. A database
# that already holds catches would make them depend on leftover data, so the run
# insists on a freshly seeded one.
existing=$(node -e "
  const Database = require('better-sqlite3');
  const file = (process.env.DATABASE_URL ?? 'file:./prisma/dev.db').replace(/^file:/, '');
  try {
    const db = new Database(file, { readonly: true });
    process.stdout.write(String(db.prepare('SELECT COUNT(*) AS n FROM \"Catch\"').get().n));
  } catch { process.stdout.write('-1'); }
")
if [ "$existing" = "-1" ]; then
  echo "  FAIL  could not open the database at DATABASE_URL — is it set and migrated?"
  exit 1
fi
if [ "$existing" != "0" ]; then
  echo "  This database already holds $existing catch(es)."
  echo "  The smoke test asserts on community records, so it needs a clean one:"
  echo "      npm run db:reset      # drops, migrates and re-seeds"
  exit 1
fi

echo "== 1. Registration and validation =="
r=$(curl -s -c "$A" -X POST "$BASE/api/auth/register" -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL_A\",\"password\":\"$PASS_A\",\"displayName\":\"$NAME_A\",\"locale\":\"de\"}")
contains "register first angler" "$r" '"ok":true'
check "duplicate email rejected" "$(code -X POST "$BASE/api/auth/register" \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL_A\",\"password\":\"$PASS_A\",\"displayName\":\"Other ${STAMP}\"}")" 409
check "duplicate display name rejected" "$(code -X POST "$BASE/api/auth/register" \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"other+${STAMP}@example.com\",\"password\":\"$PASS_A\",\"displayName\":\"$NAME_A\"}")" 409
check "weak password rejected" "$(code -X POST "$BASE/api/auth/register" \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"weak+${STAMP}@example.com\",\"password\":\"short\",\"displayName\":\"Weak ${STAMP}\"}")" 422

echo "== 2. Protected areas =="
check "dashboard reachable when signed in" "$(code -b "$A" "$BASE/de/dashboard")" 200
check "catchbook reachable when signed in" "$(code -b "$A" "$BASE/de/catchbook")" 200
check "dashboard redirects when anonymous" "$(code "$BASE/de/dashboard")" 307
check "creating a catch requires a session" "$(code -X POST "$BASE/api/catches" \
  -H 'Content-Type: application/json' -d '{"speciesId":"x","date":"2026-08-01"}')" 401

echo "== 3. Creating catches =="
PIKE=$(species_id hecht)
TROUT=$(species_id bachforelle)
if [ -z "$PIKE" ]; then
  echo "  FAIL  could not read species ids — is DATABASE_URL set and seeded?"
  exit 1
fi
c1=$(curl -s -b "$A" -X POST "$BASE/api/catches" -H 'Content-Type: application/json' \
  -d "{\"speciesId\":\"$PIKE\",\"date\":\"2026-07-14\",\"lengthCm\":\"96\",\"weightKg\":\"8,4\",\"location\":\"Chiemsee Nordufer\",\"privateNote\":\"Abends am Kraut\"}")
CATCH1=$(printf '%s' "$c1" | json_field id)
contains "catch created (German decimal comma accepted)" "$c1" '"id"'
contains "catch without measurements saves" \
  "$(curl -s -b "$A" -X POST "$BASE/api/catches" -H 'Content-Type: application/json' \
    -d "{\"speciesId\":\"$TROUT\",\"date\":\"2026-06-02\"}")" '"id"'
check "negative length rejected" "$(code -b "$A" -X POST "$BASE/api/catches" \
  -H 'Content-Type: application/json' \
  -d "{\"speciesId\":\"$PIKE\",\"date\":\"2026-07-01\",\"lengthCm\":\"-5\"}")" 422
check "future date rejected" "$(code -b "$A" -X POST "$BASE/api/catches" \
  -H 'Content-Type: application/json' -d "{\"speciesId\":\"$PIKE\",\"date\":\"2099-01-01\"}")" 422
check "unknown species rejected" "$(code -b "$A" -X POST "$BASE/api/catches" \
  -H 'Content-Type: application/json' \
  -d '{"speciesId":"does-not-exist","date":"2026-07-01"}')" 422

echo "== 4. Photo upload =="
node -e "
  const sharp = require('sharp');
  (async () => {
    await sharp({ create: { width: 1200, height: 900, channels: 3, background: '#3a6b58' } })
      .jpeg().toFile('$TMP/photo1.jpg');
    await sharp({ create: { width: 800, height: 1200, channels: 4, background: '#7fb0a1' } })
      .png().toFile('$TMP/photo2.png');
    require('fs').writeFileSync('$TMP/fake.jpg', 'not an image at all');
  })();
"
up=$(curl -s -b "$A" -X POST "$BASE/api/catches/$CATCH1/photos" \
  -F "photos=@$TMP/photo1.jpg" -F "photos=@$TMP/photo2.png")
contains "two photos accepted and re-encoded" "$up" '"thumbPath"'
PHOTO1=$(printf '%s' "$up" | json_field 'photos[0].id')
check "owner can fetch the photo" "$(code -b "$A" "$BASE/uploads/$PHOTO1")" 200
check "owner can fetch the thumbnail" "$(code -b "$A" "$BASE/uploads/$PHOTO1/thumb")" 200
check "anonymous visitor cannot fetch it" "$(code "$BASE/uploads/$PHOTO1")" 401
check "a renamed non-image is rejected" "$(code -b "$A" -X POST \
  "$BASE/api/catches/$CATCH1/photos" -F "photos=@$TMP/fake.jpg")" 422

echo "== 5. The angler's own views =="
book=$(curl -s -b "$A" "$BASE/de/catchbook")
contains "catchbook lists the species" "$book" "Hecht"
contains "catchbook shows the owner's location" "$book" "Chiemsee Nordufer"
dash=$(curl -s -b "$A" "$BASE/de/dashboard")
contains "dashboard marks the species as caught" "$dash" "Gefangen"
contains "dashboard shows the personal best length" "$dash" "96 cm"
contains "dashboard shows the personal best weight" "$dash" "8,4 kg"

echo "== 6. Public records keep private data private =="
rec=$(curl -s "$BASE/de/records")
contains "community record shows the length" "$rec" "96 cm"
contains "community record shows the display name" "$rec" "$NAME_A"
absent "location is not public" "$rec" "Chiemsee Nordufer"
absent "private note is not public" "$rec" "Abends am Kraut"
absent "email is not public" "$rec" "$EMAIL_A"
sp=$(curl -s "$BASE/de/species/hecht")
contains "species page lists the catch in its top 10" "$sp" "96 cm"
absent "species page does not leak the location" "$sp" "Chiemsee Nordufer"

echo "== 7. A second angler takes the record =="
curl -s -c "$B" -X POST "$BASE/api/auth/register" -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL_B\",\"password\":\"$PASS_B\",\"displayName\":\"$NAME_B\",\"locale\":\"de\"}" > /dev/null
CATCH3=$(curl -s -b "$B" -X POST "$BASE/api/catches" -H 'Content-Type: application/json' \
  -d "{\"speciesId\":\"$PIKE\",\"date\":\"2026-08-01\",\"lengthCm\":\"112\",\"weightKg\":\"14,2\"}" | json_field id)
rec=$(curl -s "$BASE/de/records")
contains "the new record value appears" "$rec" "112 cm"
contains "the new record holder appears" "$rec" "$NAME_B"
sp=$(curl -s "$BASE/de/species/hecht")
contains "top 10 keeps the previous catch" "$sp" "96 cm"
contains "top 10 shows the new leader" "$sp" "112 cm"

echo "== 8. Access control =="
check "cannot open another angler's catch" "$(code -b "$B" "$BASE/de/catchbook/$CATCH1")" 404
check "cannot edit another angler's catch" "$(code -b "$B" -X PATCH "$BASE/api/catches/$CATCH1" \
  -H 'Content-Type: application/json' \
  -d "{\"speciesId\":\"$PIKE\",\"date\":\"2026-07-14\"}")" 404
check "cannot delete another angler's catch" "$(code -b "$B" -X DELETE "$BASE/api/catches/$CATCH1")" 404
check "cannot delete another angler's photo" "$(code -b "$B" -X DELETE "$BASE/api/photos/$PHOTO1")" 404
check "cannot fetch another angler's photo" "$(code -b "$B" "$BASE/uploads/$PHOTO1")" 404
check "cannot add photos to another angler's catch" "$(code -b "$B" -X POST \
  "$BASE/api/catches/$CATCH1/photos" -F "photos=@$TMP/photo1.jpg")" 404

echo "== 9. Records recalculate after a deletion =="
check "the leader deletes their record catch" "$(code -b "$B" -X DELETE "$BASE/api/catches/$CATCH3")" 200
rec=$(curl -s "$BASE/de/records")
absent "the deleted record is gone" "$rec" "112 cm"
contains "the previous record is restored" "$rec" "96 cm"
contains "the previous holder is restored" "$rec" "$NAME_A"

echo "== 10. Editing and logout =="
check "owner edits their catch" "$(code -b "$A" -X PATCH "$BASE/api/catches/$CATCH1" \
  -H 'Content-Type: application/json' \
  -d "{\"speciesId\":\"$PIKE\",\"date\":\"2026-07-14\",\"lengthCm\":\"99\"}")" 200
rec=$(curl -s "$BASE/de/records")
contains "the edited length becomes the record" "$rec" "99 cm"
absent "the cleared weight leaves the records" "$rec" "8,4 kg"
check "logout redirects home" "$(code -b "$A" -c "$A" -X POST "$BASE/api/auth/logout" -F 'locale=de')" 303
check "protected pages are closed again" "$(code -b "$A" "$BASE/de/dashboard")" 307

echo
echo "PASSED: $pass   FAILED: $fail"
[ "$fail" -eq 0 ]
