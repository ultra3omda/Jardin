import { apiGet, apiPost, apiPatch, apiDelete } from '@/lib/api/http';
import { pagePath, type PageRequest } from '@/lib/api/list-page';

export type MealRegime = 'STANDARD' | 'VEGETARIAN' | 'HALAL' | 'NO_PORK' | 'OTHER';

export const REGIME_LABELS: Record<MealRegime, string> = {
  STANDARD: 'Standard',
  VEGETARIAN: 'Végétarien',
  HALAL: 'Halal',
  NO_PORK: 'Sans porc',
  OTHER: 'Autre',
};

// ─── Canteen menus (school-level) ─────────────────────────────────────────────
export interface MenuDish {
  id: string;
  name: string;
  allergens: string[];
}
export interface CanteenMenu {
  id: string;
  date: string;
  starter: string | null;
  main: string | null;
  dessert: string | null;
  vegetarian: string | null;
  /** Dishes of the catalogue served that day. */
  dishes: MenuDish[];
  /** What these dishes are said to contain, each allergen once. */
  allergens: string[];
  createdAt: string;
  updatedAt: string;
}
export interface ListCanteenMenusResponse {
  items: CanteenMenu[];
  total: number;
}
export interface CreateCanteenMenuInput {
  date: string;
  starter?: string;
  main?: string;
  dessert?: string;
  vegetarian?: string;
  dishIds?: string[];
}
export type UpdateCanteenMenuInput = Omit<Partial<CreateCanteenMenuInput>, 'date'>;

const MENUS = '/api/canteen-menus';
/** Starts the key of everything read from the menus. */
export const MENUS_KEY = ['canteen-menus'] as const;
export const listCanteenMenus = (token: string, request: PageRequest) =>
  apiGet<ListCanteenMenusResponse>(pagePath(MENUS, request), token);
/** The menu of one day, when there is one. */
export async function getMenuOf(token: string, day: string): Promise<CanteenMenu | null> {
  const query = new URLSearchParams({ from: day, to: day });
  const { items } = await apiGet<ListCanteenMenusResponse>(`${MENUS}?${query}`, token);
  return items[0] ?? null;
}
export const createCanteenMenu = (token: string, input: CreateCanteenMenuInput) =>
  apiPost<CanteenMenu>(MENUS, token, input);
export const updateCanteenMenu = (token: string, id: string, input: UpdateCanteenMenuInput) =>
  apiPatch<CanteenMenu>(`${MENUS}/${id}`, token, input);
export const deleteCanteenMenu = (token: string, id: string) => apiDelete(`${MENUS}/${id}`, token);

// ─── Meal plans (1 per student) ───────────────────────────────────────────────
export interface MealPlan {
  id: string;
  studentId: string;
  studentName: string;
  regime: MealRegime;
  allergies: string | null;
  active: boolean;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface ListMealPlansResponse {
  items: MealPlan[];
  total: number;
}
export interface CreateMealPlanInput {
  studentId: string;
  regime?: MealRegime;
  allergies?: string;
  active?: boolean;
  notes?: string;
}
export type UpdateMealPlanInput = Omit<Partial<CreateMealPlanInput>, 'studentId'>;

const PLANS = '/api/meal-plans';
export const listMealPlans = (token: string, request: PageRequest) =>
  apiGet<ListMealPlansResponse>(pagePath(PLANS, request), token);
export const createMealPlan = (token: string, input: CreateMealPlanInput) =>
  apiPost<MealPlan>(PLANS, token, input);
export const updateMealPlan = (token: string, id: string, input: UpdateMealPlanInput) =>
  apiPatch<MealPlan>(`${PLANS}/${id}`, token, input);
export const deleteMealPlan = (token: string, id: string) => apiDelete(`${PLANS}/${id}`, token);
