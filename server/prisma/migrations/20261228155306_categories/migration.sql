-- CreateEnum
CREATE TYPE "ticket_category" AS ENUM ('hardware', 'software', 'network', 'account', 'billing', 'other');

-- Edited by hand: existing tickets get a category guessed from their title before the column becomes required
ALTER TABLE "tickets" ADD COLUMN "category" "ticket_category";

UPDATE "tickets" SET "category" = (CASE
  WHEN title ~* 'imprimante|[éÉe]cran|clavier|ordinateur|scanner' THEN 'hardware'
  WHEN title ~* 'r[éÉe]seau|wifi|vpn|inaccessible' THEN 'network'
  WHEN title ~* 'connecter|mot de passe|compte|utilisateur' THEN 'account'
  WHEN title ~* 'factur' THEN 'billing'
  WHEN title ~* 'erreur|application|export|notification' THEN 'software'
  ELSE 'other'
END)::"ticket_category";

ALTER TABLE "tickets" ALTER COLUMN "category" SET NOT NULL;

-- CreateIndex
CREATE INDEX "tickets_category_idx" ON "tickets"("category");
