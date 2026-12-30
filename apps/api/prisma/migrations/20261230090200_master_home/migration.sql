ALTER TABLE "MasterProfile" ADD COLUMN "homeDistrictId" INTEGER,
ADD COLUMN "homeAddress" TEXT;

ALTER TABLE "MasterProfile" ADD CONSTRAINT "MasterProfile_homeDistrictId_fkey" FOREIGN KEY ("homeDistrictId") REFERENCES "District"("id") ON DELETE SET NULL ON UPDATE CASCADE;
