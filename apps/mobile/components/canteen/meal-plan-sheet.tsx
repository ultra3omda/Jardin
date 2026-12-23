import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button, FormField, FormSheet, colors } from '@klasso/ui-mobile';
import { DeleteDialog } from '@/components/ui/delete-dialog';
import { MEALS_KEY } from '@/lib/api/canteen';
import {
  MEAL_PLANS_KEY,
  MEAL_REGIMES,
  MEAL_REGIME_LABELS,
  createMealPlan,
  deleteMealPlan,
  updateMealPlan,
  type MealPlan,
  type MealRegime,
} from '@/lib/api/meal-plans';

interface MealPlanSheetProps {
  student: { id: string; firstName: string; lastName: string };
  /** The diet they have; `null` to write their first one. */
  plan: MealPlan | null;
  onClose: () => void;
}

/** Writes the diet and the allergies the kitchen follows for one pupil. */
export function MealPlanSheet({ student, plan, onClose }: MealPlanSheetProps) {
  const queryClient = useQueryClient();
  const [regime, setRegime] = useState<MealRegime>(plan?.regime ?? 'STANDARD');
  const [allergies, setAllergies] = useState(plan?.allergies ?? '');
  const [notes, setNotes] = useState(plan?.notes ?? '');
  const [isRemoving, setRemoving] = useState(false);

  const saving = useMutation({
    mutationFn: () => {
      const input = { regime, allergies: allergies.trim(), notes: notes.trim() };
      return plan
        ? updateMealPlan(plan.id, input)
        : createMealPlan({ studentId: student.id, ...input });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MEAL_PLANS_KEY });
      void queryClient.invalidateQueries({ queryKey: MEALS_KEY });
      onClose();
    },
  });

  return (
    <FormSheet
      visible
      title={`Régime — ${student.firstName}`}
      onClose={onClose}
      footer={
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Button label="Annuler" variant="secondary" onPress={onClose} />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              label="Enregistrer"
              onPress={() => saving.mutate()}
              loading={saving.isPending}
            />
          </View>
        </View>
      }
    >
      <RegimeChoice value={regime} onChange={setRegime} />
      <FormField
        label="Allergies"
        value={allergies}
        onChangeText={setAllergies}
        placeholder="Arachides, lactose…"
      />
      <FormField
        label="Notes"
        value={notes}
        onChangeText={setNotes}
        placeholder="Précisions éventuelles"
      />
      {saving.error ? (
        <Text style={{ fontSize: 13, color: colors.status.danger500, marginBottom: 8 }}>
          Erreur : {saving.error.message}
        </Text>
      ) : null}
      {plan ? (
        <Button label="Supprimer ce régime" variant="ghost" onPress={() => setRemoving(true)} />
      ) : null}
      {plan && isRemoving ? (
        <DeleteDialog
          title={`Supprimer le régime de ${student.firstName} ${student.lastName} ?`}
          consequence="La cantine ne verra plus ce régime ni les allergies notées ici. Celles du dossier médical restent affichées."
          remove={() => deleteMealPlan(plan.id)}
          refresh={[MEAL_PLANS_KEY, MEALS_KEY]}
          onClose={(isRemoved) => (isRemoved ? onClose() : setRemoving(false))}
        />
      ) : null}
    </FormSheet>
  );
}

function RegimeChoice({
  value,
  onChange,
}: {
  value: MealRegime;
  onChange: (regime: MealRegime) => void;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Régime">
      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.ink[900], marginBottom: 8 }}>
        Régime
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        {MEAL_REGIMES.map((regime) => {
          const isChosen = regime === value;
          return (
            <Pressable
              key={regime}
              onPress={() => onChange(regime)}
              accessibilityRole="radio"
              accessibilityState={{ checked: isChosen }}
              style={{
                borderWidth: 1,
                borderColor: isChosen ? colors.ambre[500] : colors.paper[100],
                backgroundColor: isChosen ? colors.ambre[500] : colors.white,
                borderRadius: 999,
                paddingHorizontal: 14,
                paddingVertical: 7,
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '600',
                  color: isChosen ? colors.white : colors.ink[900],
                }}
              >
                {MEAL_REGIME_LABELS[regime]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
