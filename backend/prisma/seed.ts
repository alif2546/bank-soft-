import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const email = 'demo@bank.local';
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log('Demo user already exists.');
    return;
  }
  const user = await prisma.user.create({
    data: {
      fullName: 'Demo Customer',
      email,
      passwordHash: await bcrypt.hash('DemoPass123!', 10),
      accounts: {
        create: [
          { accountNumber: '100020003000', name: 'Everyday Account', balance: 250000, currency: 'BDT' },
          { accountNumber: '100020003001', name: 'Savings Account', balance: 850000, currency: 'BDT' }
        ]
      }
    }
  });
  console.log(`Seeded ${user.email} / DemoPass123!`);
}

main().finally(() => prisma.$disconnect());
