import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma.service';

@Injectable()
export class TransactionsService {
  constructor(private prisma: PrismaService) {}

  async list(userId: string) {
    return this.prisma.transaction.findMany({
      where: { account: { userId } }, orderBy: { createdAt: 'desc' }, take: 100,
      include: { account: { select: { accountNumber: true, name: true } } }
    });
  }

  async deposit(userId: string, accountId: string, amount: number, description = 'Cash deposit') {
    this.validateAmount(amount);
    const account = await this.ownedAccount(userId, accountId);
    return this.prisma.$transaction(async tx => {
      await tx.account.update({ where: { id: account.id }, data: { balance: { increment: amount } } });
      return tx.transaction.create({ data: { type: 'DEPOSIT', amount, description, reference: this.ref(), accountId: account.id } });
    });
  }

  async withdraw(userId: string, accountId: string, amount: number, description = 'Cash withdrawal') {
    this.validateAmount(amount);
    const account = await this.ownedAccount(userId, accountId);
    return this.prisma.$transaction(async tx => {
      const fresh = await tx.account.findUnique({ where: { id: account.id } });
      if (fresh.balance < amount) throw new BadRequestException('Insufficient funds');
      await tx.account.update({ where: { id: account.id }, data: { balance: { decrement: amount } } });
      return tx.transaction.create({ data: { type: 'WITHDRAWAL', amount: -amount, description, reference: this.ref(), accountId: account.id } });
    });
  }

  async transfer(userId: string, fromId: string, toNumber: string, amount: number, description = 'Account transfer') {
    this.validateAmount(amount);
    if (!toNumber) throw new BadRequestException('Destination account number is required');
    const from = await this.ownedAccount(userId, fromId);
    const to = await this.prisma.account.findUnique({ where: { accountNumber: toNumber } });
    if (!to) throw new NotFoundException('Destination account not found');
    if (to.id === from.id) throw new BadRequestException('Cannot transfer to the same account');
    if (to.currency !== from.currency) throw new BadRequestException('Cross-currency transfers are not supported');
    return this.prisma.$transaction(async tx => {
      const fresh = await tx.account.findUnique({ where: { id: from.id } });
      if (fresh.balance < amount) throw new BadRequestException('Insufficient funds');
      await tx.account.update({ where: { id: from.id }, data: { balance: { decrement: amount } } });
      await tx.account.update({ where: { id: to.id }, data: { balance: { increment: amount } } });
      const reference = this.ref();
      const debit = await tx.transaction.create({ data: { type: 'TRANSFER_OUT', amount: -amount, description, reference, accountId: from.id, relatedAccount: to.accountNumber } });
      await tx.transaction.create({ data: { type: 'TRANSFER_IN', amount, description, reference: `${reference}-IN`, accountId: to.id, relatedAccount: from.accountNumber } });
      return debit;
    });
  }

  private async ownedAccount(userId: string, accountId: string) {
    const account = await this.prisma.account.findFirst({ where: { id: accountId, userId } });
    if (!account) throw new NotFoundException('Account not found');
    return account;
  }
  private validateAmount(amount: number) {
    if (!Number.isSafeInteger(amount) || amount <= 0) throw new BadRequestException('Amount must be a positive whole number of minor currency units (BDT taka in this demo)');
  }
  private ref() { return `TX-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`; }
}
