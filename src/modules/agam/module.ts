import type { AppModuleDefinition } from "@/shared/modules/types";

export const agamModule: AppModuleDefinition = {
  id: "agam",
  label: "קצינים",
  description: "מיון לקורס קציני דת — שאלון, הערכות, סמ״ח והחלטה",
  href: "/agam",
  navItems: [
    {
      label: "המצב שלי",
      href: "/agam/me",
      description: "סטטוס ומסלול המיון שלך",
      roles: ["candidate"],
    },
    {
      label: "ראשי",
      href: "/agam",
      description: "סקירת קצינים",
      roles: ["admin", "ramad", "viewer"],
    },
    {
      label: "שנתונים",
      href: "/agam/cycles",
      description: "שנתונים ומחזורי מועמדים",
      roles: ["admin", "ramad", "viewer"],
    },
    {
      label: "מועמדים",
      href: "/agam/candidates",
      description: "תיקי מועמדים ושלבי מיון",
      roles: ["admin", "ramad", "viewer"],
    },
    {
      label: "פורטל מעריכים",
      href: "/agam/evaluate",
      description: "מועמדי המחזור הפעיל — ראיונות והערכות",
      roles: ["admin", "ramad", "user"],
    },
    {
      label: "ארכיון",
      href: "/agam/candidates/archive",
      description: "מועמדים בארכיון",
      roles: ["admin", "ramad"],
    },
  ],
  adminNavItems: [
    {
      label: "ניהול",
      href: "/agam/admin",
      description: "שאלון, קריטריונים והגדרות",
    },
    {
      label: "משתמשים",
      href: "/agam/admin/users",
      description: "ניהול משתמשים ואפליקציות",
      // The platform-wide users screen requires a platform admin; module admins were bounced out.
      platformAdminOnly: true,
    },
  ],
  breadcrumbLabels: {
    agam: "קצינים",
    me: "המצב שלי",
    cycles: "שנתונים",
    ranking: "דירוג",
    candidates: "מועמדים",
    archive: "ארכיון",
    interview: "ראיון אישי",
    evaluation: "הערכה",
    admin: "ניהול",
    users: "משתמשים",
    portal: "פורטל מועמד",
    bahad1: "הכנות לבה״ד 1",
    evaluate: "פורטל מעריכים",
  },
};
