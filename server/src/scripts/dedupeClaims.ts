import path from 'node:path';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

const prisma = new PrismaClient();

async function main() {
  const claims = await prisma.claim.findMany({
    where: { status: { in: ['PENDING', 'ACCEPTED'] } },
    orderBy: { createdAt: 'desc' },
  });

  const seen = new Set<string>();
  const dupIds: string[] = [];

  for (const c of claims) {
    const key = `${c.reportId}:${c.claimantId}`;
    if (seen.has(key)) {
      dupIds.push(c.id);
    } else {
      seen.add(key);
    }
  }

  if (dupIds.length > 0) {
    await prisma.claim.updateMany({
      where: { id: { in: dupIds } },
      data: { status: 'WITHDRAWN' },
    });
  }

  console.log(`Withdrew ${dupIds.length} duplicate claim(s).`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
