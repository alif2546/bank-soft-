import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { IsInt, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TransactionsService } from './transactions.service';

class MoneyDto {
  @IsString() accountId: string;
  @IsInt() @Min(1) amount: number;
  @IsOptional() @IsString() description?: string;
}
class TransferDto extends MoneyDto {
  @IsString() @MinLength(3) toAccountNumber: string;
}

@UseGuards(JwtAuthGuard)
@Controller('transactions')
export class TransactionsController {
  constructor(private transactions: TransactionsService) {}
  @Get() list(@Req() req: any) { return this.transactions.list(req.user.id); }
  @Post('deposit') deposit(@Req() req: any, @Body() dto: MoneyDto) { return this.transactions.deposit(req.user.id, dto.accountId, dto.amount, dto.description); }
  @Post('withdraw') withdraw(@Req() req: any, @Body() dto: MoneyDto) { return this.transactions.withdraw(req.user.id, dto.accountId, dto.amount, dto.description); }
  @Post('transfer') transfer(@Req() req: any, @Body() dto: TransferDto) { return this.transactions.transfer(req.user.id, dto.accountId, dto.toAccountNumber, dto.amount, dto.description); }
}
