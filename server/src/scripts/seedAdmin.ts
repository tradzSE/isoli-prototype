import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import dotenv from 'dotenv';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

const prisma = new PrismaClient();

async function main() {
  const rl = readline.createInterface({ input, output });
  try {
    const emailArg = process.argv[2];
    const nameArg = process.argv[3];

    const email = (emailArg || (await rl.question('Admin email: '))).trim().toLowerCase();
    const displayName = (nameArg || (await rl.question('Admin display name: '))).trim();
    const password = (await rl.question('Admin password (min 8 chars, upper+lower+number): ')).trim();

    if (!email || !email.includes('@')) {
      throw new Error('A valid email address is required.');
    }
    if (displayName.length < 2) {
      throw new Error('Display name must be at least 2 characters.');
    }
    if (
      password.length < 8 ||
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      throw new Error('Password must be at least 8 characters and include uppercase, lowercase, and a number.');
    }

    const rounds = Number(process.env.BCRYPT_SALT_ROUNDS || 12);
    const passwordHash = await bcrypt.hash(password, rounds);

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new Error(`A user with email ${email} already exists.`);
    }

    const admin = await prisma.user.create({
      data: {
        email,
        displayName,
        passwordHash,
        role: 'ADMIN',
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: admin.id,
        action: 'ADMIN_PROVISIONED',
        targetType: 'User',
        targetId: admin.id,
        metadata: { email: admin.email, method: 'manual-cli' },
      },
    });

    console.log(`Administrator account created: ${admin.email} (id: ${admin.id})`);
  } finally {
    rl.close();
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Failed to provision admin:', err instanceof Error ? err.message : err);
  process.exit(1);
});
