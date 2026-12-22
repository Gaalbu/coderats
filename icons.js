// The icons as text, ready to go inside any piece of a screen. A new one comes
// from lucide.dev and needs its name in this list.
import {
  ArrowUpRight,
  Bell,
  BellRing,
  CalendarClock,
  CalendarDays,
  Camera,
  ChartNoAxesColumn,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  CodeXml,
  Crown,
  Download,
  Flame,
  House,
  ImagePlus,
  Info,
  KeyRound,
  Lock,
  MessageCircle,
  PartyPopper,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Shuffle,
  Smartphone,
  Snowflake,
  Star,
  Trophy,
  Unplug,
  UserRound,
  Users,
  X,
} from "lucide";
const shapes = {
  "arrow-up-right": ArrowUpRight,
  bell: Bell,
  "bell-ring": BellRing,
  "calendar-clock": CalendarClock,
  "calendar-days": CalendarDays,
  camera: Camera,
  "chart-no-axes-column": ChartNoAxesColumn,
  check: Check,
  "chevron-left": ChevronLeft,
  "chevron-right": ChevronRight,
  clock: Clock,
  "code-xml": CodeXml,
  crown: Crown,
  download: Download,
  flame: Flame,
  house: House,
  "image-plus": ImagePlus,
  info: Info,
  "key-round": KeyRound,
  lock: Lock,
  "message-circle": MessageCircle,
  "party-popper": PartyPopper,
  plus: Plus,
  "refresh-cw": RefreshCw,
  settings: Settings,
  "shield-check": ShieldCheck,
  shuffle: Shuffle,
  smartphone: Smartphone,
  snowflake: Snowflake,
  star: Star,
  trophy: Trophy,
  unplug: Unplug,
  "user-round": UserRound,
  users: Users,
  x: X,
};
const part = ([tag, attributes]) =>
  `<${tag}${Object.entries(attributes)
    .map(([name, value]) => ` ${name}="${value}"`)
    .join("")}></${tag}>`;
const drawn = new Map();
export function icon(name) {
  if (!drawn.has(name))
    drawn.set(
      name,
      `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" data-lucide="${name}" aria-hidden="true" class="lucide lucide-${name}">${shapes[name].map(part).join("")}</svg>`,
    );
  return drawn.get(name);
}
