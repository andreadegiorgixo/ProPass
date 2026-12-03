import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  ArrowLeft,
  Bell,
  Camera,
  Check,
  ChevronDown,
  CircleAlert,
  Copy,
  Download,
  Ellipsis,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  History,
  Info,
  KeyRound,
  LayoutGrid,
  Lock,
  LogOut,
  LucideAngularModule,
  Maximize2,
  Menu,
  Moon,
  Pencil,
  Pipette,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  Trash2,
  Upload,
  User,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-angular';

const ICONS = {
  alert: CircleAlert,
  'arrow-left': ArrowLeft,
  bell: Bell,
  camera: Camera,
  check: Check,
  'chevron-down': ChevronDown,
  copy: Copy,
  download: Download,
  external: ExternalLink,
  history: History,
  eye: Eye,
  'eye-off': EyeOff,
  info: Info,
  key: KeyRound,
  dashboard: LayoutGrid,
  menu: Menu,
  moon: Moon,
  maximize: Maximize2,
  lock: Lock,
  'log-out': LogOut,
  more: Ellipsis,
  pencil: Pencil,
  pipette: Pipette,
  plus: Plus,
  refresh: RefreshCw,
  restore: RotateCcw,
  rules: SlidersHorizontal,
  search: Search,
  settings: Settings,
  shield: ShieldCheck,
  sparkles: Sparkles,
  sun: Sun,
  sheet: FileSpreadsheet,
  star: Star,
  trash: Trash2,
  upload: Upload,
  user: User,
  x: X,
  'zoom-in': ZoomIn,
  'zoom-out': ZoomOut,
} as const;

export type IconName = keyof typeof ICONS;

/** Un solo punto di accesso alle icone Lucide: tratto 1.75, 20px, colore del testo. */
@Component({
  selector: 'pp-icon',
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      line-height: 0;
    }
  `,
  template: `<lucide-icon [img]="icon()" [size]="size()" [strokeWidth]="1.75" />`,
})
export class Icon {
  readonly name = input.required<IconName>();
  readonly size = input(20);

  protected readonly icon = computed(() => ICONS[this.name()]);
}
