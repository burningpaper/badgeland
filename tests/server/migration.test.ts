import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

const sqlOf = (file: string) => readFileSync(path.join(process.cwd(), "drizzle", file), "utf8").split("--> statement-breakpoint");

describe("migration 0001 (rewards count from when they were added)", () => {
  it("keeps existing rewards counting every badge, so no progress bar moves backwards", async () => {
    const pg = new PGlite();
    for (const statement of sqlOf("0000_green_shadow_king.sql")) await pg.exec(statement);
    const category = await pg.query<{ id: string }>(`insert into categories (name, colour) values ('Bedtime', '#7B3FF2') returning id`);
    await pg.query(
      `insert into rewards (name, colour, target_type, target_category_id, required_count) values ('Movie night', '#FF7A1A', 'category', $1, 5)`,
      [category.rows[0].id],
    );
    for (const statement of sqlOf("0001_rewards_counts_from.sql")) await pg.exec(statement);

    const { rows } = await pg.query<{ counts_from: Date }>(`select counts_from from rewards`);
    expect(rows[0].counts_from.getTime()).toBe(0);
    const added = await pg.query<{ counts_from: Date }>(
      `insert into rewards (name, colour, target_type, target_category_id, required_count) values ('Park', '#FF7A1A', 'category', $1, 3) returning counts_from`,
      [category.rows[0].id],
    );
    expect(Date.now() - added.rows[0].counts_from.getTime()).toBeLessThan(60_000);
    await pg.close();
  });
});
