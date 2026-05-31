-- Multilingual content fields (EN/AR) for Service name+description and Announcement message.
-- All nullable; FR columns (name/description/message) remain the canonical fallback.
-- AlterTable
ALTER TABLE "Announcement" ADD COLUMN "messageAr" TEXT;
ALTER TABLE "Announcement" ADD COLUMN "messageEn" TEXT;

-- AlterTable
ALTER TABLE "Service" ADD COLUMN "descriptionAr" TEXT;
ALTER TABLE "Service" ADD COLUMN "descriptionEn" TEXT;
ALTER TABLE "Service" ADD COLUMN "nameAr" TEXT;
ALTER TABLE "Service" ADD COLUMN "nameEn" TEXT;
