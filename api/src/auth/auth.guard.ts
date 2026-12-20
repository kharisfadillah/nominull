import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { PrismaService } from '../prisma.service';

export const SESSION_COOKIE = 'nn_session';

export interface AuthCtx {
  userId: string;
  householdId: string;
  memberId: string;
}

export const Public = () => SetMetadata('isPublic', true);

export const Auth = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<Request & { auth: AuthCtx }>().auth,
);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>('isPublic', [ctx.getHandler(), ctx.getClass()])) return true;
    const req = ctx.switchToHttp().getRequest<Request & { auth?: AuthCtx }>();
    const token = req.cookies?.[SESSION_COOKIE] as string | undefined;
    if (!token) throw new UnauthorizedException('SIGN IN REQUIRED');
    const expired = new UnauthorizedException('SESSION EXPIRED — SIGN IN AGAIN');
    let p: { sub: string; hid: string; mid: string; sv?: number };
    try {
      p = await this.jwt.verifyAsync(token);
    } catch {
      throw expired;
    }
    const user = await this.prisma.user.findUnique({
      where: { id: p.sub },
      select: { sessionVersion: true },
    });
    if (!user || user.sessionVersion !== (p.sv ?? 0)) throw expired;
    req.auth = { userId: p.sub, householdId: p.hid, memberId: p.mid };
    return true;
  }
}
