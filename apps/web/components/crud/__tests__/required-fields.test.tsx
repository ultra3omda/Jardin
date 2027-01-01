import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';

import { ActivityForm } from '../activity-form';
import { BusRouteForm } from '../bus-route-form';
import { CanteenMenuForm } from '../canteen-menu-form';
import { DailyLogForm } from '../daily-log-form';
import { DisciplineIncidentForm } from '../discipline-incident-form';
import { aContract } from '@/app/[locale]/(app)/hr/__tests__/staff-file';
import { contractValues } from '@/lib/validation/contract.schemas';
import { EmploymentContractForm } from '../employment-contract-form';
import { HealthRecordForm } from '../health-record-form';
import { InfirmaryVisitForm } from '../infirmary-visit-form';
import { LeaveRequestForm } from '../leave-request-form';
import { MealPlanForm } from '../meal-plan-form';
import { PayslipComponentForm } from '../payslip-component-form';
import { PayslipGenerateForm } from '../payslip-generate-form';
import { SafetyDrillForm } from '../safety-drill-form';
import { SecurityIncidentForm } from '../security-incident-form';
import { StaffCreateForm, StaffEditForm } from '../staff-form';
import { TransportAssignmentForm } from '../transport-assignment-form';
import { VaccinationForm } from '../vaccination-form';
import { VisitorLogForm } from '../visitor-log-form';

const noop = () => {};
const actions = { pending: false, onSubmit: noop, onCancel: noop };
const props = { ...actions, submitLabel: 'Enregistrer' };
const employees = [{ id: 'e1', label: 'Salma Ben Ali' }];
const staff = {
  firstName: 'Salma',
  lastName: 'Ben Ali',
  email: 'salma@ecole.test',
  hasAccess: true,
};

const FORMS: [name: string, form: ReactElement][] = [
  ['activity', <ActivityForm key="1" {...props} />],
  ['bus route', <BusRouteForm key="2" {...props} />],
  ['canteen menu', <CanteenMenuForm key="3" {...props} />],
  ['daily log', <DailyLogForm key="4" {...props} />],
  ['discipline incident', <DisciplineIncidentForm key="5" {...props} />],
  ['employment contract', <EmploymentContractForm key="6" {...props} employees={employees} />],
  ['health record', <HealthRecordForm key="7" {...props} />],
  ['infirmary visit', <InfirmaryVisitForm key="8" {...props} />],
  ['leave request', <LeaveRequestForm key="9" {...props} />],
  ['meal plan', <MealPlanForm key="10" {...props} />],
  ['pay-slip line', <PayslipComponentForm key="11" pending={false} onSubmit={noop} />],
  ['pay slip', <PayslipGenerateForm key="12" {...actions} employees={employees} />],
  ['safety drill', <SafetyDrillForm key="13" {...props} />],
  ['security incident', <SecurityIncidentForm key="14" {...props} />],
  ['new staff member', <StaffCreateForm key="15" {...props} />],
  ['staff member', <StaffEditForm key="16" {...actions} person={staff} />],
  ['transport assignment', <TransportAssignmentForm key="17" {...props} routes={[]} />],
  ['vaccination', <VaccinationForm key="18" {...props} />],
  ['visitor', <VisitorLogForm key="19" {...props} />],
];

type LabelledControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const labelsOf = (form: Element, selector: string) =>
  [...form.querySelectorAll<LabelledControl>(selector)].map((el) => el.labels?.[0]?.textContent);

describe('required fields', () => {
  it.each(FORMS)('are the ones the %s form refuses when empty', async (_name, form) => {
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>{form}</QueryClientProvider>,
    );
    container
      .querySelectorAll('input:not([type=checkbox], [type=file]), textarea')
      .forEach((field) => fireEvent.change(field, { target: { value: '' } }));
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    await waitFor(() => expect(labelsOf(container, '[aria-invalid=true]')).not.toHaveLength(0));

    expect(labelsOf(container, '[aria-required=true]')).toEqual(
      labelsOf(container, '[aria-invalid=true]'),
    );
  });

  it('do not include the employee of an existing contract, who cannot be changed', () => {
    render(
      <EmploymentContractForm
        {...props}
        employees={employees}
        written={contractValues(aContract())}
      />,
    );

    expect(screen.getByLabelText('Employé')).toBeDisabled();
    expect(screen.getByLabelText('Employé')).not.toBeRequired();
  });
});
