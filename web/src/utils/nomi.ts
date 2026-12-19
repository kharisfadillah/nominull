import { Budget, Category, CurrencyCode, Transaction, WalletWithBalance } from '../types';
import { formatMoney } from './format';
import {
  CURRENT_MONTH,
  DAYS_IN_MONTH,
  DAY_OF_MONTH,
  TODAY,
  budgetLines,
  monthLabel,
  monthOf,
} from './finance';

export interface NomiContext {
  transactions: Transaction[];
  wallets: WalletWithBalance[];
  categories: Category[];
  budgets: Budget[];
  currency: CurrencyCode;
}

export type NomiReply =
  | { kind: 'ANSWER'; text: string; refs?: string[] }
  | { kind: 'DRAFT'; text: string; draft: Omit<Transaction, 'id'> };

// Keyword groups understood in Indonesian and English, mapped to a category.
const KEYWORDS: { words: string[]; category: string }[] = [
  { words: ['kopi', 'coffee', 'cafe', 'kafe'], category: 'COFFEE' },
  { words: ['makan', 'lunch', 'dinner', 'breakfast', 'sarapan', 'resto', 'restaurant', 'dining', 'food', 'jajan'], category: 'DINING' },
  { words: ['belanja', 'groceries', 'grocery', 'supermarket', 'pasar', 'market', 'sembako'], category: 'GROCERIES' },
  { words: ['bensin', 'fuel', 'parkir', 'parking', 'tol', 'toll', 'gojek', 'grab', 'taxi', 'transport', 'transportasi'], category: 'TRANSPORT' },
  { words: ['listrik', 'pln', 'internet', 'wifi', 'air', 'pulsa', 'utilities', 'tagihan'], category: 'UTILITIES' },
  { words: ['dokter', 'doctor', 'obat', 'medicine', 'apotek', 'health', 'healthcare', 'kesehatan'], category: 'HEALTHCARE' },
  { words: ['sekolah', 'school', 'les', 'tuition', 'education', 'pendidikan', 'buku'], category: 'EDUCATION' },
  { words: ['cicilan', 'kpr', 'mortgage', 'sewa', 'rent', 'housing', 'rumah'], category: 'HOUSING' },
  { words: ['software', 'langganan', 'subscription', 'hosting', 'domain'], category: 'SOFTWARE' },
  { words: ['nonton', 'movie', 'bioskop', 'game', 'hiburan', 'leisure', 'entertainment'], category: 'LEISURE' },
  { words: ['orang tua', 'parents', 'ortu'], category: 'PARENTS' },
  { words: ['gaji', 'salary', 'payroll'], category: 'SALARY' },
  { words: ['freelance', 'project', 'proyek', 'invoice', 'client', 'klien'], category: 'FREELANCE' },
  { words: ['bonus', 'thr'], category: 'BONUS' },
  { words: ['dividen', 'dividend', 'investasi', 'investment'], category: 'DIVIDEND' },
];

const INCOME_HINT = /\b(gaji|salary|terima|received|receive|income|pemasukan|bonus|thr|dividen|dividend|invoice|dibayar klien)\b/;
const RECORD_CMD = /^(tolong\s+)?(catat|record|log|add|tambah|input)\b/;
const QUESTION = /\?|\b(berapa|how much|how many|what|sisa|remaining|left|total|saldo|balance|ringkasan|summary|insight|analisa|analysis|warning|peringatan)\b/;

export function parseAmount(text: string): { amount: number; raw: string } | null {
  const re = /(?:rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(ribu|rb|k|juta|jt|mio|m)?\b/gi;
  let best: { amount: number; raw: string } | null = null;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const [raw, num, suffix] = m;
    let value: number;
    if (suffix) {
      const base = Number(num.replace(',', '.'));
      const mult = /^(ribu|rb|k)$/i.test(suffix) ? 1_000 : 1_000_000;
      value = Math.round(base * mult);
    } else if (/^\d{1,3}([.,]\d{3})+$/.test(num)) {
      value = Number(num.replace(/[.,]/g, ''));
    } else {
      value = Math.round(Number(num.replace(',', '.')));
    }
    if (!Number.isFinite(value) || value <= 0) continue;
    const candidate = { amount: value, raw };
    if (suffix) return candidate;
    if (!best || value > best.amount) best = candidate;
  }
  return best && best.amount >= 100 ? best : null;
}

function findWallet(text: string, wallets: WalletWithBalance[]): WalletWithBalance | undefined {
  const active = wallets.filter((w) => !w.archived);
  if (/\b(tunai|cash)\b/.test(text)) {
    const cash = active.find((w) => w.kind === 'CASH');
    if (cash) return cash;
  }
  let best: { w: WalletWithBalance; score: number } | undefined;
  for (const w of active) {
    const tokens = `${w.name} ${w.institution}`
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3 && !['bank', 'operating', 'pool', 'card', 'hand'].includes(t));
    const score = tokens.filter((t) => text.includes(t)).length;
    if (score > 0 && (!best || score > best.score)) best = { w, score };
  }
  return best?.w;
}

