-- DropForeignKey
ALTER TABLE "revenuecat_events" DROP CONSTRAINT "revenuecat_events_userId_fkey";

-- AddForeignKey
ALTER TABLE "revenuecat_events" ADD CONSTRAINT "revenuecat_events_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
