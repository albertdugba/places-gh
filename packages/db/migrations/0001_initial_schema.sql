CREATE TYPE "public"."admin_level" AS ENUM('region', 'district');--> statement-breakpoint
CREATE TYPE "public"."place_status" AS ENUM('active', 'possibly_closed', 'closed');--> statement-breakpoint
CREATE TYPE "public"."report_issue" AS ENUM('closed', 'wrong_location', 'wrong_name', 'wrong_category', 'duplicate', 'other');--> statement-breakpoint
CREATE TYPE "public"."review_status" AS ENUM('pending', 'accepted', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."verification_level" AS ENUM('unverified', 'corroborated', 'field_verified', 'official');--> statement-breakpoint
CREATE TABLE "admin_areas" (
	"id" text PRIMARY KEY NOT NULL,
	"level" "admin_level" NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"capital" text,
	"parent_id" text,
	"boundary" geography(MultiPolygon, 4326),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "admin_areas_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "ingest_runs" (
	"id" text PRIMARY KEY NOT NULL,
	"source" text NOT NULL,
	"status" text NOT NULL,
	"added" integer DEFAULT 0 NOT NULL,
	"updated" integer DEFAULT 0 NOT NULL,
	"unchanged" integer DEFAULT 0 NOT NULL,
	"rejected" integer DEFAULT 0 NOT NULL,
	"error" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "place_reports" (
	"id" text PRIMARY KEY NOT NULL,
	"place_id" text NOT NULL,
	"issue" "report_issue" NOT NULL,
	"note" text,
	"status" "review_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "place_sources" (
	"source" text NOT NULL,
	"source_id" text NOT NULL,
	"place_id" text NOT NULL,
	"license" text NOT NULL,
	"url" text,
	"raw" jsonb,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "place_sources_source_source_id_pk" PRIMARY KEY("source","source_id")
);
--> statement-breakpoint
CREATE TABLE "places" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"alt_names" text[] DEFAULT '{}'::text[] NOT NULL,
	"category" text NOT NULL,
	"location" geography(Point, 4326) NOT NULL,
	"region_id" text,
	"district_id" text,
	"digital_address" text,
	"attributes" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" "place_status" DEFAULT 'active' NOT NULL,
	"verification" "verification_level" DEFAULT 'unverified' NOT NULL,
	"confidence" real DEFAULT 0.5 NOT NULL,
	"last_verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "place_reports" ADD CONSTRAINT "place_reports_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "place_sources" ADD CONSTRAINT "place_sources_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_region_id_admin_areas_id_fk" FOREIGN KEY ("region_id") REFERENCES "public"."admin_areas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_district_id_admin_areas_id_fk" FOREIGN KEY ("district_id") REFERENCES "public"."admin_areas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "admin_areas_boundary_gist" ON "admin_areas" USING gist ("boundary");--> statement-breakpoint
CREATE INDEX "place_reports_status_idx" ON "place_reports" USING btree ("status");--> statement-breakpoint
CREATE INDEX "place_sources_place_idx" ON "place_sources" USING btree ("place_id");--> statement-breakpoint
CREATE INDEX "places_location_gist" ON "places" USING gist ("location");--> statement-breakpoint
CREATE INDEX "places_name_trgm" ON "places" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "places_category_region_idx" ON "places" USING btree ("category","region_id");--> statement-breakpoint
CREATE INDEX "places_updated_at_idx" ON "places" USING btree ("updated_at");