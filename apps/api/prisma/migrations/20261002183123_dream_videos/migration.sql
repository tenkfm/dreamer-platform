-- CreateTable
CREATE TABLE "dream_videos" (
    "dreamId" UUID NOT NULL,
    "r2Key" TEXT NOT NULL,
    "durationSec" DOUBLE PRECISION NOT NULL,
    "lens" "Lens" NOT NULL,
    "imageId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dream_videos_pkey" PRIMARY KEY ("dreamId")
);

-- AddForeignKey
ALTER TABLE "dream_videos" ADD CONSTRAINT "dream_videos_dreamId_fkey" FOREIGN KEY ("dreamId") REFERENCES "dreams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
