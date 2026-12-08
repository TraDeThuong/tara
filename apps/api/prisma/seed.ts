import 'dotenv/config';
import { UserRole } from '../src/generated/prisma/client.js';
import { hashPassword } from '../src/modules/auth/password.js';
import { disconnectPrisma, prisma } from '../src/shared/db/prisma.js';

/**
 * Seed only the V1 single OWNER account. All portfolio, journal, and media content
 * is real data entered through the Admin CMS; no demo content is seeded.
 */
function getSeedOwnerConfig(): { email: string; password: string; name: string } {
  const email = process.env.SEED_OWNER_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_OWNER_PASSWORD;
  const name = process.env.SEED_OWNER_NAME?.trim() || 'TARA Owner';

  if (!email || !password) {
    throw new Error(
      'SEED_OWNER_EMAIL and SEED_OWNER_PASSWORD must be set in environment before running seed.',
    );
  }

  return { email, password, name };
}

async function main(): Promise<void> {
  const { email, password, name } = getSeedOwnerConfig();
  const passwordHash = await hashPassword(password);

  // Re-running the seed never overwrites an existing password (change it via the Admin UI).
  await prisma.user.upsert({
    where: { email },
    update: {
      name,
      role: UserRole.OWNER,
      isActive: true,
    },
    create: {
      email,
      passwordHash,
      name,
      role: UserRole.OWNER,
      isActive: true,
    },
  });

  console.log(`Seed completed: OWNER account ready for ${email}.`);
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrisma();
  });
