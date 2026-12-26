import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormField, FormSheet, haptic } from '@klasso/ui-mobile';
import { SheetFooter } from '@/components/ui/sheet-footer';
import { readClockTime } from '@/lib/api/school-day';
import { BUS_ROUTES_KEY, createBusRoute } from '@/lib/api/transport';
import { useSendOnce } from '@/lib/api/use-send-once';
import i18n from '@/lib/i18n';

/** The longest texts the API takes. */
const MAX_NAME_LENGTH = 120;
const MAX_DRIVER_LENGTH = 160;
const MAX_PHONE_LENGTH = 40;

type LineTexts = Record<'name' | 'departure' | 'return' | 'driver' | 'driverPhone', string>;

const NOTHING_TYPED: LineTexts = {
  name: '',
  departure: '',
  return: '',
  driver: '',
  driverPhone: '',
};

function findErrors(texts: LineTexts): Partial<LineTexts> {
  const isReturnWrong = texts.return.trim() && !readClockTime(texts.return);
  return {
    name: texts.name.trim() ? undefined : i18n.t('fields.needed.name'),
    departure: readClockTime(texts.departure) ? undefined : i18n.t('fields.writeTime'),
    return: isReturnWrong ? i18n.t('fields.writeTime') : undefined,
  };
}

/** Writes a new bus line. */
export function LineSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [texts, setTexts] = useState(NOTHING_TYPED);
  const [errors, setErrors] = useState<Partial<LineTexts>>({});
  const change = (field: keyof LineTexts) => (text: string) =>
    setTexts((before) => ({ ...before, [field]: text }));

  const saving = useMutation({
    mutationFn: createBusRoute,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: BUS_ROUTES_KEY });
      haptic('success');
      onClose();
    },
  });
  const send = useSendOnce(saving.mutateAsync);

  function submit() {
    const found = findErrors(texts);
    setErrors(found);
    const departureTime = readClockTime(texts.departure);
    if (Object.values(found).some(Boolean) || !departureTime) return;
    send({
      name: texts.name.trim(),
      departureTime,
      returnTime: readClockTime(texts.return) ?? undefined,
      driverName: texts.driver.trim(),
      driverPhone: texts.driverPhone.trim(),
    });
  }

  return (
    <FormSheet
      visible
      title={t('transport.new')}
      onClose={onClose}
      isBusy={saving.isPending}
      footer={
        <SheetFooter
          submitLabel={t('common.create')}
          onSubmit={submit}
          onCancel={onClose}
          saving={saving}
        />
      }
    >
      <FormField
        label={t('transport.name')}
        required
        value={texts.name}
        onChangeText={change('name')}
        error={errors.name}
        maxLength={MAX_NAME_LENGTH}
        placeholder={t('transport.nameExample')}
      />
      <FormField
        label={t('transport.departure')}
        required
        value={texts.departure}
        onChangeText={change('departure')}
        error={errors.departure}
        placeholder="07:15"
        keyboardType="numbers-and-punctuation"
      />
      <FormField
        label={t('transport.return')}
        value={texts.return}
        onChangeText={change('return')}
        error={errors.return}
        placeholder="16:30"
        keyboardType="numbers-and-punctuation"
      />
      <FormField
        label={t('transport.driver')}
        value={texts.driver}
        onChangeText={change('driver')}
        maxLength={MAX_DRIVER_LENGTH}
      />
      <FormField
        label={t('transport.driverPhone')}
        value={texts.driverPhone}
        onChangeText={change('driverPhone')}
        maxLength={MAX_PHONE_LENGTH}
        keyboardType="phone-pad"
      />
    </FormSheet>
  );
}
