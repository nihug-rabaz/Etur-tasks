import type { AppModuleDefinition } from "@/shared/modules/types";

export const malshabimModule: AppModuleDefinition = {
  id: "malshabim",
  label: "מלש״בים",
  description: "ראיונות, תיקי מועמדים ולוח עבודה למלש״בים",
  href: "/malshabim",
  navItems: [
    {
      label: "ראשי",
      href: "/malshabim",
      description: "רשימת מועמדים וסינון",
      roles: ["admin", "user", "viewer"],
    },
    {
      label: "מחכים לראיון",
      href: "/malshabim/waitlist",
      description: "פניות חדשות שממתינות לראיון",
      roles: ["admin", "user", "viewer"],
    },
    {
      label: "ראיונות שלא הושלמו",
      href: "/malshabim/drafts",
      description: "טיוטות ראיון שמורות",
      roles: ["admin", "user", "viewer"],
    },
    {
      label: "לוח עבודה",
      href: "/malshabim/board",
      description: "לוח עבודה לפי סטטוס",
      roles: ["admin", "user", "viewer"],
    },
    {
      label: "סטטיסטיקה",
      href: "/malshabim/statistics",
      description: "מרכז סטטיסטיקות וייצוא PDF",
      roles: ["admin", "user", "viewer"],
    },
  ],
  adminNavItems: [
    { label: "ניהול", href: "/malshabim/admin", description: "אישורי מנהל וחברי המודול" },
  ],
  breadcrumbLabels: {
    malshabim: "מלש״בים",
    interview: "ראיון",
    waitlist: "מחכים לראיון",
    drafts: "ראיונות שלא הושלמו",
    board: "לוח עבודה",
    statistics: "סטטיסטיקה",
    candidates: "מועמדים",
    admin: "ניהול",
    users: "משתמשים",
    approvals: "ממתינים לאישור",
  },
};
