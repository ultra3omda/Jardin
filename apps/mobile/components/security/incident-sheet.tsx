import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormField, FormSheet, Picker, haptic } from '@klasso/ui-mobile';
import { SheetFooter } from '@/components/ui/sheet-footer';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import {
  SECURITY_INCIDENTS_KEY,
  createSecurityIncident,
  incidentTypes,
  severities,
  type SecurityIncidentType,
  type SecuritySeverity,
} from '@/lib/api/security';
import { MomentFields, instantOf, momentErrors, nowIn } from './moment-fields';

/** The longest texts the API takes. */
const MAX_PLACE_LENGTH = 160;
const MAX_DESCRIPTION_LENGTH = 5000;

/** Reports an incident. Shown while the form is open: it starts on that moment. */
export function IncidentSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const timeZone = useSchoolTimeZone();
  const [type, setType] = useState<SecurityIncidentType>('INTRUSION');
  const [severity, setSeverity] = useState<SecuritySeverity>('MEDIUM');
  const [location, setLocation] = useState('');
  const [when, setWhen] = useState(() => nowIn(timeZone));
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const creation = useMutation({
    mutationFn: () =>
      createSecurityIncident({
        type,
        severity,
        location: location.trim() || undefined,
        occurredAt: instantOf(when, timeZone),
        description: description.trim(),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SECURITY_INCIDENTS_KEY });
      haptic('success');
      onClose();
    },
  });

  function submit() {
    const found = {
      ...momentErrors(when),
      ...(description.trim() ? {} : { description: t('fields.needed.description') }),
    };
    setErrors(found);
    if (Object.keys(found).length === 0) creation.mutate();
  }

  return (
    <FormSheet
      visible
      title={t('security.newIncident')}
      onClose={onClose}
      isBusy={creation.isPending}
      footer={
        <SheetFooter
          submitLabel={t('security.report')}
          onSubmit={submit}
          onCancel={onClose}
          saving={creation}
        />
      }
    >
      <Picker
        label={t('fields.type')}
        required
        value={type}
        onChange={(value) => setType(value as SecurityIncidentType)}
        options={incidentTypes()}
      />
      <Picker
        label={t('security.severity')}
        required
        value={severity}
        onChange={(value) => setSeverity(value as SecuritySeverity)}
        options={severities()}
      />
      <FormField
        label={t('fields.place')}
        value={location}
        onChangeText={setLocation}
        maxLength={MAX_PLACE_LENGTH}
        placeholder={t('security.placeExample')}
      />
      <MomentFields value={when} onChange={setWhen} errors={errors} />
      <FormField
        label={t('fields.description')}
        required
        value={description}
        onChangeText={setDescription}
        error={errors.description}
        maxLength={MAX_DESCRIPTION_LENGTH}
        multiline
        placeholder={t('security.whatHappened')}
      />
    </FormSheet>
  );
}
