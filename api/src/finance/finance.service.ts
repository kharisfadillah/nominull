import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TxType } from '@prisma/client';
import { AuthCtx } from '../auth/auth.guard';
import { PrismaService } from '../prisma.service';
import {
  BudgetDto,
  CategoryDto,
  PlannedDto,
  RecurringDto,
  SearchQuery,
  TransactionDto,
  TransferDto,
  VaultDto,
  WalletDto,
} from './finance.dto';

type Db = Prisma.TransactionClient;

const toDate = (s: string) => new Date(`${s}T00:00:00.000Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const num = (b: bigint) => Number(b);
const shiftMonth = (month: string, delta: number) => {
  const [y, m] = month.split('-').map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`;
};
const monthRange = (month: string) => ({
  gte: toDate(`${month}-01`),
  lt: toDate(`${shiftMonth(month, 1)}-01`),
});

const named = { select: { name: true } } as const;
const TX_INC = { category: named, member: named, wallet: named } as const;
const TRF_INC = { fromWallet: named, toWallet: named } as const;
const REC_INC = { category: named, member: named, wallet: named } as const;
const PLAN_INC = { category: named, owner: named } as const;
const CAT_INC = { parent: named } as const;
const BUD_INC = { category: { select: { name: true, type: true } } } as const;
const WAL_INC = { owner: named } as const;

type TxRow = Prisma.TransactionGetPayload<{ include: typeof TX_INC }>;
type TrfRow = Prisma.TransferGetPayload<{ include: typeof TRF_INC }>;
type RecRow = Prisma.RecurringItemGetPayload<{ include: typeof REC_INC }>;
type PlanRow = Prisma.PlannedExpenseGetPayload<{ include: typeof PLAN_INC }>;
type CatRow = Prisma.CategoryGetPayload<{ include: typeof CAT_INC }>;
type BudRow = Prisma.BudgetGetPayload<{ include: typeof BUD_INC }>;
type WalRow = Prisma.WalletGetPayload<{ include: typeof WAL_INC }>;
type VaultRow = Prisma.VaultGetPayload<object>;

const mapTx = (t: TxRow) => ({
  id: t.id,
  date: iso(t.date),
  title: t.title,
  category: t.category.name,
  type: t.type,
  amount: num(t.amount),
  member: t.member.name,
  account: t.wallet.name,
  notes: t.notes ?? undefined,
  fromRecurringId: t.recurringId ?? undefined,
  fromPlannedId: t.plannedId ?? undefined,
});
const mapTransfer = (t: TrfRow) => ({
  id: t.id,
  date: iso(t.date),
  from: t.fromWallet.name,
  to: t.toWallet.name,
  amount: num(t.amount),
  note: t.note ?? undefined,
});
const mapRecurring = (r: RecRow) => ({
  id: r.id,
  title: r.title,
  category: r.category.name,
  type: r.type,
  amount: num(r.amount),
  dayOfMonth: r.dayOfMonth,
  frequency: r.frequency,
  member: r.member.name,
  account: r.wallet.name,
  active: r.active,
  autoDebit: r.autoDebit,
});
const mapPlanned = (p: PlanRow) => ({
  id: p.id,
  title: p.title,
  category: p.category.name,
  targetAmount: num(p.targetAmount),
  fundedAmount: num(p.fundedAmount),
  targetDate: iso(p.targetDate),
  priority: p.priority,
  owner: p.owner.name,
  notes: p.notes ?? undefined,
  executed: p.executed,
});
const mapCategory = (c: CatRow) => ({
  id: c.id,
  name: c.name,
  type: c.type,
  color: c.color,
  active: c.active,
  custom: c.custom,
  parent: c.parent?.name,
});
const mapBudget = (b: BudRow) => ({
  id: b.id,
  month: b.month,
  category: b.category.name,
  type: b.category.type,
  limit: num(b.limit),
});
const mapWallet = (w: WalRow) => ({
  id: w.id,
  name: w.name,
  institution: w.institution,
  kind: w.kind,
  owner: w.owner.name,
  openingBalance: num(w.openingBalance),
  archived: w.archived,
  negativePolicy: w.negativePolicy,
});
const mapVault = (v: VaultRow) => ({
  id: v.id,
  name: v.name,
  code: v.code,
  balance: num(v.balance),
  target: num(v.target),
  monthlyContribution: num(v.monthlyContribution),
  accent: v.accent,
  note: v.note,
});

