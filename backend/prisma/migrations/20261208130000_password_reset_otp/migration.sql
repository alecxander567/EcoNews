-- Rename the table and its token column: it now stores a hashed 6-digit code
-- and, after verification, a hashed single-use reset ticket.
ALTER TABLE "password_reset_tokens" RENAME TO "password_reset_codes";
ALTER TABLE "password_reset_codes" RENAME COLUMN "token_hash" TO "code_hash";
ALTER INDEX "password_reset_tokens_token_hash_key" RENAME TO "password_reset_codes_code_hash_key";
ALTER INDEX "password_reset_tokens_user_id_expires_at_idx" RENAME TO "password_reset_codes_user_id_expires_at_idx";
ALTER TABLE "password_reset_codes" RENAME CONSTRAINT "password_reset_tokens_pkey" TO "password_reset_codes_pkey";
ALTER TABLE "password_reset_codes" RENAME CONSTRAINT "password_reset_tokens_user_id_fkey" TO "password_reset_codes_user_id_fkey";

-- CreateTable columns
ALTER TABLE "password_reset_codes" ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "password_reset_codes" ADD COLUMN "verified_at" TIMESTAMP(3);
ALTER TABLE "password_reset_codes" ADD COLUMN "ticket_hash" VARCHAR(64);
ALTER TABLE "password_reset_codes" ADD COLUMN "ticket_expires_at" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_codes_ticket_hash_key" ON "password_reset_codes"("ticket_hash");
