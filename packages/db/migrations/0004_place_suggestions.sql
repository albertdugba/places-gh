CREATE TYPE "public"."suggestion_basis" AS ENUM('works_there', 'visited', 'local_knowledge');--> statement-breakpoint
CREATE TABLE "place_suggestions" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"location" geography(Point, 4326) NOT NULL,
	"digital_address" text,
	"basis" "suggestion_basis" NOT NULL,
	"note" text,
	"contributor_name" text,
	"client_hash" text NOT NULL,
	"status" "review_status" DEFAULT 'pending' NOT NULL,
	"review_note" text,
	"place_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "place_suggestions" ADD CONSTRAINT "place_suggestions_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "place_suggestions_status_idx" ON "place_suggestions" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "place_suggestions_client_idx" ON "place_suggestions" USING btree ("client_hash","created_at");--> statement-breakpoint
CREATE INDEX "place_suggestions_location_gist" ON "place_suggestions" USING gist ("location");