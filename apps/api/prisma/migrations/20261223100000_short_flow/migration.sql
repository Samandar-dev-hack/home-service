UPDATE "Order" SET "status" = 'ACCEPTED' WHERE "status" IN ('ASSIGNED', 'ON_THE_WAY', 'IN_PROGRESS');
