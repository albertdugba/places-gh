ALTER TABLE "place_reports" ADD COLUMN "proposed_name" text;--> statement-breakpoint
ALTER TABLE "place_reports" ADD COLUMN "proposed_category" text;--> statement-breakpoint
ALTER TABLE "place_reports" ADD COLUMN "proposed_location" geography(Point, 4326);--> statement-breakpoint
ALTER TABLE "place_reports" ADD COLUMN "client_hash" text NOT NULL;--> statement-breakpoint
ALTER TABLE "place_reports" ADD COLUMN "review_note" text;--> statement-breakpoint
ALTER TABLE "places" ADD COLUMN "locked_fields" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
CREATE INDEX "place_reports_client_idx" ON "place_reports" USING btree ("client_hash","created_at");--> statement-breakpoint
CREATE INDEX "place_reports_place_idx" ON "place_reports" USING btree ("place_id");