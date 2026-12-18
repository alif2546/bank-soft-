import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';

@Injectable()
export class AccountsService {
  constructor(private prisma: PrismaService) {}
  list(userId: string) {
    return this.prisma.account.findMany({
      where: { userId }, orderBy: { createdAt: 'asc' },
      select: { id: true, accountNumber: true, name: true, currency: true, balance: true, createdAt: true }
    });
  }
}
