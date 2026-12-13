import { CalendarDays, ClipboardList, LayoutDashboard, Mail, Package, Target, Users } from "lucide-react";

export const navLinks = [
  { href: "/", label: "Übersicht", icon: LayoutDashboard },
  { href: "/mails", label: "Mails", icon: Mail },
  { href: "/auftraege", label: "Aufträge", icon: ClipboardList },
  { href: "/kunden", label: "Kunden", icon: Users },
  { href: "/kalender", label: "Kalender", icon: CalendarDays },
  { href: "/lager", label: "Lager", icon: Package },
  { href: "/ziele", label: "Ziele", icon: Target },
] as const;
