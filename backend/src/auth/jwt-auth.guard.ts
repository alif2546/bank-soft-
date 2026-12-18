import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private jwt: JwtService) {}
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) throw new UnauthorizedException('Missing bearer token');
    try {
      const payload = this.jwt.verify(header.slice(7));
      req.user = { id: payload.sub, email: payload.email };
      return true;
    } catch { throw new UnauthorizedException('Invalid or expired token'); }
  }
}
