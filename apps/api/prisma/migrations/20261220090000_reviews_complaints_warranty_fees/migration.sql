CREATE TYPE "ComplaintKind" AS ENUM ('TEXT', 'LOW_RATING');

ALTER TABLE "Order" ADD COLUMN     "feePaidAt" TIMESTAMP(3),
ADD COLUMN     "platformFee" INTEGER,
ADD COLUMN     "warrantyOfId" INTEGER;

CREATE TABLE "Review" (
    "id" SERIAL NOT NULL,
    "orderId" INTEGER NOT NULL,
    "masterId" INTEGER,
    "stars" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Complaint" (
    "id" SERIAL NOT NULL,
    "orderId" INTEGER NOT NULL,
    "kind" "ComplaintKind" NOT NULL,
    "text" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Complaint_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Review_orderId_key" ON "Review"("orderId");

CREATE INDEX "Review_masterId_idx" ON "Review"("masterId");

CREATE INDEX "Complaint_orderId_idx" ON "Complaint"("orderId");

CREATE INDEX "Complaint_resolvedAt_createdAt_idx" ON "Complaint"("resolvedAt", "createdAt");

CREATE INDEX "Order_warrantyOfId_idx" ON "Order"("warrantyOfId");

ALTER TABLE "Order" ADD CONSTRAINT "Order_warrantyOfId_fkey" FOREIGN KEY ("warrantyOfId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Review" ADD CONSTRAINT "Review_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Review" ADD CONSTRAINT "Review_masterId_fkey" FOREIGN KEY ("masterId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Complaint" ADD CONSTRAINT "Complaint_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

UPDATE "Order" SET "platformFee" = (ROUND(("baseAmount" + "surcharge") * 15 / 100000.0) * 1000)::INTEGER WHERE "status" = 'CONFIRMED';
