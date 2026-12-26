// One file of Lucide for each drawing, never a name taken from the package itself: the app is
// bundled without tree-shaking, and that one line would send its 1 700 icons to every phone
// (`icons-from-one-table.test.ts`).
import type { LucideIcon } from 'lucide-react-native';
import ArrowDown from 'lucide-react-native/icons/arrow-down';
import ArrowUp from 'lucide-react-native/icons/arrow-up';
import Award from 'lucide-react-native/icons/award';
import Banknote from 'lucide-react-native/icons/banknote';
import Bed from 'lucide-react-native/icons/bed';
import Bell from 'lucide-react-native/icons/bell';
import BookOpen from 'lucide-react-native/icons/book-open';
import Briefcase from 'lucide-react-native/icons/briefcase';
import BuildingComplex from 'lucide-react-native/icons/building-complex';
import Bus from 'lucide-react-native/icons/bus';
import Calendar from 'lucide-react-native/icons/calendar';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import Camera from 'lucide-react-native/icons/camera';
import Check from 'lucide-react-native/icons/check';
import CheckCheck from 'lucide-react-native/icons/check-check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import ChevronUp from 'lucide-react-native/icons/chevron-up';
import CircleExclamationPoint from 'lucide-react-native/icons/circle-exclamation-point';
import ClipboardCheck from 'lucide-react-native/icons/clipboard-check';
import Clock from 'lucide-react-native/icons/clock';
import CloudOff from 'lucide-react-native/icons/cloud-off';
import CloudUpload from 'lucide-react-native/icons/cloud-upload';
import CreditCard from 'lucide-react-native/icons/credit-card';
import Download from 'lucide-react-native/icons/download';
import Droplet from 'lucide-react-native/icons/droplet';
import EighthNotes from 'lucide-react-native/icons/eighth-notes';
import Ellipsis from 'lucide-react-native/icons/ellipsis';
import ExternalLink from 'lucide-react-native/icons/external-link';
import Eye from 'lucide-react-native/icons/eye';
import EyeOff from 'lucide-react-native/icons/eye-off';
import FaceSlightlyFrowning from 'lucide-react-native/icons/face-slightly-frowning';
import FaceSlightlySmiling from 'lucide-react-native/icons/face-slightly-smiling';
import FileText from 'lucide-react-native/icons/file-text';
import Footprints from 'lucide-react-native/icons/footprints';
import Funnel from 'lucide-react-native/icons/funnel';
import HandHelping from 'lucide-react-native/icons/hand-helping';
import Heart from 'lucide-react-native/icons/heart';
import House from 'lucide-react-native/icons/house';
import Image from 'lucide-react-native/icons/image';
import Info from 'lucide-react-native/icons/info';
import LayoutGrid from 'lucide-react-native/icons/layout-grid';
import Leaf from 'lucide-react-native/icons/leaf';
import Lightbulb from 'lucide-react-native/icons/lightbulb';
import Lock from 'lucide-react-native/icons/lock';
import LogOut from 'lucide-react-native/icons/log-out';
import Mail from 'lucide-react-native/icons/mail';
import MapPin from 'lucide-react-native/icons/map-pin';
import Megaphone from 'lucide-react-native/icons/megaphone';
import MessageSquare from 'lucide-react-native/icons/message-square';
import Minus from 'lucide-react-native/icons/minus';
import Moon from 'lucide-react-native/icons/moon';
import NotebookText from 'lucide-react-native/icons/notebook-text';
import Palette from 'lucide-react-native/icons/palette';
import Paperclip from 'lucide-react-native/icons/paperclip';
import Pause from 'lucide-react-native/icons/pause';
import PenLine from 'lucide-react-native/icons/pen-line';
import PencilLine from 'lucide-react-native/icons/pencil-line';
import Phone from 'lucide-react-native/icons/phone';
import Play from 'lucide-react-native/icons/play';
import Plus from 'lucide-react-native/icons/plus';
import RefreshCw from 'lucide-react-native/icons/refresh-cw';
import School from 'lucide-react-native/icons/school';
import Search from 'lucide-react-native/icons/search';
import Send from 'lucide-react-native/icons/send';
import Settings from 'lucide-react-native/icons/settings';
import Shield from 'lucide-react-native/icons/shield';
import Siren from 'lucide-react-native/icons/siren';
import Sparkles from 'lucide-react-native/icons/sparkles';
import Star from 'lucide-react-native/icons/star';
import Stethoscope from 'lucide-react-native/icons/stethoscope';
import Sun from 'lucide-react-native/icons/sun';
import Thermometer from 'lucide-react-native/icons/thermometer';
import Trash from 'lucide-react-native/icons/trash';
import TriangleExclamationPoint from 'lucide-react-native/icons/triangle-exclamation-point';
import User from 'lucide-react-native/icons/user';
import Users from 'lucide-react-native/icons/users';
import Utensils from 'lucide-react-native/icons/utensils';
import Volleyball from 'lucide-react-native/icons/volleyball';
import X from 'lucide-react-native/icons/x';

