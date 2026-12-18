import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function seedUser(email: string, password: string, fullName: string, accountOffset: number) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`${email} already exists.`);
    return;
  }
  const user = await prisma.user.create({
    data: {
      fullName,
      email,
      passwordHash: await bcrypt.hash(password, 10),
      accounts: {
        create: [
          { accountNumber: `10002000300${accountOffset}`, name: 'Everyday Account', balance: 250000, currency: 'BDT' },
          { accountNumber: `10002000300${accountOffset + 1}`, name: 'Savings Account', balance: 850000, currency: 'BDT' }
        ]
      }
    }
  });
  console.log(`Seeded ${user.email} / ${password}`);
}

async function main() {
  await seedUser('admin', 'admin', 'Admin User', 0);
  await seedUser('demo@bank.local', 'DemoPass123!', 'Demo Customer', 2);
}

main().finally(() => prisma.$disconnect());
