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
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>('isPublic', [ctx.getHandler(), ctx.getClass()])) return true;
    const req = ctx.switchToHttp().getRequest<Request & { auth?: AuthCtx }>();
    const token = req.cookies?.[SESSION_COOKIE] as string | undefined;
    if (!token) throw new UnauthorizedException('SIGN IN REQUIRED');
    try {
      const p = await this.jwt.verifyAsync<{ sub: string; hid: string; mid: string }>(token);
      req.auth = { userId: p.sub, householdId: p.hid, memberId: p.mid };
      return true;
    } catch {
      throw new UnauthorizedException('SESSION EXPIRED — SIGN IN AGAIN');
    }
  }
}