const upper = (s: string) => s.trim().toUpperCase();

@Injectable()
export class FinanceService {
  constructor(private readonly prisma: PrismaService) {}

  /* ---------- lookups (always scoped to the caller's household) ---------- */

  private async wallet(db: Db, hid: string, name: string, mustBeActive = true) {
    const w = await db.wallet.findUnique({ where: { householdId_name: { householdId: hid, name } } });
    if (!w) throw new BadRequestException(`WALLET NOT FOUND — ${name}`);
    if (mustBeActive && w.archived) throw new BadRequestException(`WALLET IS ARCHIVED — ${name}`);
    return w;
  }

  private async category(db: Db, hid: string, type: TxType, name: string) {
    const c = await db.category.findUnique({
      where: { householdId_type_name: { householdId: hid, type, name } },
    });
    if (!c) throw new BadRequestException(`CATEGORY NOT FOUND — ${name}`);
    return c;
  }

  private async member(db: Db, hid: string, name: string) {
    const m = await db.member.findUnique({ where: { householdId_name: { householdId: hid, name } } });
    if (!m) throw new BadRequestException(`MEMBER NOT FOUND — ${name}`);
    return m;
  }

  async walletBalance(db: Db, walletId: string): Promise<number> {
    const [w, inc, exp, tin, tout] = await Promise.all([
      db.wallet.findUniqueOrThrow({ where: { id: walletId } }),
      db.transaction.aggregate({ where: { walletId, type: 'INCOME' }, _sum: { amount: true } }),
      db.transaction.aggregate({ where: { walletId, type: 'EXPENSE' }, _sum: { amount: true } }),
      db.transfer.aggregate({ where: { toWalletId: walletId }, _sum: { amount: true } }),
      db.transfer.aggregate({ where: { fromWalletId: walletId }, _sum: { amount: true } }),
    ]);
    return num(
      w.openingBalance +
        (inc._sum.amount ?? 0n) -
        (exp._sum.amount ?? 0n) +
        (tin._sum.amount ?? 0n) -
        (tout._sum.amount ?? 0n),
    );
  }

  // Called after a write inside the same DB transaction; throwing rolls the write back.
  private async assertNotOverdrawn(db: Db, walletId: string) {
    const w = await db.wallet.findUniqueOrThrow({ where: { id: walletId } });
    if (w.negativePolicy !== 'BLOCK') return;
    if ((await this.walletBalance(db, walletId)) < 0) {
      throw new BadRequestException(`BLOCKED — ${w.name} DOES NOT HOLD ENOUGH BALANCE`);
    }
  }

  /* ---------- bootstrap ---------- */

