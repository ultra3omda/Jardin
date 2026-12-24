/**
 * The made-up school of the two dashboard previews. Its figures agree with each other
 * (175 + 8 + 2 + 1 = 186 students) and the labels are those of the real dashboard
 * (`lib/dashboard`), so the previews show nothing that the product does not have.
 */
export const EXAMPLE_KPIS = [
  { key: 'students', value: 186, suffix: '' },
  { key: 'attendance', value: 94, suffix: '%' },
  { key: 'latePayments', value: 7, suffix: '' },
  { key: 'average', value: 14, suffix: '/20' },
] as const;

export const EXAMPLE_ATTENDANCE = [
  { key: 'present', value: 175 },
  { key: 'absent', value: 8 },
  { key: 'late', value: 2 },
  { key: 'excused', value: 1 },
] as const;

export const EXAMPLE_TO_DO = {
  payments: { count: 7, amount: 840 },
  absences: { count: 10 },
};
