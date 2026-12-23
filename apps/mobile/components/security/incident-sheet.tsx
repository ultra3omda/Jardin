import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { localDateTimeToIso } from '@ecole-saas/shared';
import { Button, FormField, FormSheet, Picker, colors } from '@klasso/ui-mobile';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import {
  INCIDENT_TYPE_OPTIONS,
  SECURITY_INCIDENTS_KEY,
  SEVERITY_OPTIONS,
  createSecurityIncident,
  type SecurityIncidentType,
  type SecuritySeverity,
} from '@/lib/api/security';
import { MomentFields, momentErrors, nowIn } from './moment-fields';

/** Reports an incident. Shown while the form is open: it starts on that moment. */
export function IncidentSheet({ onClose }: { onClose: () => void }) {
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
        occurredAt: localDateTimeToIso(`${when.day}T${when.time}`, timeZone),
        description: description.trim(),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SECURITY_INCIDENTS_KEY });
      onClose();
    },
  });

  function submit() {
    const found = {
      ...momentErrors(when),
      ...(description.trim() ? {} : { description: 'Description requise' }),
    };
    setErrors(found);
    if (Object.keys(found).length === 0) creation.mutate();
  }

  return (
    <FormSheet
      visible
      title="Nouvel incident"
      onClose={onClose}
      footer={
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Button label="Annuler" variant="secondary" onPress={onClose} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Signaler" onPress={submit} loading={creation.isPending} />
          </View>
        </View>
      }
    >
      <Picker
        label="Type"
        required
        value={type}
        onChange={(value) => setType(value as SecurityIncidentType)}
        options={INCIDENT_TYPE_OPTIONS}
      />
      <Picker
        label="Gravité"
        required
        value={severity}
        onChange={(value) => setSeverity(value as SecuritySeverity)}
        options={SEVERITY_OPTIONS}
      />
      <FormField
        label="Lieu"
        value={location}
        onChangeText={setLocation}
        placeholder="Cour, entrée…"
      />
      <MomentFields value={when} onChange={setWhen} errors={errors} />
      <FormField
        label="Description"
        required
        value={description}
        onChangeText={setDescription}
        error={errors.description}
        placeholder="Ce qui s'est passé…"
      />
      {creation.error ? (
        <Text style={{ fontSize: 13, color: colors.status.danger500 }}>
          Erreur : {creation.error.message}
        </Text>
      ) : null}
    </FormSheet>
  );
}
