import { sendContractFile, type ContractInput } from '@/lib/api/commercial';

/** A contract as it is being filled in. */
export interface ContractDraft {
  file: File | null;
  reference: string;
  signedAt: string;
  startDate: string;
  endDate: string;
  notes: string;
}

export const NO_CONTRACT: ContractDraft = {
  file: null,
  reference: '',
  signedAt: '',
  startDate: '',
  endDate: '',
  notes: '',
};

export function isBlank(draft: ContractDraft): boolean {
  return Object.values(draft).every((value) => !value);
}

/** Each has its sentence, in `sales.contract.problems`. */
export type ContractProblem = 'noFile' | 'notPdf' | 'noDates' | 'endsBeforeStart' | 'halfFilled';

/** What prevents the contract from being kept, or null. */
export function contractProblem(draft: ContractDraft): ContractProblem | null {
  if (!draft.file) return 'noFile';
  if (!/\.pdf$/i.test(draft.file.name)) return 'notPdf';
  if (!draft.signedAt || !draft.startDate) return 'noDates';
  // Both are written year first: their order is the one of the days.
  if (draft.endDate && draft.endDate < draft.startDate) return 'endsBeforeStart';
  return null;
}

/** Sends the file, then describes the contract for the API. */
export async function sendContract(
  token: string,
  file: File,
  draft: ContractDraft,
): Promise<ContractInput> {
  return {
    fileKey: await sendContractFile(token, file),
    fileName: file.name,
    signedAt: draft.signedAt,
    startDate: draft.startDate,
    endDate: draft.endDate || undefined,
    reference: draft.reference.trim() || undefined,
    notes: draft.notes.trim() || undefined,
  };
}
