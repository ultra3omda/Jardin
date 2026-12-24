'use client';

import { useId } from 'react';

export interface ExplainedChoicesProps<T extends string> {
  /** The question these are the answers to. */
  question: string;
  choices: readonly { value: T; label: string; explanation: string }[];
  /** Empty until one is chosen. */
  value: T | '';
  onChange: (value: T) => void;
}

/** A question with a few answers, and what each of them changes. */
export function ExplainedChoices<T extends string>({
  question,
  choices,
  value,
  onChange,
}: ExplainedChoicesProps<T>) {
  const id = useId();
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{question}</legend>
      <div className="space-y-2">
        {choices.map((choice) => (
          <label
            key={choice.value}
            className="flex cursor-pointer items-start gap-3 rounded-md border border-border p-3 text-sm has-[:checked]:border-primary"
          >
            <input
              type="radio"
              name={id}
              value={choice.value}
              checked={value === choice.value}
              onChange={() => onChange(choice.value)}
              aria-labelledby={`${id}-${choice.value}`}
              aria-describedby={`${id}-${choice.value}-explained`}
              className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
            />
            <span>
              <span id={`${id}-${choice.value}`} className="block font-medium">
                {choice.label}
              </span>
              <span id={`${id}-${choice.value}-explained`} className="block text-muted-foreground">
                {choice.explanation}
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
