import { prisma } from "../src/lib/prisma";
import { seedDatabase } from "../src/lib/seed-service";

async function main() {
  const result = await seedDatabase();
  console.log("[SisiMasjid] Data awal Masjid Ikomah berhasil diinisialisasi:", {
    usersCreated: result.usersCreated,
    kajiansCreated: result.kajiansCreated,
    articlesCreated: result.articlesCreated,
  });
}

main()
  .catch((error) => {
    console.error("[SisiMasjid] Gagal menjalankan seeder:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
