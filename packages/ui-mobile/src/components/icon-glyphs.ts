import type { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

/** A drawing of the icon font in use today. Nothing outside this folder knows these names. */
export type Glyph = ComponentProps<typeof Ionicons>['name'];

/**
 * The one table from the names the app speaks to the drawings of today (Ionicons, outline).
 * The day Lucide comes in, this table changes and no screen does.
 */
export const ICON_GLYPHS = {
  // The shapes of the six status meanings (`STATUS_SHAPE` of @ecole-saas/shared).
  check: 'checkmark-outline',
  clock: 'time-outline',
  alert: 'warning-outline',
  info: 'information-circle-outline',
  moon: 'moon-outline',
  minus: 'remove-outline',
  // Moving about.
  close: 'close-outline',
  back: 'chevron-back-outline',
  forward: 'chevron-forward-outline',
  'chevron-down': 'chevron-down-outline',
  'chevron-up': 'chevron-up-outline',
  // What comes in and what goes out: the money of a cash desk.
  'arrow-down': 'arrow-down-outline',
  'arrow-up': 'arrow-up-outline',
  more: 'ellipsis-horizontal-outline',
  grid: 'grid-outline',
  external: 'open-outline',
  logout: 'log-out-outline',
  // Acting.
  add: 'add-outline',
  search: 'search-outline',
  filter: 'funnel-outline',
  edit: 'pencil-outline',
  delete: 'trash-outline',
  download: 'download-outline',
  upload: 'cloud-upload-outline',
  refresh: 'refresh-outline',
  send: 'send-outline',
  attach: 'attach-outline',
  eye: 'eye-outline',
  'eye-off': 'eye-off-outline',
  // The school and its people.
  home: 'home-outline',
  school: 'school-outline',
  user: 'person-outline',
  users: 'people-outline',
  book: 'book-outline',
  journal: 'reader-outline',
  building: 'business-outline',
  document: 'document-text-outline',
  calendar: 'calendar-outline',
  message: 'chatbubble-outline',
  megaphone: 'megaphone-outline',
  bell: 'notifications-outline',
  card: 'card-outline',
  cash: 'cash-outline',
  bus: 'bus-outline',
  meal: 'restaurant-outline',
  health: 'medkit-outline',
  shield: 'shield-outline',
  heart: 'heart-outline',
  smile: 'happy-outline',
  frown: 'sad-outline',
  sun: 'sunny-outline',
  palette: 'color-palette-outline',
  photo: 'image-outline',
  location: 'location-outline',
  phone: 'call-outline',
  mail: 'mail-outline',
  star: 'star-outline',
  sparkles: 'sparkles-outline',
  settings: 'settings-outline',
  award: 'ribbon-outline',
  checklist: 'checkbox-outline',
  briefcase: 'briefcase-outline',
  'calendar-day': 'calendar-number-outline',
  'alert-circle': 'alert-circle-outline',
  // The day of a child, the activities and what is observed of them.
  drop: 'water-outline',
  note: 'create-outline',
  leaf: 'leaf-outline',
  bed: 'bed-outline',
  thermometer: 'thermometer-outline',
  music: 'musical-notes-outline',
  ball: 'football-outline',
  walk: 'walk-outline',
  hand: 'hand-left-outline',
  bulb: 'bulb-outline',
  camera: 'camera-outline',
  play: 'play-circle-outline',
} as const satisfies Record<string, Glyph>;

export type IconName = keyof typeof ICON_GLYPHS;

/** These point the way people read: they are turned over where the page reads from the right. */
export const DIRECTIONAL: readonly IconName[] = ['back', 'forward', 'send', 'logout', 'external'];
