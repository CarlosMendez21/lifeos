import {
  Apple,
  BookOpen,
  Brain,
  Check,
  Droplet,
  Dumbbell,
  Footprints,
  Heart,
  Leaf,
  Moon,
  PenLine,
  Sun,
  Target,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  check: Check,
  droplet: Droplet,
  'book-open': BookOpen,
  dumbbell: Dumbbell,
  moon: Moon,
  apple: Apple,
  brain: Brain,
  run: Footprints,
  pen: PenLine,
  heart: Heart,
  sun: Sun,
  target: Target,
  wallet: Wallet,
  leaf: Leaf,
};

export function HabitIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? Check;
  return <Icon className={className} />;
}

export function habitIconComponent(name: string): LucideIcon {
  return ICONS[name] ?? Check;
}
