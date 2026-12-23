ALTER TABLE "place_reports" ADD COLUMN "github_issue" integer;--> statement-breakpoint
ALTER TABLE "place_suggestions" ADD COLUMN "github_issue" integer;--> statement-breakpoint
CREATE UNIQUE INDEX "place_reports_github_issue_idx" ON "place_reports" USING btree ("github_issue");--> statement-breakpoint
CREATE UNIQUE INDEX "place_suggestions_github_issue_idx" ON "place_suggestions" USING btree ("github_issue");