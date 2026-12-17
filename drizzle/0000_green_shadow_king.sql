CREATE TYPE "public"."animation_source" AS ENUM('prebuilt', 'generated');--> statement-breakpoint
CREATE TYPE "public"."award_origin" AS ENUM('manual', 'rollup');--> statement-breakpoint
CREATE TYPE "public"."badge_kind" AS ENUM('daily', 'perennial');--> statement-breakpoint
CREATE TYPE "public"."reward_target_type" AS ENUM('badge', 'category');--> statement-breakpoint
CREATE TABLE "animations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text,
	"name" text NOT NULL,
	"level_hint" smallint NOT NULL,
	"source" "animation_source" NOT NULL,
	"prompt" text,
	"recipe" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "animations_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "award_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"note" text,
	"undone_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "awards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"badge_id" uuid NOT NULL,
	"awarded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"origin" "award_origin" NOT NULL,
	"consumed_by_award_id" uuid,
	"collected_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "badges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category_id" uuid NOT NULL,
	"level" smallint NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"icon_svg" text,
	"icon_prompt" text,
	"colour" text NOT NULL,
	"animation_id" uuid,
	"kind" "badge_kind" NOT NULL,
	"daily_limit" integer,
	"is_rollup" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"archived_at" timestamp with time zone,
	CONSTRAINT "badges_level_range" CHECK ("badges"."level" between 1 and 3)
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"colour" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"l1_to_l2_count" integer,
	"l2_to_l3_count" integer,
	"archived_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "level_celebrations" (
	"level" smallint PRIMARY KEY NOT NULL,
	"animation_id" uuid NOT NULL,
	CONSTRAINT "level_celebrations_level" CHECK ("level_celebrations"."level" in (2, 3))
);
--> statement-breakpoint
CREATE TABLE "paired_devices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"label" text NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone,
	"revoked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "reward_unlocks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reward_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"sequence_no" integer NOT NULL,
	"unlocked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"celebrated_at" timestamp with time zone,
	"delivered_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "rewards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"icon_svg" text,
	"icon_prompt" text,
	"colour" text NOT NULL,
	"target_type" "reward_target_type" NOT NULL,
	"target_badge_id" uuid,
	"target_category_id" uuid,
	"level_filter" smallint,
	"required_count" integer NOT NULL,
	"repeatable" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"archived_at" timestamp with time zone,
	CONSTRAINT "rewards_target_shape" CHECK (("rewards"."target_type" = 'badge' and "rewards"."target_badge_id" is not null)
        or ("rewards"."target_type" = 'category' and "rewards"."target_category_id" is not null)),
	CONSTRAINT "rewards_required_positive" CHECK ("rewards"."required_count" > 0)
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"child_name" text DEFAULT 'Explorer' NOT NULL,
	"timezone" text DEFAULT 'UTC' NOT NULL,
	"passcode_hash" text,
	"state_version" integer DEFAULT 0 NOT NULL,
	"failed_attempts" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone,
	CONSTRAINT "settings_single_row" CHECK ("settings"."id" = 1)
);
--> statement-breakpoint
ALTER TABLE "awards" ADD CONSTRAINT "awards_event_id_award_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."award_events"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "awards" ADD CONSTRAINT "awards_badge_id_badges_id_fk" FOREIGN KEY ("badge_id") REFERENCES "public"."badges"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "awards" ADD CONSTRAINT "awards_consumed_by_award_id_awards_id_fk" FOREIGN KEY ("consumed_by_award_id") REFERENCES "public"."awards"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "badges" ADD CONSTRAINT "badges_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "badges" ADD CONSTRAINT "badges_animation_id_animations_id_fk" FOREIGN KEY ("animation_id") REFERENCES "public"."animations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "level_celebrations" ADD CONSTRAINT "level_celebrations_animation_id_animations_id_fk" FOREIGN KEY ("animation_id") REFERENCES "public"."animations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reward_unlocks" ADD CONSTRAINT "reward_unlocks_reward_id_rewards_id_fk" FOREIGN KEY ("reward_id") REFERENCES "public"."rewards"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reward_unlocks" ADD CONSTRAINT "reward_unlocks_event_id_award_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."award_events"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rewards" ADD CONSTRAINT "rewards_target_badge_id_badges_id_fk" FOREIGN KEY ("target_badge_id") REFERENCES "public"."badges"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rewards" ADD CONSTRAINT "rewards_target_category_id_categories_id_fk" FOREIGN KEY ("target_category_id") REFERENCES "public"."categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "awards_badge_idx" ON "awards" USING btree ("badge_id");--> statement-breakpoint
CREATE INDEX "awards_event_idx" ON "awards" USING btree ("event_id");--> statement-breakpoint
CREATE INDEX "badges_category_idx" ON "badges" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "reward_unlocks_reward_idx" ON "reward_unlocks" USING btree ("reward_id");