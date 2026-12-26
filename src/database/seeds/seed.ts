import 'reflect-metadata';
import * as bcrypt from 'bcryptjs';
import { AppDataSource } from '../data-source';
import { User, UserRole } from '../../users/user.entity';

const BCRYPT_ROUNDS = 12;

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Manjka okoljska spremenljivka ${name}.`);
  }
  return value;
}

function assertPassword(name: string, value: string): void {
  if (value.length < 8 || value.length > 72) {
    throw new Error(`${name} mora imeti od 8 do 72 znakov (pravilo gesel v aplikaciji).`);
  }
}

async function upsertUser(email: string, password: string, role: UserRole): Promise<'created' | 'updated'> {
  const repository = AppDataSource.getRepository(User);
  const normalizedEmail = email.trim().toLowerCase();
  assertPassword(`Geslo za ${normalizedEmail}`, password);
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const existing = await repository.findOne({ where: { email: normalizedEmail } });

  if (!existing) {
    await repository.save(repository.create({ email: normalizedEmail, passwordHash, role }));
    return 'created';
  }

  await repository.save(repository.merge(existing, { passwordHash, role }));
  return 'updated';
}

async function main(): Promise<void> {
  const adminEmail = requiredEnv('ADMIN_EMAIL');
  const adminPassword = requiredEnv('ADMIN_PASSWORD');

  await AppDataSource.initialize();
  try {
    const adminResult = await upsertUser(adminEmail, adminPassword, UserRole.ADMIN);
    console.log(`Seed: admin ${adminEmail.trim().toLowerCase()} (${adminResult}).`);

    const testUserEmail = process.env.TEST_USER_EMAIL;
    const testUserPassword = process.env.TEST_USER_PASSWORD;
    if (testUserEmail && testUserPassword) {
      const userResult = await upsertUser(testUserEmail, testUserPassword, UserRole.USER);
      console.log(`Seed: testni uporabnik ${testUserEmail.trim().toLowerCase()} (${userResult}).`);
    } else {
      console.log('Seed: TEST_USER_EMAIL/TEST_USER_PASSWORD nista nastavljena, testni USER ni ustvarjen.');
    }
  } finally {
    await AppDataSource.destroy();
  }
}

void main().catch((error: unknown) => {
  console.error('Seed ni uspel:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
