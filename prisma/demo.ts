/**
 * Optional demo dataset — NOT part of `npm run db:seed`.
 *
 * A production Catchbook must never contain invented records: a leaderboard is
 * only worth reading if every row is a real catch. So this script is separate,
 * opt-in, refuses to run when NODE_ENV is production unless explicitly forced,
 * and labels everything it creates.
 *
 * Every account it creates is prefixed with `[Demo]` in its display name, so
 * demo entries are obvious wherever they appear, and `npm run db:demo:clear`
 * removes exactly those accounts and their catches again.
 *
 *   npm run db:demo         # add the demo anglers and their catches
 *   npm run db:demo:clear   # remove them again
 */
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";
import { hashPassword } from "../src/server/auth/password";

const DEMO_PREFIX = "[Demo] ";
const DEMO_EMAIL_DOMAIN = "demo.catchbook.invalid";
const DEMO_PASSWORD = "demo-angler-2026";

const url = process.env.DATABASE_URL ?? "file:./prisma/dev.db";
const prisma = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });

interface DemoCatch {
  species: string;
  date: string;
  lengthCm?: number;
  weightKg?: number;
  location?: string;
  note?: string;
}

const demoAnglers: { name: string; catches: DemoCatch[] }[] = [
  {
    name: "Anna",
    catches: [
      { species: "hecht", date: "2026-05-18", lengthCm: 96, weightKg: 8.4, location: "Chiemsee", note: "Abends an der Krautkante." },
      { species: "flussbarsch", date: "2026-06-02", lengthCm: 34, weightKg: 0.62, location: "Chiemsee" },
      { species: "bachforelle", date: "2026-04-21", lengthCm: 41, weightKg: 0.85, location: "Traun" },
      { species: "aesche", date: "2026-06-14", lengthCm: 38 },
    ],
  },
  {
    name: "Max",
    catches: [
      { species: "hecht", date: "2026-07-03", lengthCm: 112, weightKg: 11.8, location: "Ammersee", note: "Größter Hecht bisher." },
      { species: "zander", date: "2026-07-19", lengthCm: 78, weightKg: 4.9, location: "Donau bei Straubing" },
      { species: "wels", date: "2026-08-02", lengthCm: 168, weightKg: 42.5, location: "Donau" },
      { species: "karpfen", date: "2026-06-28", weightKg: 14.2, location: "Weiher" },
    ],
  },
  {
    name: "Thomas",
    catches: [
      { species: "hecht", date: "2026-06-11", lengthCm: 104, weightKg: 9.6, location: "Starnberger See" },
      { species: "regenbogenforelle", date: "2026-05-05", lengthCm: 46, weightKg: 1.3 },
      { species: "huchen", date: "2026-03-02", lengthCm: 92, weightKg: 7.1, location: "Isar" },
      { species: "doebel", date: "2026-07-22", lengthCm: 52 },
    ],
  },
  {
    name: "Lena",
    catches: [
      { species: "hecht", date: "2026-08-09", lengthCm: 88, weightKg: 6.2 },
      { species: "schleie", date: "2026-07-01", lengthCm: 44, weightKg: 1.9, location: "Altwasser" },
      { species: "barbe", date: "2026-06-19", lengthCm: 64, weightKg: 3.4, location: "Isar" },
      { species: "renke", date: "2026-05-30", lengthCm: 42, weightKg: 0.95, location: "Ammersee" },
      { species: "flussbarsch", date: "2026-08-12", lengthCm: 41, weightKg: 0.9 },
    ],
  },
];

async function add(): Promise<void> {
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  let created = 0;

  for (const angler of demoAnglers) {
    const displayName = `${DEMO_PREFIX}${angler.name}`;
    const email = `${angler.name.toLowerCase()}@${DEMO_EMAIL_DOMAIN}`;

    const user = await prisma.user.upsert({
      where: { email },
      create: { email, displayName, passwordHash, locale: "de" },
      update: { displayName },
      select: { id: true },
    });

    // Replace rather than accumulate, so re-running does not multiply catches.
    await prisma.catch.deleteMany({ where: { userId: user.id } });

    for (const entry of angler.catches) {
      const species = await prisma.fishSpecies.findUnique({
        where: { slug: entry.species },
        select: { id: true },
      });
      if (!species) {
        console.warn(`  ! unknown species "${entry.species}" — skipped`);
        continue;
      }

      await prisma.catch.create({
        data: {
          userId: user.id,
          speciesId: species.id,
          caughtAt: new Date(`${entry.date}T00:00:00.000Z`),
          lengthMm: entry.lengthCm === undefined ? null : Math.round(entry.lengthCm * 10),
          weightG: entry.weightKg === undefined ? null : Math.round(entry.weightKg * 1000),
          location: entry.location ?? null,
          privateNote: entry.note ?? null,
        },
      });
      created += 1;
    }

    console.log(`  ${displayName}: ${angler.catches.length} catches`);
  }

  console.log(
    `\nAdded ${demoAnglers.length} demo anglers and ${created} catches.\n` +
      `All demo accounts share the password "${DEMO_PASSWORD}" and are named with the "${DEMO_PREFIX.trim()}" prefix.\n` +
      `Remove them again with: npm run db:demo:clear`,
  );
}

async function clear(): Promise<void> {
  const { count } = await prisma.user.deleteMany({
    where: { email: { endsWith: `@${DEMO_EMAIL_DOMAIN}` } },
  });
  // Catches and photo rows cascade from the user.
  console.log(`Removed ${count} demo angler(s) and everything they had logged.`);
}

async function main(): Promise<void> {
  const mode = process.argv[2] === "clear" ? "clear" : "add";

  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_DATA !== "true") {
    console.error(
      "Refusing to touch demo data with NODE_ENV=production.\n" +
        "Community records are meant to be real catches. Set ALLOW_DEMO_DATA=true only if you are certain.",
    );
    process.exit(1);
  }

  if (mode === "clear") {
    await clear();
    return;
  }

  console.log("Adding clearly-labelled demo data:\n");
  await add();
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => {
    void prisma.$disconnect();
  });
