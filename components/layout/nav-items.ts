import { Compass, Map, Plus, Shuffle, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  share?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Home", icon: Map, exact: true },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/random", label: "Random", icon: Shuffle },
  { href: "/share", label: "Share", icon: Plus, share: true },
];

export function isNavActive(pathname: string, item: NavItem): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
