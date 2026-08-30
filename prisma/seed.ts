/**
 * Seeds regions and the fish catalogue.
 *
 * The seed is idempotent: it upserts by the natural keys (`Region.code`,
 * `FishSpecies.slug`), so running it again after adding species updates the
 * catalogue without touching anyone's catches.
 *
 * It never creates users or catches. Records shown in the app are always real
 * data — see `prisma/demo.ts` for the separate, clearly-labelled demo dataset.
 */
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";
import { seedRegions } from "./seed-data/species";

const url = process.env.DATABASE_URL ?? "file:./prisma/dev.db";
const prisma = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });

async function main(): Promise<void> {
  let speciesCount = 0;

  for (const region of seedRegions) {
    const regionRow = await prisma.region.upsert({
      where: { code: region.code },
      create: { code: region.code, nameDe: region.nameDe, nameEn: region.nameEn },
      update: { nameDe: region.nameDe, nameEn: region.nameEn },
    });

    for (const species of region.species) {
      await prisma.fishSpecies.upsert({
        where: { slug: species.slug },
        create: {
          slug: species.slug,
          regionId: regionRow.id,
          nameDe: species.nameDe,
          nameEn: species.nameEn,
          scientificName: species.scientificName,
          descriptionDe: species.descriptionDe,
          descriptionEn: species.descriptionEn,
          image: `/species/${species.slug}.svg`,
          active: true,
        },
        update: {
          regionId: regionRow.id,
          nameDe: species.nameDe,
          nameEn: species.nameEn,
          scientificName: species.scientificName,
          descriptionDe: species.descriptionDe,
          descriptionEn: species.descriptionEn,
          image: `/species/${species.slug}.svg`,
        },
      });
      speciesCount += 1;
    }

    console.log(`Seeded region "${region.nameEn}" with ${region.species.length} species.`);
  }

  console.log(`Done: ${seedRegions.length} region(s), ${speciesCount} species.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => {
    void prisma.$disconnect();
  });