function findCategory(text: string, categories: Category[], type?: Transaction['type']): Category | undefined {
  const pool = categories.filter((c) => c.active && (!type || c.type === type));
  const direct = pool.find((c) => text.includes(c.name.toLowerCase()));
  if (direct) return direct;
  for (const group of KEYWORDS) {
    if (group.words.some((w) => text.includes(w))) {
      const cat = pool.find((c) => c.name === group.category);
      if (cat) return cat;
    }
  }
  return undefined;
}

const titleCase = (s: string) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());

function buildDraft(input: string, ctx: NomiContext): NomiReply {
  const text = input.toLowerCase();
  const parsed = parseAmount(text);
  if (!parsed) {
    return {
      kind: 'ANSWER',
      text: 'I could not find an amount. Try: "Record lunch 35k with GoPay" or "Catat makan siang 35rb pakai GoPay".',
    };
  }
  const type: Transaction['type'] = INCOME_HINT.test(text) ? 'INCOME' : 'EXPENSE';
  const wallet = findWallet(text, ctx.wallets) ?? ctx.wallets.find((w) => !w.archived);
  if (!wallet) {
    return { kind: 'ANSWER', text: 'There is no active wallet yet. Create one in the Wallets module first.' };
  }
  const category =
    findCategory(text, ctx.categories, type) ?? ctx.categories.find((c) => c.active && c.type === type);

  let title = text
    .replace(RECORD_CMD, '')
    .replace(parsed.raw.toLowerCase(), ' ')
    .replace(/\b(pakai|pake|using|with|via|dari|from|ke|to|di|at|rp|tunai|cash)\b.*$/, ' ')
    .replace(/[^a-z0-9&\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!title) title = category ? category.name.toLowerCase() : 'quick entry';

  const draft: Omit<Transaction, 'id'> = {
    date: TODAY,
    title: titleCase(title),
    category: category?.name ?? 'UNCATEGORIZED',
    type,
    amount: parsed.amount,
    member: wallet.owner,
    account: wallet.name,
    notes: 'Recorded via Nomimin quick input',
  };
  return {
    kind: 'DRAFT',
    text: 'Here is what I understood. Confirm to save it to the ledger.',
    draft,
  };
}

export function buildInsights(ctx: NomiContext): string[] {
  const { currency } = ctx;
  const lines = budgetLines(ctx.budgets, ctx.transactions, CURRENT_MONTH).filter((l) => l.type === 'EXPENSE');
  const out: string[] = [];
  const cap = lines.reduce((a, l) => a + l.limit, 0);
  const spent = lines.reduce((a, l) => a + l.actual, 0);
  if (cap > 0) {
    const projected = Math.round((spent / DAY_OF_MONTH) * DAYS_IN_MONTH);
    const daily = Math.round(spent / DAY_OF_MONTH);
    out.push(
      projected > cap
        ? `EARLY WARNING: budgeted spending runs at ${formatMoney(daily, currency)}/day. At this pace you end ${monthLabel(CURRENT_MONTH)} at ${formatMoney(projected, currency)}, which is ${formatMoney(projected - cap, currency)} over the ${formatMoney(cap, currency)} plan.`
        : `Pace is safe: ${formatMoney(daily, currency)}/day projects to ${formatMoney(projected, currency)} against a ${formatMoney(cap, currency)} plan.`
    );
  }
  const over = lines.filter((l) => l.percent >= 100);
  if (over.length > 0) {
    out.push(`Over limit: ${over.map((l) => `${l.category} (${l.percent}%)`).join(', ')}.`);
  }
  const near = lines.filter((l) => l.percent >= 75 && l.percent < 100);
  if (near.length > 0) {
    out.push(`Near limit: ${near.map((l) => `${l.category} (${l.percent}%)`).join(', ')}.`);
  }
  const byCat = new Map<string, number>();
  for (const t of ctx.transactions) {
    if (t.type !== 'EXPENSE' || monthOf(t.date) !== CURRENT_MONTH) continue;
    byCat.set(t.category, (byCat.get(t.category) ?? 0) + t.amount);
  }
  const top = Array.from(byCat.entries()).sort((a, b) => b[1] - a[1])[0];
  if (top) {
    const total = Array.from(byCat.values()).reduce((a, v) => a + v, 0);
    out.push(
      `Largest outflow this month: ${top[0]} at ${formatMoney(top[1], currency)} (${Math.round((top[1] / total) * 100)}% of spending).`
    );
  }
  return out;
}

function answerQuery(input: string, ctx: NomiContext): NomiReply {
  const text = input.toLowerCase();
  const { currency } = ctx;
  const monthTx = ctx.transactions.filter((t) => monthOf(t.date) === CURRENT_MONTH);
  const label = monthLabel(CURRENT_MONTH);

  if (/\b(insight|ringkasan|summary|analisa|analysis|warning|peringatan|pola|pattern)\b/.test(text)) {
    const insights = buildInsights(ctx);
    return {
      kind: 'ANSWER',
      text: insights.length ? insights.join('\n') : 'Not enough data for insights yet.',
      refs: [`${monthTx.length} entries in ${label}`],
    };
  }

  if (/\b(saldo|balance)\b/.test(text)) {
    const wallet = findWallet(text, ctx.wallets);
    if (wallet) {
      return {
        kind: 'ANSWER',
        text: `${wallet.name} holds ${formatMoney(wallet.balance, currency)}.`,
        refs: [`Opening ${formatMoney(wallet.openingBalance, currency)}`, `${wallet.entryCount} entries`],
      };
    }
    const active = ctx.wallets.filter((w) => !w.archived);
    return {
      kind: 'ANSWER',
      text: `Combined balance across ${active.length} wallets is ${formatMoney(active.reduce((a, w) => a + w.balance, 0), currency)}.`,
      refs: active.map((w) => `${w.name}: ${formatMoney(w.balance, currency, true)}`),
    };
  }

  if (/\b(sisa|remaining|left|budget|anggaran)\b/.test(text)) {
    const lines = budgetLines(ctx.budgets, ctx.transactions, CURRENT_MONTH).filter((l) => l.type === 'EXPENSE');
    const cat = findCategory(text, ctx.categories, 'EXPENSE');
    const line = cat && lines.find((l) => l.category === cat.name);
    if (cat && !line) {
      return { kind: 'ANSWER', text: `${cat.name} has no budget set for ${label}. Add one in the Budgets module.` };
    }
    if (line) {
      return {
        kind: 'ANSWER',
        text:
          line.variance >= 0
            ? `${line.category} has ${formatMoney(line.variance, currency)} left this month (${line.percent}% used).`
            : `${line.category} is ${formatMoney(-line.variance, currency)} over its limit (${line.percent}% used).`,
        refs: [`Limit ${formatMoney(line.limit, currency)}`, `Spent ${formatMoney(line.actual, currency)}`],
      };
    }
    const cap = lines.reduce((a, l) => a + l.limit, 0);
    const spent = lines.reduce((a, l) => a + l.actual, 0);
    return {
      kind: 'ANSWER',
      text: `Across ${lines.length} budgeted categories you have ${formatMoney(cap - spent, currency)} left for ${label}.`,
      refs: [`Plan ${formatMoney(cap, currency)}`, `Spent ${formatMoney(spent, currency)}`],
    };
  }

  if (/\b(pemasukan|income|inflow|earned|penghasilan)\b/.test(text)) {
    const rows = monthTx.filter((t) => t.type === 'INCOME');
    return {
      kind: 'ANSWER',
      text: `Total income in ${label} is ${formatMoney(rows.reduce((a, t) => a + t.amount, 0), currency)}.`,
      refs: [`${rows.length} income entries`],
    };
  }

  // Spending question: try title keywords first, then category, then overall.
  const expenses = monthTx.filter((t) => t.type === 'EXPENSE');
  const group = KEYWORDS.find((g) => g.words.some((w) => text.includes(w)));
  if (group) {
    const hits = expenses.filter((t) => {
      const hay = `${t.title} ${t.notes ?? ''}`.toLowerCase();
      return t.category === group.category || group.words.some((w) => hay.includes(w));
    });
    return {
      kind: 'ANSWER',
      text: `Spending matching "${group.words[0]}" in ${label}: ${formatMoney(hits.reduce((a, t) => a + t.amount, 0), currency)}.`,
      refs: hits.length ? hits.slice(0, 4).map((t) => `${t.date} ${t.title}`) : ['No matching entries'],
    };
  }
  const cat = findCategory(text, ctx.categories, 'EXPENSE');
  if (cat) {
    const hits = expenses.filter((t) => t.category === cat.name);
    return {
      kind: 'ANSWER',
      text: `${cat.name} spending in ${label}: ${formatMoney(hits.reduce((a, t) => a + t.amount, 0), currency)}.`,
      refs: [`${hits.length} entries`],
    };
  }
  return {
    kind: 'ANSWER',
    text: `Total spending in ${label} is ${formatMoney(expenses.reduce((a, t) => a + t.amount, 0), currency)}.`,
    refs: [`${expenses.length} expense entries`],
  };
}

export function askNomi(input: string, ctx: NomiContext): NomiReply {
  const text = input.trim().toLowerCase();
  if (!text) return { kind: 'ANSWER', text: 'Type a question or a transaction to record.' };
  if (RECORD_CMD.test(text)) return buildDraft(input, ctx);
  if (QUESTION.test(text)) return answerQuery(input, ctx);
  if (parseAmount(text)) return buildDraft(input, ctx);
  return answerQuery(input, ctx);
}
