import {
  Calculator,
  Coins,
  CalendarDays,
  ClipboardList,
  FileCheck,
  FileText,
  Home,
  Images,
  Mail,
  MoreHorizontal,
  Package,
  PackageCheck,
  Receipt,
  Settings,
  Tags,
  Target,
  Users,
} from "lucide-react";

/** Die fünf Punkte der Leiste unten am Handy (wie bei Apple-Apps höchstens fünf). */
export const tabs = [
  { href: "/", label: "Heute", icon: Home },
  { href: "/auftraege", label: "Aufträge", icon: ClipboardList },
  { href: "/mails", label: "Mails", icon: Mail },
  { href: "/kunden", label: "Kunden", icon: Users },
  { href: "/mehr", label: "Mehr", icon: MoreHorizontal },
] as const;

/** Alles Weitere – am Handy unter „Mehr“, am Mac in der Seitenleiste. farbe = Kästchen in der Liste. */
export const mehrLinks = [
  { href: "/pakete", label: "Pakete", icon: PackageCheck, farbe: "bg-[#A2845E]" },
  { href: "/kalender", label: "Kalender", icon: CalendarDays, farbe: "bg-[#FF3B30]" },
  { href: "/preise/rechner", label: "Preisrechner", icon: Calculator, farbe: "bg-[#FF9500]" },
  { href: "/preise", label: "Preisliste", icon: Tags, farbe: "bg-[#FF9500]" },
  { href: "/angebote", label: "Angebote", icon: FileText, farbe: "bg-[#007AFF]" },
  { href: "/freigaben", label: "Freigaben", icon: FileCheck, farbe: "bg-[#34C759]" },
  { href: "/galerie", label: "Galerie", icon: Images, farbe: "bg-[#AF52DE]" },
  { href: "/lager", label: "Lager", icon: Package, farbe: "bg-[#8E8E93]" },
  { href: "/belege", label: "Belege", icon: Receipt, farbe: "bg-[#34C759]" },
  { href: "/ziele", label: "Ziele & Umsatz", icon: Target, farbe: "bg-[#5856D6]" },
  { href: "/kosten", label: "Kosten", icon: Coins, farbe: "bg-[#FF9500]" },
] as const;

export const einstellungenLink = { href: "/einstellungen", label: "Einstellungen", icon: Settings, farbe: "bg-[#8E8E93]" } as const;
