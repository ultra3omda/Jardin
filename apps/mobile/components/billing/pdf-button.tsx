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

/** What a button keeps on each side of its words: taken back, so they line up with the text above. */
const BUTTON_INSET = 16;
/** What it leaves empty under its words, for a finger: what follows does not add its own to it. */
const BUTTON_ROOM = 12;

/**
 * Saves a document of the school in a browser, and shows it on a phone. A bare text in the colour
 * that acts: a list of invoices is not a column of buttons.
 */
export function PdfButton({ path, fileName, label, spoken, problem }: PdfButtonProps) {
  const opening = useMutation({ mutationFn: () => openDocument(path, fileName) });
  return (
    <View style={{ gap: 8 }}>
      <View
        style={{ alignSelf: 'flex-start', marginStart: -BUTTON_INSET, marginBottom: -BUTTON_ROOM }}
      >
        <Button
          label={label}
          accessibilityLabel={spoken}
          variant="ghost"
          loading={opening.isPending}
          onPress={() => opening.mutate()}
        />
      </View>
      {opening.error ? <Notice tone="error" text={`${problem} ${opening.error.message}`} /> : null}
    </View>
  );
}
