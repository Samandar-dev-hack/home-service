ALTER TABLE "MasterProfile" DROP CONSTRAINT "MasterProfile_homeDistrictId_fkey";

ALTER TABLE "MasterProfile" DROP COLUMN "homeDistrictId",
ADD COLUMN "homeRegion" TEXT,
ADD COLUMN "homeDistrict" TEXT;
