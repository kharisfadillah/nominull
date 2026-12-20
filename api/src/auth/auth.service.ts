import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma.service';
import { ChangePasswordDto, LoginDto, RegisterDto, UpdateProfileDto } from './auth.dto';

export const DEFAULT_CATEGORIES: { name: string; type: 'INCOME' | 'EXPENSE'; color: string }[] = [
  ...['SALARY', 'FREELANCE', 'DIVIDEND', 'BONUS', 'RENTAL', 'REIMBURSEMENT'].map((name, i) => ({
    name,
    type: 'INCOME' as const,
    color: i % 2 === 0 ? 'volt' : 'cyan',
  })),
  ...[
    'HOUSING', 'GROCERIES', 'UTILITIES', 'DINING', 'TRANSPORT', 'EDUCATION',
    'HEALTHCARE', 'PARENTS', 'SOFTWARE', 'LEISURE', 'EQUIPMENT', 'TRAVEL',
  ].map((name, i) => ({
    name,
    type: 'EXPENSE' as const,
    color: ['vermilion', 'amber', 'cyan', 'volt'][i % 4],
  })),
];

const DUMMY_HASH = bcrypt.hashSync('unused', 12);

const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newInviteCode = () =>
  Array.from(randomBytes(10), (b) => INVITE_ALPHABET[b % INVITE_ALPHABET.length]).join('');

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  // Login passes the version it checked the password against, so a session can never
  // outlive a password change that lands while it is being issued.
  private async sign(userId: string, sessionVersion?: number) {
    const member = await this.prisma.member.findUniqueOrThrow({
      where: { userId },
      include: { user: { select: { sessionVersion: true } } },
    });
    return this.jwt.signAsync({
      sub: userId,
      hid: member.householdId,
      mid: member.id,
      sv: sessionVersion ?? member.user!.sessionVersion,
    });
  }

  async register(dto: RegisterDto): Promise<string> {
    const email = dto.email.trim().toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email } })) {
      throw new ConflictException('EMAIL IS ALREADY REGISTERED');
    }
    const passwordHash = await bcrypt.hash(dto.password, 12);
    const name = dto.name.trim();
    const base = (name.split(/\s+/)[0] ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16) || 'MEMBER';

    const userId = await this.prisma.$transaction(async (db) => {
      let householdId: string;
      const code = dto.inviteCode?.trim().toUpperCase();
      if (code) {
        const household = await db.household.findUnique({ where: { inviteCode: code } });
        if (!household) throw new BadRequestException('INVITE CODE NOT FOUND');
        householdId = household.id;
      } else {
        const open = process.env.ALLOW_SIGNUP === 'true' || (await db.user.count()) === 0;
        if (!open) throw new ForbiddenException('REGISTRATION IS CLOSED — ASK FOR AN INVITE CODE');
        const household = await db.household.create({
          data: {
            name: dto.householdName?.trim() || `${name} HOUSEHOLD`,
            inviteCode: newInviteCode(),
            members: { create: { name: 'JOINT' } },
            categories: { create: DEFAULT_CATEGORIES.map((c) => ({ ...c, custom: false })) },
          },
        });
        householdId = household.id;
      }

      const taken = new Set(
        (await db.member.findMany({ where: { householdId }, select: { name: true } })).map((m) => m.name),
      );
      let memberName = base === 'JOINT' ? 'MEMBER' : base;
      for (let i = 2; taken.has(memberName); i++) memberName = `${base}${i}`;

      const user = await db.user.create({
        data: { email, passwordHash, name, member: { create: { householdId, name: memberName } } },
        include: { member: true },
      });
      if (!code) {
        await db.wallet.create({
          data: {
            householdId,
            name: 'CASH ON HAND',
            institution: 'CASH',
            kind: 'CASH',
            ownerId: user.member!.id,
            negativePolicy: 'BLOCK',
          },
        });
      }
      return user.id;
    });
    return this.sign(userId);
  }

  async login(dto: LoginDto): Promise<string> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email.trim().toLowerCase() } });
    // Hash even when the user is unknown so timing does not reveal which emails exist.
    const ok = await bcrypt.compare(dto.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw new UnauthorizedException('WRONG EMAIL OR PASSWORD');
    return this.sign(user.id, user.sessionVersion);
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const name = dto.name?.trim();
    if (dto.name !== undefined && !name) throw new BadRequestException('NAME IS REQUIRED');
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { name, avatar: dto.avatar },
    });
    return { name: user.name, avatar: user.avatar };
  }

  /** Signs every other device out and returns a fresh session for this one. */
  async changePassword(userId: string, dto: ChangePasswordDto): Promise<string> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await bcrypt.compare(dto.currentPassword, user.passwordHash))) {
      throw new BadRequestException('CURRENT PASSWORD IS WRONG');
    }
    // bcrypt only reads the first 72 bytes, so compare against the hash, not the string.
    if (await bcrypt.compare(dto.newPassword, user.passwordHash)) {
      throw new BadRequestException('NEW PASSWORD MUST BE DIFFERENT');
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: await bcrypt.hash(dto.newPassword, 12),
        sessionVersion: { increment: 1 },
      },
    });
    return this.sign(userId);
  }
}
