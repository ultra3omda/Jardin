import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { Fab, FormField, FormSheet, colors, radius } from '@klasso/ui-mobile';
import { DeleteDialog } from '@/components/ui/delete-dialog';
import { SearchableList } from '@/components/ui/searchable-list';
import { SheetFooter } from '@/components/ui/sheet-footer';
import {
  VISITOR_LOGS_KEY,
  createVisitorLog,
  deleteVisitorLog,
  useVisitorLogs,
  type VisitorLog,
} from '@/lib/api/security';
import { useShownMoment } from './moment-fields';

export function VisitorsTab() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const list = useVisitorLogs();
  const shown = useShownMoment();
  const [open, setOpen] = useState(false);
  const [toDelete, setToDelete] = useState<VisitorLog | null>(null);

  const [visitorName, setVisitorName] = useState('');
  const [reason, setReason] = useState('');
  const [badgeNumber, setBadgeNumber] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const createM = useMutation({
    mutationFn: () =>
      createVisitorLog({
        visitorName: visitorName.trim(),
        reason: reason.trim() || undefined,
        badgeNumber: badgeNumber.trim() || undefined,
        checkInAt: new Date().toISOString(),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: VISITOR_LOGS_KEY });
      setOpen(false);
      setVisitorName('');
      setReason('');
      setBadgeNumber('');
      setErrors({});
    },
  });

  function submit() {
    const e: Record<string, string> = {};
    if (!visitorName.trim()) e.visitorName = 'Nom requis';
    setErrors(e);
    if (Object.keys(e).length) return;
    createM.mutate();
  }

  return (
    <View style={{ flex: 1 }}>
      <SearchableList
        list={list}
        counted={(count) => t('security.visitCount', { count })}
        searchLabel="Rechercher un visiteur"
        empty={{ icon: 'person-outline', title: 'Aucun visiteur', description: 'Enregistrez une entrée avec +.' }}
        loadError="Impossible de charger les visiteurs."
        renderItem={(visit) => <VisitCard visit={visit} onRemove={() => setToDelete(visit)} />}
      />

      <Fab label="Nouveau visiteur" extended onPress={() => setOpen(true)} />

      <FormSheet
        visible={open}
        title="Entrée visiteur"
        onClose={() => setOpen(false)}
        footer={
          <SheetFooter
            submitLabel="Enregistrer"
            onSubmit={submit}
            onCancel={() => setOpen(false)}
            saving={createM}
          />
        }
      >
        <FormField label="Nom du visiteur" required value={visitorName} onChangeText={setVisitorName} error={errors.visitorName} placeholder="Mme Dupont" />
        <FormField label="Motif" value={reason} onChangeText={setReason} placeholder="RDV direction…" />
        <FormField label="N° de badge" value={badgeNumber} onChangeText={setBadgeNumber} placeholder="Optionnel" />
        <Text style={{ fontSize: 12, color: colors.ink[500] }}>L&apos;heure d&apos;entrée est enregistrée automatiquement.</Text>
      </FormSheet>

      {toDelete ? (
        <DeleteDialog
          title={`Supprimer la visite de ${toDelete.visitorName} ?`}
          consequence={`La visite du ${shown(toDelete.checkInAt)} disparaîtra du registre des visiteurs.`}
          remove={() => deleteVisitorLog(toDelete.id)}
          refresh={[VISITOR_LOGS_KEY]}
          onClose={() => setToDelete(null)}
        />
      ) : null}
    </View>
  );
}

function VisitCard({ visit, onRemove }: { visit: VisitorLog; onRemove: () => void }) {
  const shown = useShownMoment();
  return (
    <View style={{ backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 14, marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>{visit.visitorName}</Text>
        <Pressable onPress={onRemove} accessibilityRole="button" accessibilityLabel={`Supprimer la visite de ${visit.visitorName}`} hitSlop={6}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: colors.danger }}>Suppr.</Text>
        </Pressable>
      </View>
      <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 4 }}>
        Entrée {shown(visit.checkInAt)}
        {visit.badgeNumber ? ` · badge ${visit.badgeNumber}` : ''}
        {visit.checkOutAt ? ` · sortie ${shown(visit.checkOutAt)}` : ''}
      </Text>
      {visit.reason ? <Text style={{ fontSize: 13, color: colors.ink[700], marginTop: 4 }}>{visit.reason}</Text> : null}
    </View>
  );
}
