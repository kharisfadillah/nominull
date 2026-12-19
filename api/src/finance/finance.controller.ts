import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { Auth, AuthCtx } from '../auth/auth.guard';
import {
  ActiveDto,
  AmountDto,
  ArchiveDto,
  BudgetDto,
  CategoryDto,
  DateDto,
  ExecutePlanDto,
  MonthDto,
  PlannedDto,
  RecurringDto,
  SearchQuery,
  SummaryQuery,
  TransactionDto,
  TransferDto,
  VaultDto,
  WalletDto,
} from './finance.dto';
import { FinanceService } from './finance.service';

@Controller()
export class FinanceController {
  constructor(private readonly f: FinanceService) {}

  @Get('state')
  state(@Auth() a: AuthCtx) {
    return this.f.state(a);
  }

  @Post('wallets')
  createWallet(@Auth() a: AuthCtx, @Body() dto: WalletDto) {
    return this.f.createWallet(a, dto);
  }
  @Put('wallets/:id')
  updateWallet(@Auth() a: AuthCtx, @Param('id') id: string, @Body() dto: WalletDto) {
    return this.f.updateWallet(a, id, dto);
  }
  @Patch('wallets/:id/archived')
  archiveWallet(@Auth() a: AuthCtx, @Param('id') id: string, @Body() dto: ArchiveDto) {
    return this.f.archiveWallet(a, id, dto.archived);
  }
  @Delete('wallets/:id')
  deleteWallet(@Auth() a: AuthCtx, @Param('id') id: string) {
    return this.f.deleteWallet(a, id);
  }

  @Post('transfers')
  createTransfer(@Auth() a: AuthCtx, @Body() dto: TransferDto) {
    return this.f.createTransfer(a, dto);
  }
  @Delete('transfers/:id')
  deleteTransfer(@Auth() a: AuthCtx, @Param('id') id: string) {
    return this.f.deleteTransfer(a, id);
  }

  @Post('categories')
  createCategory(@Auth() a: AuthCtx, @Body() dto: CategoryDto) {
    return this.f.createCategory(a, dto);
  }
  @Put('categories/:id')
  updateCategory(@Auth() a: AuthCtx, @Param('id') id: string, @Body() dto: CategoryDto) {
    return this.f.updateCategory(a, id, dto);
  }
  @Patch('categories/:id/active')
  setCategoryActive(@Auth() a: AuthCtx, @Param('id') id: string, @Body() dto: ActiveDto) {
    return this.f.setCategoryActive(a, id, dto.active);
  }

  @Get('transactions')
  searchTransactions(@Auth() a: AuthCtx, @Query() q: SearchQuery) {
    return this.f.searchTransactions(a, q);
  }
  @Post('transactions')
  createTransaction(@Auth() a: AuthCtx, @Body() dto: TransactionDto) {
    return this.f.createTransaction(a, dto);
  }
  @Put('transactions/:id')
  updateTransaction(@Auth() a: AuthCtx, @Param('id') id: string, @Body() dto: TransactionDto) {
    return this.f.updateTransaction(a, id, dto);
  }
  @Delete('transactions/:id')
  deleteTransaction(@Auth() a: AuthCtx, @Param('id') id: string) {
    return this.f.deleteTransaction(a, id);
  }

  @Put('budgets')
  saveBudget(@Auth() a: AuthCtx, @Body() dto: BudgetDto) {
    return this.f.saveBudget(a, dto);
  }
  @Post('budgets/copy-previous')
  copyBudgets(@Auth() a: AuthCtx, @Body() dto: MonthDto) {
    return this.f.copyBudgets(a, dto.month);
  }
  @Delete('budgets/:id')
  deleteBudget(@Auth() a: AuthCtx, @Param('id') id: string) {
    return this.f.deleteBudget(a, id);
  }

  @Post('recurring')
  createRecurring(@Auth() a: AuthCtx, @Body() dto: RecurringDto) {
    return this.f.createRecurring(a, dto);
  }
  @Put('recurring/:id')
  updateRecurring(@Auth() a: AuthCtx, @Param('id') id: string, @Body() dto: RecurringDto) {
    return this.f.updateRecurring(a, id, dto);
  }
  @Patch('recurring/:id/active')
  setRecurringActive(@Auth() a: AuthCtx, @Param('id') id: string, @Body() dto: ActiveDto) {
    return this.f.setRecurringActive(a, id, dto.active);
  }
  @Post('recurring/:id/log')
  logRecurring(@Auth() a: AuthCtx, @Param('id') id: string, @Body() dto: DateDto) {
    return this.f.logRecurring(a, id, dto.date);
  }
  @Delete('recurring/:id')
  deleteRecurring(@Auth() a: AuthCtx, @Param('id') id: string) {
    return this.f.deleteRecurring(a, id);
  }

  @Post('planned')
  createPlanned(@Auth() a: AuthCtx, @Body() dto: PlannedDto) {
    return this.f.createPlanned(a, dto);
  }
  @Put('planned/:id')
  updatePlanned(@Auth() a: AuthCtx, @Param('id') id: string, @Body() dto: PlannedDto) {
    return this.f.updatePlanned(a, id, dto);
  }
  @Post('planned/:id/allocate')
  allocatePlanned(@Auth() a: AuthCtx, @Param('id') id: string, @Body() dto: AmountDto) {
    return this.f.allocatePlanned(a, id, dto.amount);
  }
  @Post('planned/:id/execute')
  executePlanned(@Auth() a: AuthCtx, @Param('id') id: string, @Body() dto: ExecutePlanDto) {
    return this.f.executePlanned(a, id, dto.date, dto.account);
  }
  @Delete('planned/:id')
  deletePlanned(@Auth() a: AuthCtx, @Param('id') id: string) {
    return this.f.deletePlanned(a, id);
  }

  @Post('vaults')
  createVault(@Auth() a: AuthCtx, @Body() dto: VaultDto) {
    return this.f.createVault(a, dto);
  }
  @Put('vaults/:id')
  updateVault(@Auth() a: AuthCtx, @Param('id') id: string, @Body() dto: VaultDto) {
    return this.f.updateVault(a, id, dto);
  }
  @Post('vaults/:id/deposit')
  depositVault(@Auth() a: AuthCtx, @Param('id') id: string, @Body() dto: AmountDto) {
    return this.f.depositVault(a, id, dto.amount);
  }
  @Delete('vaults/:id')
  deleteVault(@Auth() a: AuthCtx, @Param('id') id: string) {
    return this.f.deleteVault(a, id);
  }

  @Get('reports/summary')
  summary(@Auth() a: AuthCtx, @Query() q: SummaryQuery) {
    return this.f.summary(a, q.month);
  }
}
