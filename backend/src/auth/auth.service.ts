import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService, private jwt: JwtService) {}

  async register(dto: RegisterDto) {
    const email = dto.email.toLowerCase().trim();
    if (await this.prisma.user.findUnique({ where: { email } })) throw new ConflictException('Email already registered');
    const user = await this.prisma.user.create({
      data: {
        fullName: dto.fullName.trim(), email,
        passwordHash: await bcrypt.hash(dto.password, 12),
        accounts: { create: [{ accountNumber: this.makeAccountNumber(), name: 'Everyday Account', balance: 0, currency: 'BDT' }] }
      }
    });
    return this.issueToken(user.id, user.email, user.fullName);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase().trim() } });
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) throw new UnauthorizedException('Invalid email or password');
    return this.issueToken(user.id, user.email, user.fullName);
  }

  private issueToken(id: string, email: string, fullName: string) {
    return { accessToken: this.jwt.sign({ sub: id, email }), user: { id, email, fullName } };
  }
  private makeAccountNumber() { return `${Date.now()}${Math.floor(Math.random() * 900 + 100)}`; }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, fullName: true, email: true, createdAt: true } });
    if (!user) throw new UnauthorizedException();
    return user;
  }
}