/**
 * The one table from the names the app speaks to the drawings of Lucide, the family of the
 * website. A name that means what a page of the website draws takes the same drawing; no two
 * names share one. A screen never imports Lucide: it names a meaning, and this table changes.
 */
export const ICON_DRAWINGS = {
  // The shapes of the six status meanings (`STATUS_SHAPE` of @ecole-saas/shared).
  check: Check,
  clock: Clock,
  alert: TriangleExclamationPoint,
  info: Info,
  moon: Moon,
  minus: Minus,
  // Moving about.
  close: X,
  // The pair of « forward »: the day before and the day after stand on each side of a date. The
  // website leads back with an arrow, which has no such pair there.
  back: ChevronLeft,
  forward: ChevronRight,
  'chevron-down': ChevronDown,
  'chevron-up': ChevronUp,
  more: Ellipsis,
  grid: LayoutGrid,
  external: ExternalLink,
  logout: LogOut,
  // Acting.
  add: Plus,
  search: Search,
  filter: Funnel,
  edit: PencilLine,
  delete: Trash,
  download: Download,
  upload: CloudUpload,
  refresh: RefreshCw,
  send: Send,
  attach: Paperclip,
  eye: Eye,
  'eye-off': EyeOff,
  play: Play,
  pause: Pause,
  // The school and its people.
  home: House,
  school: School,
  user: User,
  users: Users,
  book: BookOpen,
  journal: NotebookText,
  building: BuildingComplex,
  document: FileText,
  calendar: Calendar,
  message: MessageSquare,
  megaphone: Megaphone,
  bell: Bell,
  card: CreditCard,
  cash: Banknote,
  bus: Bus,
  meal: Utensils,
  health: Stethoscope,
  shield: Shield,
  heart: Heart,
  smile: FaceSlightlySmiling,
  frown: FaceSlightlyFrowning,
  sun: Sun,
  palette: Palette,
  photo: Image,
  location: MapPin,
  phone: Phone,
  mail: Mail,
  star: Star,
  sparkles: Sparkles,
  settings: Settings,
  award: Award,
  checklist: ClipboardCheck,
  briefcase: Briefcase,
  'calendar-day': CalendarDays,
  'alert-circle': CircleExclamationPoint,
  // The day of a child, the activities and what is observed of them.
  drop: Droplet,
  note: PenLine,
  leaf: Leaf,
  bed: Bed,
  thermometer: Thermometer,
  music: EighthNotes,
  ball: Volleyball,
  walk: Footprints,
  hand: HandHelping,
  bulb: Lightbulb,
  camera: Camera,
  // What a screen with nothing to show is about.
  done: CheckCheck,
  offline: CloudOff,
  lock: Lock,
  alarm: Siren,
  // What comes in and what goes out: the money of a cash desk.
  'arrow-down': ArrowDown,
  'arrow-up': ArrowUp,
} as const satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICON_DRAWINGS;

/**
 * These point the way people read: they are turned over where the page reads from the right. As on
 * the website, what merely has a side (a bubble, a megaphone, a notebook, a page) keeps it.
 */
export const DIRECTIONAL: readonly IconName[] = ['back', 'forward', 'send', 'logout', 'external'];
