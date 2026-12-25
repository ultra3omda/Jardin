import { Module } from '@nestjs/common';

import { CashRegisterController } from './cash-register.controller';
import { CashRegisterService } from './cash-register.service';
import { ExpensesController } from './expenses.controller';
import { ExpensesService } from './expenses.service';
import { SuppliersController } from './suppliers.controller';
import { SuppliersService } from './suppliers.service';

/** The till of a school, what it spends and to whom. */
@Module({
  controllers: [CashRegisterController, ExpensesController, SuppliersController],
  providers: [CashRegisterService, ExpensesService, SuppliersService],
  exports: [CashRegisterService],
})
export class CashRegisterModule {}
