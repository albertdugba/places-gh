CREATE TYPE "public"."assembly_type" AS ENUM('metropolitan', 'municipal', 'district');--> statement-breakpoint
CREATE TYPE "public"."locality_type" AS ENUM('city', 'town', 'village', 'hamlet', 'suburb', 'neighbourhood', 'quarter');--> statement-breakpoint
ALTER TYPE "public"."admin_level" ADD VALUE 'sub_district';--> statement-breakpoint
CREATE TABLE "localities" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"type" "locality_type" NOT NULL,
	"location" geography(Point, 4326) NOT NULL,
	"population" integer,
	"region_id" text,
	"district_id" text,
	"parent_id" text,
	"osm_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "localities_osm_id_unique" UNIQUE("osm_id")
);
--> statement-breakpoint
ALTER TABLE "admin_areas" ADD COLUMN "assembly_type" "assembly_type";--> statement-breakpoint
ALTER TABLE "admin_areas" ADD COLUMN "wikidata_id" text;--> statement-breakpoint
ALTER TABLE "admin_areas" ADD COLUMN "osm_id" text;--> statement-breakpoint
ALTER TABLE "admin_areas" ADD COLUMN "valid_from" date;--> statement-breakpoint
ALTER TABLE "admin_areas" ADD COLUMN "valid_to" date;--> statement-breakpoint
ALTER TABLE "places" ADD COLUMN "locality_id" text;--> statement-breakpoint
ALTER TABLE "places" ADD COLUMN "neighbourhood_id" text;--> statement-breakpoint
ALTER TABLE "localities" ADD CONSTRAINT "localities_region_id_admin_areas_id_fk" FOREIGN KEY ("region_id") REFERENCES "public"."admin_areas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "localities" ADD CONSTRAINT "localities_district_id_admin_areas_id_fk" FOREIGN KEY ("district_id") REFERENCES "public"."admin_areas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "localities" ADD CONSTRAINT "localities_parent_id_localities_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."localities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "localities_location_gist" ON "localities" USING gist ("location");--> statement-breakpoint
CREATE INDEX "localities_name_trgm" ON "localities" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "localities_district_type_idx" ON "localities" USING btree ("district_id","type");--> statement-breakpoint
ALTER TABLE "admin_areas" ADD CONSTRAINT "admin_areas_parent_id_admin_areas_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."admin_areas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_locality_id_localities_id_fk" FOREIGN KEY ("locality_id") REFERENCES "public"."localities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_neighbourhood_id_localities_id_fk" FOREIGN KEY ("neighbourhood_id") REFERENCES "public"."localities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "admin_areas_level_parent_idx" ON "admin_areas" USING btree ("level","parent_id");--> statement-breakpoint
CREATE INDEX "places_district_idx" ON "places" USING btree ("district_id");--> statement-breakpoint
CREATE INDEX "places_locality_idx" ON "places" USING btree ("locality_id");--> statement-breakpoint
CREATE INDEX "places_neighbourhood_idx" ON "places" USING btree ("neighbourhood_id");--> statement-breakpoint
ALTER TABLE "admin_areas" ADD CONSTRAINT "admin_areas_wikidata_id_unique" UNIQUE("wikidata_id");