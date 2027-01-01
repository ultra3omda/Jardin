import { isMonthToSimulate } from '@ecole-saas/shared';
import { BadRequestException, Injectable } from '@nestjs/common';

import { schoolOf } from '../../attendance/classroom/school-checks';
import { todayAt } from '../../attendance/classroom/school-clock';
import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import { PrismaService } from '../../common/prisma/prisma.service';
import { REFUSAL } from '../hr-refusals';
import { EmployerProfileService } from '../legal-files/employer-profile.service';
import type { PayslipSimulationDto, SimulatePayslipDto } from './payslip-simulation.dto';
import { simulatePayslip } from './simulate-payslip';

/**
 * The legal engine, tried out before any real payslip comes from it. It names nobody, and neither
 * a payslip nor a trace is written.
 */
@Injectable()
export class PayslipSimulationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly employer: EmployerProfileService,
  ) {}

  async simulate(
    asked: SimulatePayslipDto,
    user: AuthenticatedUser,
  ): Promise<PayslipSimulationDto> {
    const profile = await this.employer.read(user);
    const today = await todayAt(this.prisma, schoolOf(user));
    if (!isMonthToSimulate(asked.period, today)) {
      throw new BadRequestException(REFUSAL.SIMULATION_MONTH_OUT_OF_REACH);
    }
    return simulatePayslip(asked, profile);
  }
}
