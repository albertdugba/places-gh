DROP INDEX "place_sources_place_idx";--> statement-breakpoint
DROP INDEX "places_category_region_idx";--> statement-breakpoint
CREATE INDEX "place_sources_place_source_idx" ON "place_sources" USING btree ("place_id","source");--> statement-breakpoint
CREATE INDEX "places_category_idx" ON "places" USING btree ("category" text_pattern_ops,"region_id");--> statement-breakpoint
CREATE INDEX "places_alt_names_idx" ON "places" USING btree ("id") WHERE "places"."alt_names" <> '{}';--> statement-breakpoint
CREATE INDEX "places_denomination_idx" ON "places" USING btree (("attributes"->>'denomination')) WHERE "places"."attributes"->>'denomination' IS NOT NULL;--> statement-breakpoint
ANALYZE "places";--> statement-breakpoint
ANALYZE "place_sources";
