/** The sizes of a school that the demo form offers. The API takes no other (`CreateDemoRequestDto`). */
export const STUDENTS_COUNT_RANGES = ['<50', '50-200', '200-500', '500+'] as const;
export type StudentsCountRange = (typeof STUDENTS_COUNT_RANGES)[number];

/** Their words, for the prospect and for those who answer: `landing.demoForm.studentsCountOptions`. */
export const STUDENTS_COUNT_TEXTS = {
  '<50': 'lt50',
  '50-200': '50to200',
  '200-500': '200to500',
  '500+': 'gt500',
} as const satisfies Record<StudentsCountRange, string>;

export function isStudentsCountRange(value: string): value is StudentsCountRange {
  return (STUDENTS_COUNT_RANGES as readonly string[]).includes(value);
}
