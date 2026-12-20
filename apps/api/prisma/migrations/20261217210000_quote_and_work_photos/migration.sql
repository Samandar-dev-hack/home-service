CREATE TYPE "QuoteStatus" AS ENUM ('SENT', 'APPROVED', 'DECLINED');

ALTER TABLE "Order" ADD COLUMN     "quoteAmount" INTEGER,
ADD COLUMN     "quoteNote" TEXT,
ADD COLUMN     "quoteSentAt" TIMESTAMP(3),
ADD COLUMN     "quoteStatus" "QuoteStatus";

CREATE TABLE "OrderWorkPhoto" (
    "id" SERIAL NOT NULL,
    "orderId" INTEGER NOT NULL,
    "fileName" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderWorkPhoto_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "OrderWorkPhoto_orderId_idx" ON "OrderWorkPhoto"("orderId");

ALTER TABLE "OrderWorkPhoto" ADD CONSTRAINT "OrderWorkPhoto_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

