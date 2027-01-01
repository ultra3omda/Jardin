import type { LegalFile } from './dated';

const FROM = '2025-01-01';

const TAX_CODE = 'https://jibaya.tn/wp-content/uploads/2026/03/Code_IRPP_IS_2026_fr.pdf';
const CNSS_RATES =
  'https://www.cnss.tn/fr/web/employeur/emp_asset_services/-/asset_publisher/sYQ8/content/emp_secteur-non_agr6_assiette?secteur=1';
const FINANCE_LAW_2025 = 'https://jibaya.tn/wp-content/uploads/2024/12/Loi2024_48.pdf';
const RULING_566 = 'http://www.profiscal.com/doctrine/BasePdf/2010/DGELF/PP-2010-DGELF-0566.pdf';
const MINIMUM_WAGE_GUIDE = 'https://guide.tia.gov.tn/fr/production_factors';

/** The state of the law on 1 January 2025: what the later files do not replace still holds. */
export const LAW_OF_2025: LegalFile = {
  // Income tax code, art. 44-I, as written by art. 36 of the finance law for 2025. To confirm: the
  // thresholds above 20 000 dinars were not found again by the second search.
  incomeTaxScale: {
    id: 'income-tax-scale',
    value: [
      { above: 0, rate: 0 },
      { above: 5_000_000, rate: 1500 },
      { above: 10_000_000, rate: 2500 },
      { above: 20_000_000, rate: 3000 },
      { above: 30_000_000, rate: 3300 },
      { above: 40_000_000, rate: 3600 },
      { above: 50_000_000, rate: 3800 },
      { above: 70_000_000, rate: 4000 },
    ],
    from: FROM,
    criterion: 'PAYMENT_DAY',
    basis: "Code de l'IRPP et de l'IS, art. 44-I ; loi n° 2024-48 (loi de finances 2025), art. 36",
    source: 'https://jibaya.tn/wp-content/uploads/2025/01/Note-Commune-03-1.pdf',
    status: 'TO_CONFIRM',
  },
  // Income tax code, art. 26; the cap comes from art. 14-2 of the finance law for 2017.
  professionalExpenses: {
    id: 'professional-expenses',
    value: { rate: 1000, yearlyMaximum: 2_000_000 },
    from: FROM,
    criterion: 'PAYMENT_DAY',
    basis: "Code de l'IRPP et de l'IS, art. 26 ; loi n° 2016-78 (loi de finances 2017), art. 14-2",
    source: TAX_CODE,
    status: 'CONFIRMED',
  },
  // Income tax code, art. 5 (who is the head of a family) and art. 40-I.
  headOfFamilyDeduction: {
    id: 'head-of-family-deduction',
    value: 300_000,
    from: FROM,
    criterion: 'PAYMENT_DAY',
    basis: "Code de l'IRPP et de l'IS, art. 5 et 40-I",
    source: TAX_CODE,
    status: 'CONFIRMED',
  },
  // Income tax code, art. 40-II and 40-III: the first four children.
  childDeduction: {
    id: 'child-deduction',
    value: { amount: 100_000, maximumChildren: 4 },
    from: FROM,
    criterion: 'PAYMENT_DAY',
    basis: "Code de l'IRPP et de l'IS, art. 40-II et 40-III",
    source: TAX_CODE,
    status: 'CONFIRMED',
  },
  // Income tax code, art. 40-II and 53: in place of the ordinary deduction, without a grant.
  studentChildDeduction: {
    id: 'student-child-deduction',
    value: 1_000_000,
    from: FROM,
    criterion: 'PAYMENT_DAY',
    basis: "Code de l'IRPP et de l'IS, art. 40-II et 53 ; loi n° 2012-27, art. 34",
    source: TAX_CODE,
    status: 'TO_CONFIRM',
  },
  // Income tax code, art. 40-II and 53: whatever the age and the rank of the child.
  disabledChildDeduction: {
    id: 'disabled-child-deduction',
    value: 2_000_000,
    from: FROM,
    criterion: 'PAYMENT_DAY',
    basis: "Code de l'IRPP et de l'IS, art. 40-II et 53 ; loi n° 2012-27, art. 34",
    source: TAX_CODE,
    status: 'TO_CONFIRM',
  },
  // Income tax code, art. 53-I. Open when the contract provides for a thirteenth month.
  paysPerYear: {
    id: 'pays-per-year',
    value: 12,
    from: FROM,
    criterion: 'PAYMENT_DAY',
    basis: "Code de l'IRPP et de l'IS, art. 53-I",
    source: TAX_CODE,
    status: 'TO_CONFIRM',
  },
  // Income tax code, art. 53-II bis: occasional work outside the main activity.
  occasionalWorkWithholding: {
    id: 'occasional-work-withholding',
    value: 1500,
    from: FROM,
    criterion: 'PAYMENT_DAY',
    basis: "Code de l'IRPP et de l'IS, art. 53 § II bis ; note commune n° 12/2015",
    source: 'https://jibaya.tn/wp-content/uploads/2024/02/Note-commune-n-12-1.pdf',
    status: 'CONFIRMED',
  },
  // Finance law for 2018, art. 53. The text behind the half point of 2023 to 2025 is not settled.
  solidarity: {
    id: 'solidarity-contribution',
    value: { rate: 50, exemptUpTo: 5_000_000 },
    from: FROM,
    criterion: 'PAYMENT_DAY',
    basis: 'Loi n° 2017-66 (loi de finances 2018), art. 53 ; note commune n° 1/2023',
    source: 'https://www.jurisitetunisie.com/download_nc.php?f=NC2023_01F.pdf',
    status: 'CONFIRMED',
  },
  // Law n° 60-30, art. 40 to 42: the same rates since July 2009, without a ceiling.
  cnssEmployee: {
    id: 'cnss-employee',
    value: 918,
    from: FROM,
    criterion: 'PERIOD',
    basis: 'Loi n° 60-30, art. 40 à 42 ; décret n° 2007-1406',
    source: CNSS_RATES,
    status: 'CONFIRMED',
  },
  // Law n° 60-30, art. 40 to 42.
  cnssEmployer: {
    id: 'cnss-employer',
    value: 1657,
    from: FROM,
    criterion: 'PERIOD',
    basis: 'Loi n° 60-30, art. 40 à 42 ; décret n° 2007-1406',
    source: CNSS_RATES,
    status: 'CONFIRMED',
  },
  // Finance law for 2025, art. 17: the fund for the loss of a job, from January 2025.
  jobLossFundEmployee: {
    id: 'job-loss-fund-employee',
    value: 50,
    from: FROM,
    criterion: 'PERIOD',
    basis: 'Loi n° 2024-48 (loi de finances 2025), art. 17',
    source: FINANCE_LAW_2025,
    status: 'CONFIRMED',
  },
  // Finance law for 2025, art. 17.
  jobLossFundEmployer: {
    id: 'job-loss-fund-employer',
    value: 50,
    from: FROM,
    criterion: 'PERIOD',
    basis: 'Loi n° 2024-48 (loi de finances 2025), art. 17',
    source: FINANCE_LAW_2025,
    status: 'CONFIRMED',
  },
  // Law n° 88-145, art. 29 and 30; ruling n° 566 of 2010 for a private school.
  trainingTax: {
    id: 'training-tax',
    value: 200,
    from: FROM,
    criterion: 'PAYMENT_DAY',
    basis: 'Loi n° 88-145, art. 29 et 30 ; prise de position DGELF n° 566 du 29 avril 2010',
    source: RULING_566,
    status: 'TO_CONFIRM',
  },
  // Law n° 77-54; the survey names no article. Ruling n° 566 of 2010 for a private school.
  housingFund: {
    id: 'housing-fund',
    value: 100,
    from: FROM,
    criterion: 'PAYMENT_DAY',
    basis: 'Loi n° 77-54 du 3 août 1977 ; prise de position DGELF n° 566 du 29 avril 2010',
    source: RULING_566,
    status: 'TO_CONFIRM',
  },
  // Labour code, art. 79: 208 hours a month, or 173.33.
  monthlyHours: {
    id: 'monthly-hours',
    value: { 48: 20800, 40: 17333 },
    from: FROM,
    criterion: 'PERIOD',
    basis: 'Code du travail, art. 79',
    source:
      'https://www.justice.gov.tn/fileadmin/medias/references_juridiques/codes_juridiques/travailFr.pdf',
    status: 'CONFIRMED',
  },
  // Decree n° 82-503, as amended by decree n° 2015-1764. No raise was found for 2026 to 2028.
  minimumWageTransport: {
    id: 'minimum-wage-transport',
    value: 36_112,
    from: FROM,
    criterion: 'PERIOD',
    basis: 'Décret n° 82-503 du 16 mars 1982, modifié par le décret n° 2015-1764',
    source: MINIMUM_WAGE_GUIDE,
    status: 'TO_CONFIRM',
  },
  // No text was found for the attendance bonus.
  minimumWageAttendance: {
    id: 'minimum-wage-attendance',
    value: 2_080,
    from: FROM,
    criterion: 'PERIOD',
    basis: 'Aucun texte trouvé pour la prime de présence',
    source: MINIMUM_WAGE_GUIDE,
    status: 'TO_CONFIRM',
  },
};
