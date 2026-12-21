/**
 * Badgeworld's whole world, as tables.
 *
 * The shape follows the design doc (§6). A few ideas carry most of the weight:
 * - An `award_event` groups everything one tap caused: the badge, any automatic
 *   level-ups and any reward unlocks. Undo works on whole events.
 * - Awards are never deleted. Level-ups mark the badges they used up with
 *   `consumed_by_award_id`; rewards still count them (progress never goes backwards).
 * - The child only sees awards with `collected_at` and unlocks with `celebrated_at`.
 * - Config rows are archived, not deleted, so history stays intact.
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

export const badgeKind = pgEnum("badge_kind", ["daily", "perennial", "once"]);
export const awardOrigin = pgEnum("award_origin", ["manual", "rollup"]);
export const rewardTargetType = pgEnum("reward_target_type", ["badge", "category"]);
export const animationSource = pgEnum("animation_source", ["prebuilt", "generated"]);

export type Level = 1 | 2 | 3;

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const archivedAt = () => timestamp("archived_at", { withTimezone: true });

export const settings = pgTable(
  "settings",
  {
    id: integer("id").primaryKey().default(1),
    childName: text("child_name").notNull().default("Explorer"),
    timezone: text("timezone").notNull().default("UTC"),
    passcodeHash: text("passcode_hash"),
    stateVersion: integer("state_version").notNull().default(0),
    failedAttempts: integer("failed_attempts").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
  },
  (t) => [check("settings_single_row", sql`${t.id} = 1`)],
);

export const animations = pgTable("animations", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").unique(),
  name: text("name").notNull(),
  levelHint: smallint("level_hint").$type<Level>().notNull(),
  source: animationSource("source").notNull(),
  prompt: text("prompt"),
  recipe: jsonb("recipe").notNull(),
  createdAt: createdAt(),
});

export const categories = pgTable("categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  colour: text("colour").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  l1ToL2Count: integer("l1_to_l2_count"),
  l2ToL3Count: integer("l2_to_l3_count"),
  archivedAt: archivedAt(),
});

export const badges = pgTable(
  "badges",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id),
    level: smallint("level").$type<Level>().notNull(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    iconSvg: text("icon_svg"),
    iconPrompt: text("icon_prompt"),
    colour: text("colour").notNull(),
    animationId: uuid("animation_id").references(() => animations.id),
    kind: badgeKind("kind").notNull(),
    dailyLimit: integer("daily_limit"),
    isRollup: boolean("is_rollup").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    archivedAt: archivedAt(),
  },
  (t) => [
    check("badges_level_range", sql`${t.level} between 1 and 3`),
    index("badges_category_idx").on(t.categoryId),
  ],
);

export const levelCelebrations = pgTable(
  "level_celebrations",
  {
    level: smallint("level").$type<2 | 3>().primaryKey(),
    animationId: uuid("animation_id")
      .notNull()
      .references(() => animations.id),
  },
  (t) => [check("level_celebrations_level", sql`${t.level} in (2, 3)`)],
);

export const pairedDevices = pgTable("paired_devices", {
  id: uuid("id").primaryKey().defaultRandom(),
  label: text("label").notNull(),
  tokenHash: text("token_hash").notNull(),
  createdAt: createdAt(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
});

export const awardEvents = pgTable("award_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt: createdAt(),
  note: text("note"),
  undoneAt: timestamp("undone_at", { withTimezone: true }),
});

export const awards = pgTable(
  "awards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => awardEvents.id),
    badgeId: uuid("badge_id")
      .notNull()
      .references(() => badges.id),
    awardedAt: timestamp("awarded_at", { withTimezone: true }).notNull().defaultNow(),
    origin: awardOrigin("origin").notNull(),
    consumedByAwardId: uuid("consumed_by_award_id").references((): AnyPgColumn => awards.id),
    collectedAt: timestamp("collected_at", { withTimezone: true }),
  },
  (t) => [index("awards_badge_idx").on(t.badgeId), index("awards_event_idx").on(t.eventId)],
);

export const rewards = pgTable(
  "rewards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    iconSvg: text("icon_svg"),
    iconPrompt: text("icon_prompt"),
    colour: text("colour").notNull(),
    targetType: rewardTargetType("target_type").notNull(),
    targetBadgeId: uuid("target_badge_id").references(() => badges.id),
    targetCategoryId: uuid("target_category_id").references(() => categories.id),
    levelFilter: smallint("level_filter").$type<Level>(),
    requiredCount: integer("required_count").notNull(),
    repeatable: boolean("repeatable").notNull().default(false),
    /** Only badges earned from this moment count toward the reward: set when it's created, kept on edits. */
    countsFrom: timestamp("counts_from", { withTimezone: true }).notNull().defaultNow(),
    sortOrder: integer("sort_order").notNull().default(0),
    archivedAt: archivedAt(),
  },
  (t) => [
    check(
      "rewards_target_shape",
      sql`(${t.targetType} = 'badge' and ${t.targetBadgeId} is not null)
        or (${t.targetType} = 'category' and ${t.targetCategoryId} is not null)`,
    ),
    check("rewards_required_positive", sql`${t.requiredCount} > 0`),
  ],
);

export const rewardUnlocks = pgTable(
  "reward_unlocks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    rewardId: uuid("reward_id")
      .notNull()
      .references(() => rewards.id),
    eventId: uuid("event_id")
      .notNull()
      .references(() => awardEvents.id),
    sequenceNo: integer("sequence_no").notNull(),
    unlockedAt: timestamp("unlocked_at", { withTimezone: true }).notNull().defaultNow(),
    celebratedAt: timestamp("celebrated_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
  },
  (t) => [index("reward_unlocks_reward_idx").on(t.rewardId)],
);

export type Settings = typeof settings.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Badge = typeof badges.$inferSelect;
export type Award = typeof awards.$inferSelect;
export type AwardEvent = typeof awardEvents.$inferSelect;
export type Reward = typeof rewards.$inferSelect;
export type RewardUnlock = typeof rewardUnlocks.$inferSelect;
export type Animation = typeof animations.$inferSelect;
export type PairedDevice = typeof pairedDevices.$inferSelect;
