import { useMutation } from '@tanstack/react-query';
import { View } from 'react-native';

import { Button } from '@klasso/ui-mobile';
import { Notice } from '@/components/ui/notice';
import { openDocument } from '@/lib/api/documents';

interface PdfButtonProps {
  /** Where the API gives the document. */
  path: string;
  /** Without its extension. */
  fileName: string;
  label: string;
  /** Tells it from the other buttons of the page: "Télécharger le reçu : 12/01/2027". */
  spoken: string;
  /** "Le reçu n'est pas téléchargé." */
  problem: string;
}

/** Saves a document of the school in a browser, and shows it on a phone. */
export function PdfButton({ path, fileName, label, spoken, problem }: PdfButtonProps) {
  const opening = useMutation({ mutationFn: () => openDocument(path, fileName) });
  return (
    <View style={{ gap: 8 }}>
      <Button
        label={label}
        accessibilityLabel={spoken}
        variant="secondary"
        loading={opening.isPending}
        onPress={() => opening.mutate()}
      />
      {opening.error ? (
        <Notice tone="error" text={`${problem} ${opening.error.message}`} />
      ) : null}
    </View>
  );
}
