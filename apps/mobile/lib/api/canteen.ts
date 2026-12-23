import { useQuery } from '@tanstack/react-query';
import { fetchApi } from './client';
import type { Page } from './list-page';
import { LIVE_DATA_STALE_MS } from './live-data';
import type { MealRegime } from './meal-plans';
import { usePagedList } from './use-paged-list';

/** A dish of the catalogue, on a menu. */
export interface MenuDish {
  id: string;
  name: string;
  allergens: string[];
}

/** What the canteen serves on a day. Miroir de apps/api/src/canteen/canteen-menus.controller.ts. */
export interface CanteenMenu {
  id: string;
  /** `YYYY-MM-DD`. */
  date: string;
  starter: string | null;
  main: string | null;
  dessert: string | null;
  vegetarian: string | null;
  dishes: MenuDish[];
  /** All those of the dishes. */
  allergens: string[];
}

/** An empty text means that nothing is served there. */
export interface CanteenMenuContent {
  starter: string;
  main: string;
  dessert: string;
  vegetarian: string;
  dishIds: string[];
}

export interface CatalogueDish extends MenuDish {
  /** No longer proposed once retired. */
  active: boolean;
}

export const MENUS_KEY = ['canteen', 'menus'] as const;

/** The latest day first. */
export function useCanteenMenus() {
  return usePagedList<CanteenMenu>(MENUS_KEY, '/api/canteen-menus');
}

/** The menus of a few days (`YYYY-MM-DD`), both ends included. */
export function useMenusBetween(from: string, to: string) {
  return useQuery({
    queryKey: [...MENUS_KEY, 'between', from, to],
    queryFn: () => fetchApi<Page<CanteenMenu>>(`/api/canteen-menus?from=${from}&to=${to}`),
    select: ({ items }) => items,
    staleTime: LIVE_DATA_STALE_MS,
  });
}

export function createCanteenMenu(
  input: CanteenMenuContent & { date: string },
): Promise<CanteenMenu> {
  return fetchApi('/api/canteen-menus', { method: 'POST', body: JSON.stringify(input) });
}

export function updateCanteenMenu(id: string, content: CanteenMenuContent): Promise<CanteenMenu> {
  return fetchApi(`/api/canteen-menus/${id}`, { method: 'PATCH', body: JSON.stringify(content) });
}

export function deleteCanteenMenu(id: string): Promise<void> {
  return fetchApi(`/api/canteen-menus/${id}`, { method: 'DELETE' });
}

/** The dishes the canteen can serve, in the order of their names. Staff only. */
export function useDishes() {
  return useQuery({
    queryKey: ['canteen', 'dishes'],
    queryFn: () => fetchApi<CatalogueDish[]>('/api/canteen/dishes'),
    staleTime: LIVE_DATA_STALE_MS,
  });
}

/**
 * Meals booked at the canteen. Miroir de apps/api/src/canteen/canteen-extra.controller.ts.
 * A parent only receives, books and cancels the meals of their own children.
 */
export type MealStatus = 'RESERVED' | 'CANCELLED' | 'SERVED';

export const MEAL_STATUS_LABELS: Record<MealStatus, string> = {
  RESERVED: 'Réservé',
  CANCELLED: 'Annulé',
  SERVED: 'Servi',
};

/** Where an allergy was written: the diet, or one of two fields of the health record. */
export type AllergySource = 'MEAL_PLAN' | 'HEALTH_RECORD' | 'DIETARY_RESTRICTIONS';

export interface DeclaredAllergy {
  source: AllergySource;
  /** As it was typed. */
  text: string;
}

/** A dish of the day to check. No warning is no guarantee: all of this is free text. */
export interface AllergyWarning {
  dish: string;
  contains: string;
  allergy: string;
}

/** A booked meal, with what the kitchen must know of the child who eats it. */
export interface Meal {
  id: string;
  studentId: string;
  /** Midnight, in UTC, of the day of the meal. */
  date: string;
  status: MealStatus;
  studentName: string;
  className: string | null;
  regime: MealRegime;
  dietNotes: string | null;
  allergies: DeclaredAllergy[];
  warnings: AllergyWarning[];
}

/**
 * Starts the key of every list of meals. They carry the diet, the allergies and the
 * dishes to check: refresh them after a change to a menu, a diet or a health record.
 */
export const MEALS_KEY = ['canteen', 'reservations'] as const;

/** Every meal of a day (`YYYY-MM-DD`), cancelled ones included. */
export function useMealsOfDay(day: string) {
  return useQuery({
    queryKey: [...MEALS_KEY, 'day', day],
    queryFn: () => fetchApi<Meal[]>(`/api/canteen/reservations?date=${day}`),
    staleTime: LIVE_DATA_STALE_MS,
  });
}

/** The meals of a child, the latest day first. */
export function useMealsOfChild(studentId: string) {
  return useQuery({
    queryKey: [...MEALS_KEY, 'child', studentId],
    queryFn: () =>
      fetchApi<Meal[]>(`/api/canteen/reservations?studentId=${encodeURIComponent(studentId)}`),
    staleTime: LIVE_DATA_STALE_MS,
  });
}

/** Books a meal, or books again one that was cancelled. */
export function bookMeal(studentId: string, day: string): Promise<unknown> {
  return fetchApi('/api/canteen/reservations', {
    method: 'POST',
    body: JSON.stringify({ studentId, date: day }),
  });
}

export function cancelMeal(id: string): Promise<unknown> {
  return fetchApi(`/api/canteen/reservations/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'CANCELLED' }),
  });
}
