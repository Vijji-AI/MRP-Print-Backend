-- Trial status
--
-- New customers now start on a 7-day free trial instead of the legacy
-- 'inactive' state. The valid values for Customer.subscriptionStatus become:
--   trial | active | expired
--
-- `subscriptionStatus` is a plain text column (not an enum), so introducing
-- the 'trial' value needs no type change — only the column default and a
-- one-time backfill of existing rows.

-- 1) New rows default to 'trial'.
ALTER TABLE "Customer" ALTER COLUMN "subscriptionStatus" SET DEFAULT 'trial';

-- 2) Retire the legacy 'inactive' status. Existing 'inactive' rows become
--    'trial'; the application's customerDTO projects any trial whose 7-day
--    window has already elapsed to 'expired' at read time, so long-dormant
--    accounts still surface correctly without a background job.
UPDATE "Customer" SET "subscriptionStatus" = 'trial' WHERE "subscriptionStatus" = 'inactive';
