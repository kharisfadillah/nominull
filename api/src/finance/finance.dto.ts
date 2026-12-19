import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const MAX = Number.MAX_SAFE_INTEGER;
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const TX_TYPES = ['INCOME', 'EXPENSE'] as const;
const COLORS = ['volt', 'cyan', 'amber', 'vermilion'];

const Amount = () => (target: object, key: string) => {
  IsInt()(target, key);
  Min(1)(target, key);
  Max(MAX)(target, key);
};
const Name = (max = 80) => (target: object, key: string) => {
  IsString()(target, key);
  Length(1, max)(target, key);
};

export class WalletDto {
  @Name() name: string;
  @IsString() @MaxLength(80) institution: string;
  @IsIn(['CASH', 'BANK', 'EWALLET', 'CARD']) kind: 'CASH' | 'BANK' | 'EWALLET' | 'CARD';
  @Name(40) owner: string;
  @IsInt() @Min(-MAX) @Max(MAX) openingBalance: number;
  @IsOptional() @IsBoolean() archived?: boolean;
  @IsIn(['WARN', 'BLOCK']) negativePolicy: 'WARN' | 'BLOCK';
}

export class ArchiveDto {
  @IsBoolean() archived: boolean;
}

export class TransferDto {
  @Matches(DATE) date: string;
  @Name() from: string;
  @Name() to: string;
  @Amount() amount: number;
  @IsOptional() @IsString() @MaxLength(300) note?: string;
}

export class CategoryDto {
  @Name(40) name: string;
  @IsIn(TX_TYPES) type: 'INCOME' | 'EXPENSE';
  @IsIn(COLORS) color: string;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsString() @MaxLength(40) parent?: string;
}

export class ActiveDto {
  @IsBoolean() active: boolean;
}

export class TransactionDto {
  @Matches(DATE) date: string;
  @Name(160) title: string;
  @Name(40) category: string;
  @IsIn(TX_TYPES) type: 'INCOME' | 'EXPENSE';
  @Amount() amount: number;
  @Name(40) member: string;
  @Name() account: string;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}

export class BudgetDto {
  @Matches(MONTH) month: string;
  @Name(40) category: string;
  @IsIn(TX_TYPES) type: 'INCOME' | 'EXPENSE';
  @Amount() limit: number;
}

export class MonthDto {
  @Matches(MONTH) month: string;
}

export class RecurringDto {
  @Name(160) title: string;
  @Name(40) category: string;
  @IsIn(TX_TYPES) type: 'INCOME' | 'EXPENSE';
  @Amount() amount: number;
  @IsInt() @Min(1) @Max(31) dayOfMonth: number;
  @IsIn(['MONTHLY', 'BIWEEKLY', 'QUARTERLY']) frequency: 'MONTHLY' | 'BIWEEKLY' | 'QUARTERLY';
  @Name(40) member: string;
  @Name() account: string;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsBoolean() autoDebit?: boolean;
}

export class DateDto {
  @Matches(DATE) date: string;
}

export class PlannedDto {
  @Name(160) title: string;
  @Name(40) category: string;
  @Amount() targetAmount: number;
  @IsOptional() @IsInt() @Min(0) @Max(MAX) fundedAmount?: number;
  @Matches(DATE) targetDate: string;
  @IsIn(['ESSENTIAL', 'SCHEDULED', 'ASPIRATIONAL']) priority: 'ESSENTIAL' | 'SCHEDULED' | 'ASPIRATIONAL';
  @Name(40) owner: string;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}

export class AmountDto {
  @Amount() amount: number;
}

export class ExecutePlanDto {
  @Matches(DATE) date: string;
  @Name() account: string;
}

export class VaultDto {
  @Name() name: string;
  @Amount() target: number;
  @IsOptional() @IsInt() @Min(0) @Max(MAX) balance?: number;
  @IsOptional() @IsInt() @Min(0) @Max(MAX) monthlyContribution?: number;
  @IsOptional() @IsIn(['volt', 'cyan', 'amber']) accent?: string;
  @IsOptional() @IsString() @MaxLength(200) note?: string;
}

export class SummaryQuery {
  @Matches(MONTH) month: string;
}

export class SearchQuery {
  @IsOptional() @Matches(DATE) from?: string;
  @IsOptional() @Matches(DATE) to?: string;
  @IsOptional() @IsIn(TX_TYPES) type?: 'INCOME' | 'EXPENSE';
  @IsOptional() @IsString() @MaxLength(40) category?: string;
  @IsOptional() @IsString() @MaxLength(80) account?: string;
  @IsOptional() @IsString() @MaxLength(80) text?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(200) limit?: number;
}
