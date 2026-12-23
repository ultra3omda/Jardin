'use client';

import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ClassSelect } from '@/components/attendance/class-select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { ModalActions } from '@/components/ui/modal';
import type { ClassGroup } from '@/lib/api/classroom';
import { activitySchema, CATEGORIES, type ActivityValues } from '@/lib/validation/activities.schemas';

const CATEGORY_LABELS: Record<(typeof CATEGORIES)[number], string> = {
  ART: 'Arts & Culture',
  MUSIC: 'Musique',
  SPORT: 'Sport',
  OUTING: 'Sortie',
  OTHER: 'Autre',
};

const SELECT_CLASS =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

export interface ActivityFormProps {
  defaultValues?: Partial<ActivityValues>;
  submitLabel: string;
  pending: boolean;
  /** Says above the buttons that the last attempt failed, and why. */
  notSaved?: ReactNode;
  /** Teachers/staff selectable as the activity's responsible (animateur). */
  responsibleOptions?: { id: string; name: string }[];
  /** Classes selectable to auto-derive participants from attendance. */
  classGroups?: ClassGroup[];
  onSubmit: (values: ActivityValues) => void;
  onCancel: () => void;
}

export function ActivityForm({
  defaultValues,
  submitLabel,
  pending,
  notSaved,
  responsibleOptions = [],
  classGroups = [],
  onSubmit,
  onCancel,
}: ActivityFormProps) {
  const form = useForm<ActivityValues>({
    resolver: zodResolver(activitySchema),
    defaultValues: {
      name: '',
      category: 'OTHER',
      description: '',
      scheduledAt: '',
      durationMin: '',
      location: '',
      responsibleUserId: '',
      classId: '',
      ...defaultValues,
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>Nom</FormLabel>
              <FormControl>
                <Input placeholder="Chorale" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="category"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Catégorie</FormLabel>
              <FormControl>
                <select className={SELECT_CLASS} {...field}>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                <Input placeholder="Chant choral hebdomadaire." {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="scheduledAt"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Date et heure</FormLabel>
              <FormControl>
                <Input type="datetime-local" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="durationMin"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Durée (minutes)</FormLabel>
              <FormControl>
                <Input type="number" min={1} max={1440} placeholder="60" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="location"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Lieu</FormLabel>
              <FormControl>
                <Input placeholder="Salle de musique" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="responsibleUserId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Responsable / animateur</FormLabel>
              <FormControl>
                <select className={SELECT_CLASS} {...field}>
                  <option value="">— Aucun —</option>
                  {responsibleOptions.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="classId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Classe (participants = présents du jour)</FormLabel>
              <FormControl>
                <ClassSelect
                  {...field}
                  className={SELECT_CLASS}
                  groups={classGroups}
                  noClass="— Aucune (inscription manuelle) —"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {notSaved}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
            Annuler
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? 'En cours…' : submitLabel}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}
