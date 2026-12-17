ALTER TABLE "rewards" ADD COLUMN "counts_from" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
-- Rewards that already exist keep counting every badge, so no progress bar moves backwards.
UPDATE "rewards" SET "counts_from" = '1970-01-01T00:00:00Z';
