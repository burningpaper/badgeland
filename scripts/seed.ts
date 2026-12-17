/** `npm run seed` — fill an empty database with the design's sample world. */
import { getDb } from "../src/db/client";
import { seedDemo } from "../src/db/seed";
import { categories } from "../src/db/schema";

async function main() {
  const db = await getDb();
  const existing = await db.select({ id: categories.id }).from(categories).limit(1);
  if (existing.length > 0) {
    console.log("The database already has categories, so seeding was skipped.");
    return;
  }
  await seedDemo(db);
  console.log("Seeded the sample world: Bedtime, Mornings and Kindness.");
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error("Seeding failed:", error);
    process.exit(1);
  },
);
