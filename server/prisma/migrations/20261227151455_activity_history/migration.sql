-- CreateEnum
CREATE TYPE "activity_type" AS ENUM ('created', 'updated', 'status_changed', 'assigned');

-- CreateTable
CREATE TABLE "ticket_activities" (
    "id" UUID NOT NULL,
    "ticket_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "type" "activity_type" NOT NULL,
    "changes" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_activities_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ticket_activities_ticket_id_created_at_idx" ON "ticket_activities"("ticket_id", "created_at");

-- CreateIndex
CREATE INDEX "ticket_activities_author_id_idx" ON "ticket_activities"("author_id");

-- AddForeignKey
ALTER TABLE "ticket_activities" ADD CONSTRAINT "ticket_activities_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_activities" ADD CONSTRAINT "ticket_activities_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Added by hand: only a creation has no changes
ALTER TABLE "ticket_activities"
  ADD CONSTRAINT "ticket_activities_changes_chk"
    CHECK (jsonb_typeof(changes) = 'array' AND (type = 'created') = (changes = '[]'::jsonb));

-- Added by hand: tickets that already exist get their creation entry
INSERT INTO "ticket_activities" (id, ticket_id, author_id, type, changes, created_at)
SELECT gen_random_uuid(), id, created_by, 'created', '[]'::jsonb, created_at FROM "tickets";
