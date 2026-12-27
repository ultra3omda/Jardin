import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { RADIUS_PX, TOUCH_TARGET_PX, changedFields, onlyChanged, whose } from '@ecole-saas/shared';
import {
  Button,
  Choice,
  FormField,
  FormSheet,
  Icon,
  Text,
  haptic,
  semantic,
  useTheme,
} from '@klasso/ui-mobile';
import { DeleteDialog } from '@/components/ui/delete-dialog';
import { SheetFooter } from '@/components/ui/sheet-footer';
import { MEALS_KEY } from '@/lib/api/canteen';
import {
  MEAL_PLANS_KEY,
  MEAL_REGIMES,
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
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [opened] = useState({
    regime: plan?.regime ?? 'STANDARD',
    allergies: plan?.allergies ?? '',
    notes: plan?.notes ?? '',
  });
  const [regime, setRegime] = useState<MealRegime>(opened.regime);
  const [allergies, setAllergies] = useState(opened.allergies);
  const [notes, setNotes] = useState(opened.notes);
  const [isRemoving, setRemoving] = useState(false);

  const saving = useMutation({
    mutationFn: () => {
      const input = { regime, allergies: allergies.trim(), notes: notes.trim() };
      return plan
        ? updateMealPlan(plan.id, onlyChanged(input, changedFields(opened, input)))
        : createMealPlan({ studentId: student.id, ...input });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MEAL_PLANS_KEY });
      void queryClient.invalidateQueries({ queryKey: MEALS_KEY });
      haptic('success');
      onClose();
    },
  });

  return (
    <FormSheet
      visible
      title={t('canteen.dietOf', whose(student.firstName))}
      onClose={onClose}
      isBusy={saving.isPending}
      footer={
        <SheetFooter
          submitLabel={t('common.save')}
          onSubmit={() => saving.mutate()}
          onCancel={onClose}
          saving={saving}
        />
      }
    >
      <RegimeChoice value={regime} onChange={setRegime} />
      <FormField
        label={t('canteen.allergies')}
        value={allergies}
        onChangeText={setAllergies}
        placeholder={t('canteen.allergiesExample')}
      />
      <FormField
        label={t('fields.notes')}
        value={notes}
        onChangeText={setNotes}
        placeholder={t('canteen.notesExample')}
      />
      {plan ? (
        <Button label={t('canteen.removeDiet')} variant="ghost" onPress={() => setRemoving(true)} />
      ) : null}
      {plan && isRemoving ? (
        <DeleteDialog
          title={t('canteen.removeDietQuestion', whose(`${student.firstName} ${student.lastName}`))}
          consequence={t('canteen.dietLost')}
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
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t('canteen.diet')}>
      <Text variant="label" style={{ marginBottom: 8 }}>
        {t('canteen.diet')}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        {MEAL_REGIMES.map((regime) => {
          const isChosen = regime === value;
          return (
            <Choice
              key={regime}
              role="radio"
              isChosen={isChosen}
              onPress={() => {
                if (!isChosen) haptic('selection');
                onChange(regime);
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                minHeight: TOUCH_TARGET_PX.mobile,
                borderWidth: 1,
                borderColor: isChosen ? theme.primary : semantic.control,
                backgroundColor: isChosen ? theme.primaryTint : semantic.card,
                borderRadius: RADIUS_PX.control,
                paddingHorizontal: 12,
              }}
            >
              {/* The chosen one has a tick: its colour is not alone to say so. */}
              {isChosen ? <Icon name="check" size={16} tone="action" /> : null}
              <Text variant="hintStrong" tone={isChosen ? 'action' : 'default'}>
                {t(`canteen.regimes.${regime}`)}
              </Text>
            </Choice>
          );
        })}
      </View>
    </View>
  );
}
