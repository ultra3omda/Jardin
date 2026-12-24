import { useMutation } from '@tanstack/react-query';
import { View } from 'react-native';

import { Button } from '@klasso/ui-mobile';
import { Notice } from '@/components/ui/notice';
import { canSaveDocuments, saveDocument } from '@/lib/api/billing';

interface PdfButtonProps {
  /** Where the API gives the document. */
  path: string;
  fileName: string;
  label: string;
  /** Tells it from the other buttons of the page: "Télécharger le reçu : 12/01/2027". */
  spoken: string;
  /** "Le reçu n'est pas téléchargé." */
  notDownloaded: string;
}

/** Saves a document of the school. The phone app has nowhere to put one: it shows nothing. */
export function PdfButton({ path, fileName, label, spoken, notDownloaded }: PdfButtonProps) {
  const saving = useMutation({ mutationFn: () => saveDocument(path, fileName) });
  if (!canSaveDocuments()) return null;
  return (
    <View style={{ gap: 8 }}>
      <Button
        label={label}
        accessibilityLabel={spoken}
        variant="secondary"
        loading={saving.isPending}
        onPress={() => saving.mutate()}
      />
      {saving.error ? (
        <Notice tone="error" text={`${notDownloaded} ${saving.error.message}`} />
      ) : null}
    </View>
  );
}
