import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { SHAREHOLDER_PACKAGES } from "../src/lib/shareholder";

const prisma = new PrismaClient();

async function main() {
  for (const [sortOrder, pkg] of SHAREHOLDER_PACKAGES.entries()) {
    await prisma.shareholderPackage.upsert({
      where: { slug: pkg.slug },
      update: {
        name: pkg.name,
        amount: pkg.amount,
        monthlyRate: pkg.monthlyRate,
        monthlyReward: pkg.monthlyReward,
        durationMonths: pkg.durationMonths,
        sortOrder,
        active: true,
      },
      create: {
        slug: pkg.slug,
        name: pkg.name,
        amount: pkg.amount,
        monthlyRate: pkg.monthlyRate,
        monthlyReward: pkg.monthlyReward,
        durationMonths: pkg.durationMonths,
        sortOrder,
      },
    });
  }

  console.log(`Seeded ${SHAREHOLDER_PACKAGES.length} shareholder packages.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