  async state(a: AuthCtx) {
    const where = { householdId: a.householdId };
    const [household, user, members, wallets, categories, transactions, transfers, budgets, recurring, planned, vaults] =
      await Promise.all([
        this.prisma.household.findUniqueOrThrow({ where: { id: a.householdId } }),
        this.prisma.user.findUniqueOrThrow({ where: { id: a.userId }, include: { member: true } }),
        this.prisma.member.findMany({ where, orderBy: { createdAt: 'asc' }, include: { user: { select: { name: true, avatar: true } } } }),
        this.prisma.wallet.findMany({ where, orderBy: { createdAt: 'asc' }, include: WAL_INC }),
        this.prisma.category.findMany({ where, orderBy: [{ createdAt: 'asc' }, { name: 'asc' }], include: CAT_INC }),
        this.prisma.transaction.findMany({ where, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }], include: TX_INC }),
        this.prisma.transfer.findMany({ where, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }], include: TRF_INC }),
        this.prisma.budget.findMany({ where, include: BUD_INC }),
        this.prisma.recurringItem.findMany({ where, orderBy: { createdAt: 'desc' }, include: REC_INC }),
        this.prisma.plannedExpense.findMany({ where, orderBy: { targetDate: 'asc' }, include: PLAN_INC }),
        this.prisma.vault.findMany({ where, orderBy: { createdAt: 'asc' } }),
      ]);
    return {
      household: { name: household.name, inviteCode: household.inviteCode },
      me: { name: user.name, email: user.email, member: user.member!.name, avatar: user.avatar },
      // People first, the shared JOINT pseudo-member last.
      members: [
        ...members.filter((m) => m.userId).map((m) => ({ name: m.name, fullName: m.user!.name, avatar: m.user!.avatar, joint: false })),
        ...members.filter((m) => !m.userId).map((m) => ({ name: m.name, fullName: m.name, avatar: null, joint: true })),
      ],
      aiEnabled: Boolean(process.env.AI_API_KEY),
      wallets: wallets.map(mapWallet),
      categories: categories.map(mapCategory),
      transactions: transactions.map(mapTx),
      transfers: transfers.map(mapTransfer),
      budgets: budgets.map(mapBudget),
      recurring: recurring.map(mapRecurring),
      planned: planned.map(mapPlanned),
      vaults: vaults.map(mapVault),
    };
  }

  /* ---------- wallets & transfers ---------- */

  async createWallet(a: AuthCtx, dto: WalletDto) {
    const owner = await this.member(this.prisma, a.householdId, dto.owner);
    const w = await this.prisma.wallet.create({
      data: {
        householdId: a.householdId,
        name: upper(dto.name),
        institution: dto.institution.trim(),
        kind: dto.kind,
        ownerId: owner.id,
        openingBalance: dto.openingBalance,
        archived: dto.archived ?? false,
        negativePolicy: dto.negativePolicy,
      },
      include: WAL_INC,
    });
    return mapWallet(w);
  }

  async updateWallet(a: AuthCtx, id: string, dto: WalletDto) {
    const owner = await this.member(this.prisma, a.householdId, dto.owner);
    const { count } = await this.prisma.wallet.updateMany({
      where: { id, householdId: a.householdId },
      data: {
        name: upper(dto.name),
        institution: dto.institution.trim(),
        kind: dto.kind,
        ownerId: owner.id,
        openingBalance: dto.openingBalance,
        archived: dto.archived,
        negativePolicy: dto.negativePolicy,
      },
    });
    if (!count) throw new NotFoundException('WALLET NOT FOUND');
    return mapWallet(await this.prisma.wallet.findUniqueOrThrow({ where: { id }, include: WAL_INC }));
  }

  async archiveWallet(a: AuthCtx, id: string, archived: boolean) {
    const { count } = await this.prisma.wallet.updateMany({
      where: { id, householdId: a.householdId },
      data: { archived },
    });
    if (!count) throw new NotFoundException('WALLET NOT FOUND');
    return mapWallet(await this.prisma.wallet.findUniqueOrThrow({ where: { id }, include: WAL_INC }));
  }

  async deleteWallet(a: AuthCtx, id: string) {
    const w = await this.prisma.wallet.findFirst({
      where: { id, householdId: a.householdId },
      include: { _count: { select: { transactions: true, transfersIn: true, transfersOut: true, recurring: true } } },
    });
    if (!w) throw new NotFoundException('WALLET NOT FOUND');
    const c = w._count;
    if (c.transactions + c.transfersIn + c.transfersOut + c.recurring > 0) {
      throw new ConflictException('WALLET HAS HISTORY — ARCHIVE IT INSTEAD OF DELETING');
    }
    await this.prisma.wallet.delete({ where: { id } });
    return { ok: true };
  }

  async createTransfer(a: AuthCtx, dto: TransferDto) {
    if (dto.from === dto.to) throw new BadRequestException('CHOOSE TWO DIFFERENT WALLETS');
    return this.prisma.$transaction(async (db) => {
      const from = await this.wallet(db, a.householdId, dto.from);
      const to = await this.wallet(db, a.householdId, dto.to);
      const t = await db.transfer.create({
        data: {
          householdId: a.householdId,
          date: toDate(dto.date),
          fromWalletId: from.id,
          toWalletId: to.id,
          amount: dto.amount,
          note: dto.note?.trim() || null,
        },
        include: TRF_INC,
      });
      await this.assertNotOverdrawn(db, from.id);
      return mapTransfer(t);
    });
  }

  async deleteTransfer(a: AuthCtx, id: string) {
    const { count } = await this.prisma.transfer.deleteMany({ where: { id, householdId: a.householdId } });
    if (!count) throw new NotFoundException('TRANSFER NOT FOUND');
    return { ok: true };
  }

  /* ---------- categories ---------- */

  private async parentId(db: Db, hid: string, dto: CategoryDto, selfId?: string) {
    if (!dto.parent) return null;
    const parent = await this.category(db, hid, dto.type, upper(dto.parent));
    if (parent.id === selfId) throw new BadRequestException('A CATEGORY CANNOT BE ITS OWN PARENT');
    if (parent.parentId) throw new BadRequestException('SUB-CATEGORIES CANNOT HAVE THEIR OWN SUB-CATEGORIES');
    return parent.id;
  }

  async createCategory(a: AuthCtx, dto: CategoryDto) {
    const c = await this.prisma.category.create({
      data: {
        householdId: a.householdId,
        name: upper(dto.name),
        type: dto.type,
        color: dto.color,
        active: dto.active ?? true,
        custom: true,
        parentId: await this.parentId(this.prisma, a.householdId, dto),
      },
      include: CAT_INC,
    });
    return mapCategory(c);
  }

  async updateCategory(a: AuthCtx, id: string, dto: CategoryDto) {
    const current = await this.prisma.category.findFirst({ where: { id, householdId: a.householdId } });
    if (!current) throw new NotFoundException('CATEGORY NOT FOUND');
    if (current.type !== dto.type) throw new BadRequestException('CATEGORY TYPE CANNOT BE CHANGED');
    const c = await this.prisma.category.update({
      where: { id },
      data: {
        name: upper(dto.name),
        color: dto.color,
        active: dto.active ?? current.active,
        parentId: await this.parentId(this.prisma, a.householdId, dto, id),
      },
      include: CAT_INC,
    });
    return mapCategory(c);
  }

  async setCategoryActive(a: AuthCtx, id: string, active: boolean) {
    const { count } = await this.prisma.category.updateMany({
      where: { id, householdId: a.householdId },
      data: { active },
    });
    if (!count) throw new NotFoundException('CATEGORY NOT FOUND');
    return mapCategory(await this.prisma.category.findUniqueOrThrow({ where: { id }, include: CAT_INC }));
  }

  /* ---------- transactions ---------- */

  private async txData(db: Db, hid: string, dto: TransactionDto) {
    const [category, member, wallet] = await Promise.all([
      this.category(db, hid, dto.type, dto.category),
      this.member(db, hid, dto.member),
      this.wallet(db, hid, dto.account),
    ]);
    return {
      date: toDate(dto.date),
      title: dto.title.trim(),
      type: dto.type,
      amount: dto.amount,
      categoryId: category.id,
      memberId: member.id,
      walletId: wallet.id,
      notes: dto.notes?.trim() || null,
    };
  }

  async createTransaction(a: AuthCtx, dto: TransactionDto, link: { recurringId?: string; plannedId?: string } = {}, tx?: Db) {
    const run = async (db: Db) => {
      const data = await this.txData(db, a.householdId, dto);
      const t = await db.transaction.create({
        data: { ...data, ...link, householdId: a.householdId },
        include: TX_INC,
      });
      if (dto.type === 'EXPENSE') await this.assertNotOverdrawn(db, data.walletId);
      return mapTx(t);
    };
    return tx ? run(tx) : this.prisma.$transaction(run);
  }

  async updateTransaction(a: AuthCtx, id: string, dto: TransactionDto) {
    return this.prisma.$transaction(async (db) => {
      const current = await db.transaction.findFirst({ where: { id, householdId: a.householdId } });
      if (!current) throw new NotFoundException('ENTRY NOT FOUND');
      const data = await this.txData(db, a.householdId, dto);
      const t = await db.transaction.update({ where: { id }, data, include: TX_INC });
      if (dto.type === 'EXPENSE') await this.assertNotOverdrawn(db, data.walletId);
      return mapTx(t);
    });
  }

  async deleteTransaction(a: AuthCtx, id: string) {
    const { count } = await this.prisma.transaction.deleteMany({ where: { id, householdId: a.householdId } });
    if (!count) throw new NotFoundException('ENTRY NOT FOUND');
    return { ok: true };
  }

  async searchTransactions(a: AuthCtx, q: SearchQuery) {
    const where: Prisma.TransactionWhereInput = {
      householdId: a.householdId,
      type: q.type,
      date: q.from || q.to ? { gte: q.from ? toDate(q.from) : undefined, lte: q.to ? toDate(q.to) : undefined } : undefined,
      category: q.category ? { name: upper(q.category) } : undefined,
      wallet: q.account ? { name: { contains: q.account, mode: 'insensitive' } } : undefined,
      OR: q.text
        ? [
            { title: { contains: q.text, mode: 'insensitive' } },
            { notes: { contains: q.text, mode: 'insensitive' } },
          ]
        : undefined,
    };
    const [rows, agg] = await Promise.all([
      this.prisma.transaction.findMany({
        where,
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        take: q.limit ?? 50,
        include: TX_INC,
      }),
      this.prisma.transaction.aggregate({ where, _sum: { amount: true }, _count: true }),
    ]);
    return { count: agg._count, total: num(agg._sum.amount ?? 0n), entries: rows.map(mapTx) };
  }

  /* ---------- budgets ---------- */

  async saveBudget(a: AuthCtx, dto: BudgetDto) {
    const category = await this.category(this.prisma, a.householdId, dto.type, dto.category);
    const key = { householdId: a.householdId, month: dto.month, categoryId: category.id };
    const b = await this.prisma.budget.upsert({
      where: { householdId_month_categoryId: key },
      create: { ...key, limit: dto.limit },
      update: { limit: dto.limit },
      include: BUD_INC,
    });
    return mapBudget(b);
  }

  async deleteBudget(a: AuthCtx, id: string) {
    const { count } = await this.prisma.budget.deleteMany({ where: { id, householdId: a.householdId } });
    if (!count) throw new NotFoundException('BUDGET NOT FOUND');
    return { ok: true };
  }

  async copyBudgets(a: AuthCtx, month: string) {
    const hid = a.householdId;
    const [source, existing] = await Promise.all([
      this.prisma.budget.findMany({ where: { householdId: hid, month: shiftMonth(month, -1) } }),
      this.prisma.budget.findMany({ where: { householdId: hid, month }, select: { categoryId: true } }),
    ]);
    const have = new Set(existing.map((b) => b.categoryId));
    const missing = source.filter((s) => !have.has(s.categoryId));
    await this.prisma.budget.createMany({
      data: missing.map((s) => ({ householdId: hid, month, categoryId: s.categoryId, limit: s.limit })),
    });
    const created = await this.prisma.budget.findMany({
      where: { householdId: hid, month, categoryId: { in: missing.map((m) => m.categoryId) } },
      include: BUD_INC,
    });
    return created.map(mapBudget);
  }

  /* ---------- recurring ---------- */

  private async recurringData(hid: string, dto: RecurringDto) {
    const [category, member, wallet] = await Promise.all([
      this.category(this.prisma, hid, dto.type, dto.category),
      this.member(this.prisma, hid, dto.member),
      this.wallet(this.prisma, hid, dto.account),
    ]);
    return {
      title: dto.title.trim(),
      type: dto.type,
      amount: dto.amount,
      dayOfMonth: dto.dayOfMonth,
      frequency: dto.frequency,
      categoryId: category.id,
      memberId: member.id,
      walletId: wallet.id,
      active: dto.active ?? true,
      autoDebit: dto.autoDebit ?? false,
    };
  }

  async createRecurring(a: AuthCtx, dto: RecurringDto) {
    const data = await this.recurringData(a.householdId, dto);
    const r = await this.prisma.recurringItem.create({
      data: { ...data, householdId: a.householdId },
      include: REC_INC,
    });
    return mapRecurring(r);
  }

  private async ownRecurring(a: AuthCtx, id: string) {
    const r = await this.prisma.recurringItem.findFirst({
      where: { id, householdId: a.householdId },
      include: REC_INC,
    });
    if (!r) throw new NotFoundException('RECURRING RULE NOT FOUND');
    return r;
  }

  async updateRecurring(a: AuthCtx, id: string, dto: RecurringDto) {
    await this.ownRecurring(a, id);
    const data = await this.recurringData(a.householdId, dto);
    return mapRecurring(await this.prisma.recurringItem.update({ where: { id }, data, include: REC_INC }));
  }

  async setRecurringActive(a: AuthCtx, id: string, active: boolean) {
    await this.ownRecurring(a, id);
    return mapRecurring(
      await this.prisma.recurringItem.update({ where: { id }, data: { active }, include: REC_INC }),
    );
  }

  async deleteRecurring(a: AuthCtx, id: string) {
    await this.ownRecurring(a, id);
    await this.prisma.recurringItem.delete({ where: { id } });
    return { ok: true };
  }

  async logRecurring(a: AuthCtx, id: string, date: string) {
    const r = await this.ownRecurring(a, id);
    return this.createTransaction(
      a,
      {
        date,
        title: r.title,
        category: r.category.name,
        type: r.type,
        amount: num(r.amount),
        member: r.member.name,
        account: r.wallet.name,
        notes: `Logged from recurring rule (Day ${r.dayOfMonth})`,
      },
      { recurringId: r.id },
    );
  }

  /* ---------- planned expenses ---------- */

  private async plannedData(hid: string, dto: PlannedDto) {
    const [category, owner] = await Promise.all([
      this.category(this.prisma, hid, 'EXPENSE', dto.category),
      this.member(this.prisma, hid, dto.owner),
    ]);
    return {
      title: dto.title.trim(),
      categoryId: category.id,
      targetAmount: dto.targetAmount,
      fundedAmount: Math.min(dto.fundedAmount ?? 0, dto.targetAmount),
      targetDate: toDate(dto.targetDate),
      priority: dto.priority,
      ownerId: owner.id,
      notes: dto.notes?.trim() || null,
    };
  }

  async createPlanned(a: AuthCtx, dto: PlannedDto) {
    const data = await this.plannedData(a.householdId, dto);
    const p = await this.prisma.plannedExpense.create({
      data: { ...data, householdId: a.householdId },
      include: PLAN_INC,
    });
    return mapPlanned(p);
  }

  private async ownPlanned(db: Db, a: AuthCtx, id: string) {
    const p = await db.plannedExpense.findFirst({ where: { id, householdId: a.householdId }, include: PLAN_INC });
    if (!p) throw new NotFoundException('PLANNED EXPENSE NOT FOUND');
    return p;
  }

  async updatePlanned(a: AuthCtx, id: string, dto: PlannedDto) {
    await this.ownPlanned(this.prisma, a, id);
    const data = await this.plannedData(a.householdId, dto);
    return mapPlanned(await this.prisma.plannedExpense.update({ where: { id }, data, include: PLAN_INC }));
  }

  async deletePlanned(a: AuthCtx, id: string) {
    await this.ownPlanned(this.prisma, a, id);
    await this.prisma.plannedExpense.delete({ where: { id } });
    return { ok: true };
  }

  async allocatePlanned(a: AuthCtx, id: string, amount: number) {
    return this.prisma.$transaction(async (db) => {
      const p = await this.ownPlanned(db, a, id);
      if (p.executed) throw new BadRequestException('PLAN IS ALREADY EXECUTED');
      const funded = p.fundedAmount + BigInt(amount);
      const updated = await db.plannedExpense.update({
        where: { id },
        data: { fundedAmount: funded > p.targetAmount ? p.targetAmount : funded },
        include: PLAN_INC,
      });
      return mapPlanned(updated);
    });
  }

  async executePlanned(a: AuthCtx, id: string, date: string, account: string) {
    return this.prisma.$transaction(async (db) => {
      const p = await this.ownPlanned(db, a, id);
      if (p.executed) throw new BadRequestException('PLAN IS ALREADY EXECUTED');
      const transaction = await this.createTransaction(
        a,
        {
          date,
          title: p.title,
          category: p.category.name,
          type: 'EXPENSE',
          amount: num(p.targetAmount),
          member: p.owner.name,
          account,
          notes: 'Executed from Planned Expenses roadmap',
        },
        { plannedId: p.id },
        db,
      );
      const planned = await db.plannedExpense.update({
        where: { id },
        data: { executed: true, fundedAmount: p.targetAmount },
        include: PLAN_INC,
      });
      return { planned: mapPlanned(planned), transaction };
    });
  }

  /* ---------- vaults ---------- */

  async createVault(a: AuthCtx, dto: VaultDto) {
    const count = await this.prisma.vault.count({ where: { householdId: a.householdId } });
    const v = await this.prisma.vault.create({
      data: {
        householdId: a.householdId,
        name: upper(dto.name),
        code: `VLT-${String(count + 1).padStart(2, '0')}`,
        target: dto.target,
        balance: dto.balance ?? 0,
        monthlyContribution: dto.monthlyContribution ?? 0,
        accent: dto.accent ?? 'volt',
        note: dto.note?.trim() ?? '',
      },
    });
    return mapVault(v);
  }

  async updateVault(a: AuthCtx, id: string, dto: VaultDto) {
    const { count } = await this.prisma.vault.updateMany({
      where: { id, householdId: a.householdId },
      data: {
        name: upper(dto.name),
        target: dto.target,
        balance: dto.balance,
        monthlyContribution: dto.monthlyContribution,
        accent: dto.accent,
        note: dto.note?.trim(),
      },
    });
    if (!count) throw new NotFoundException('VAULT NOT FOUND');
    return mapVault(await this.prisma.vault.findUniqueOrThrow({ where: { id } }));
  }

  async depositVault(a: AuthCtx, id: string, amount: number) {
    const { count } = await this.prisma.vault.updateMany({
      where: { id, householdId: a.householdId },
      data: { balance: { increment: amount } },
    });
    if (!count) throw new NotFoundException('VAULT NOT FOUND');
    return mapVault(await this.prisma.vault.findUniqueOrThrow({ where: { id } }));
  }

  async deleteVault(a: AuthCtx, id: string) {
    const { count } = await this.prisma.vault.deleteMany({ where: { id, householdId: a.householdId } });
    if (!count) throw new NotFoundException('VAULT NOT FOUND');
    return { ok: true };
  }

  /* ---------- reports ---------- */

  async summary(a: AuthCtx, month: string) {
    const hid = a.householdId;
    const [byCategory, wallets, budgets] = await Promise.all([
      this.prisma.transaction.groupBy({
        by: ['categoryId', 'type'],
        where: { householdId: hid, date: monthRange(month) },
        _sum: { amount: true },
        _count: true,
      }),
      this.prisma.wallet.findMany({ where: { householdId: hid, archived: false }, orderBy: { createdAt: 'asc' } }),
      this.prisma.budget.findMany({ where: { householdId: hid, month }, include: BUD_INC }),
    ]);
    const categories = await this.prisma.category.findMany({
      where: { id: { in: byCategory.map((r) => r.categoryId) } },
      select: { id: true, name: true },
    });
    const nameOf = new Map(categories.map((c) => [c.id, c.name]));
    const lines = byCategory
      .map((r) => ({
        category: nameOf.get(r.categoryId) ?? '?',
        type: r.type,
        total: num(r._sum.amount ?? 0n),
        entries: r._count,
      }))
      .sort((x, y) => y.total - x.total);
    const sum = (type: TxType) => lines.filter((l) => l.type === type).reduce((acc, l) => acc + l.total, 0);
    const income = sum('INCOME');
    const expense = sum('EXPENSE');
    const balances = await Promise.all(
      wallets.map(async (w) => ({
        name: w.name,
        kind: w.kind,
        balance: await this.walletBalance(this.prisma, w.id),
      })),
    );
    return {
      month,
      income,
      expense,
      net: income - expense,
      byCategory: lines,
      wallets: balances,
      totalBalance: balances.reduce((acc, w) => acc + w.balance, 0),
      budgets: budgets.map((b) => {
        const actual = lines.find((l) => l.category === b.category.name && l.type === b.category.type)?.total ?? 0;
        const limit = num(b.limit);
        return {
          category: b.category.name,
          type: b.category.type,
          limit,
          actual,
          remaining: limit - actual,
          percent: limit > 0 ? Math.round((actual / limit) * 100) : 0,
        };
      }),
    };
  }
}
