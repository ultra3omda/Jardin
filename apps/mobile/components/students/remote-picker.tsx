import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Picker } from '@klasso/ui-mobile';

interface RemotePickerProps extends Omit<ComponentProps<typeof Picker>, 'disabled'> {
  /** The query the options come from. */
  source: { isFetching: boolean; isError: boolean; refetch: () => unknown };
  /** Replaces the placeholder when there is nothing to choose from yet. */
  emptyPlaceholder: string;
  /** Shown when the options could not be loaded, with a button to try again. */
  loadError: string;
}

/**
 * A `Picker` whose options come from the API. While it has none, it says why
 * (loading, nothing yet, failure) so that a failure never reads as an empty school.
 */
export function RemotePicker({
  source,
  emptyPlaceholder,
  loadError,
  placeholder,
  error,
  ...picker
}: RemotePickerProps) {
  const { t } = useTranslation();
  const isMissing = picker.options.length === 0;
  const isLoading = isMissing && source.isFetching;
  const hasFailed = isMissing && !isLoading && source.isError;

  const missingPlaceholder = hasFailed ? t('fields.listUnavailable') : emptyPlaceholder;

  return (
    <>
      <Picker
        {...picker}
        placeholder={isLoading ? t('fields.loading') : isMissing ? missingPlaceholder : placeholder}
        disabled={isMissing}
        error={hasFailed ? loadError : error}
      />
      {hasFailed ? (
        <View style={{ marginTop: -6, marginBottom: 14 }}>
          <Button
            label={t('common.retry')}
            variant="secondary"
            onPress={() => void source.refetch()}
          />
        </View>
      ) : null}
    </>
  );
}
