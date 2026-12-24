CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'CARD');

ALTER TABLE "Order" ADD COLUMN "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'CASH';

ALTER TABLE "MasterProfile" ADD COLUMN "payoutCard" TEXT;
