import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

import { type AuthenticatedUser, CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { PayslipSimulationDto, SimulatePayslipDto } from './payslip-simulation.dto';
import { PayslipSimulationService } from './payslip-simulation.service';

@ApiTags('hr-payroll')
@ApiBearerAuth('access-token')
@Roles(UserRole.SCHOOL_ADMIN)
@Controller('hr/payslip-simulations')
export class PayslipSimulationController {
  constructor(private readonly simulations: PayslipSimulationService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Work out a pay from the legal values; nothing is kept' })
  @ApiResponse({ status: 200, type: PayslipSimulationDto })
  simulate(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SimulatePayslipDto,
  ): Promise<PayslipSimulationDto> {
    return this.simulations.simulate(dto, user);
  }
}
