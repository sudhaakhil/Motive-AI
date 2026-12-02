export const PROTECTED_PREFIXES = [
  "/dashboard",
  "/garage",
  "/scan",
  "/assistant",
  "/warning-lights",
  "/repair-finder",
  "/maintenance",
  "/service-history",
  "/history",
  "/repairs",
  "/notifications",
  "/settings",
];

export type NavItem = { href: string; label: string; icon: string };

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "home" },
  { href: "/garage", label: "My Garage", icon: "car" },
  { href: "/scan", label: "Damage Scanner", icon: "scan" },
  { href: "/assistant", label: "AI Assistant", icon: "chat" },
  { href: "/warning-lights", label: "Warning Lights", icon: "alert" },
  { href: "/repair-finder", label: "Repair Finder", icon: "map" },
  { href: "/maintenance", label: "Maintenance", icon: "wrench" },
  { href: "/service-history", label: "Service History", icon: "receipt" },
  { href: "/history", label: "Health History", icon: "timeline" },
  { href: "/repairs", label: "Repair Cases", icon: "check" },
  { href: "/notifications", label: "Notifications", icon: "bell" },
  { href: "/settings", label: "Settings", icon: "settings" },
];

export const MOBILE_PRIMARY = ["/dashboard", "/garage", "/scan", "/assistant"];
