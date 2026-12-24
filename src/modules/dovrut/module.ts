import type { AppModuleDefinition } from "@/shared/modules/types";

export const dovrutModule: AppModuleDefinition = {
  id: "dovrut",
  label: "דוברות",
  description: "קמפיינים, פרויקטים, אייטמים וציר אישורים",
  href: "/dovrut",
  navItems: [
    { label: "ראשי", href: "/dovrut", description: "סקירת דוברות", roles: ["admin", "user", "viewer"] },
    {
      label: "קמפיינים",
      href: "/dovrut/campaigns",
      description: "קמפיינים תקשורתיים",
      roles: ["admin", "user", "viewer"],
    },
    {
      label: "פרויקטים",
      href: "/dovrut/projects",
      description: "פרויקטים תחת קמפיינים",
      roles: ["admin", "user", "viewer"],
    },
    {
      label: "אייטמים",
      href: "/dovrut/items",
      description: "כתבות וסושיאל",
      roles: ["admin", "user", "viewer"],
    },
    {
      label: "תחקורי גורמים",
      href: "/dovrut/inquiry-subjects",
      description: "כרטיסי רקע לתדרוך ותחקור",
      roles: ["admin", "user", "viewer"],
    },
    {
      label: "משימות כלליות",
      href: "/dovrut/tasks",
      description: "משימות שנוצרו בדוברות",
      roles: ["admin", "user", "viewer"],
    },
    {
      label: "מסרים",
      href: "/dovrut/audiences",
      description: "מסרים לפי קהל יעד ותחום",
      roles: ["admin", "user", "viewer"],
    },
    {
      label: "חיפוש חדשות",
      href: "/dovrut/news",
      description: "כתבות חדשות לפי מילות מפתח",
      roles: ["admin", "user", "viewer"],
    },
    {
      label: "אישורי אייטמים",
      href: "/dovrut/approvals",
      description: "תור אישורים לפי שלב",
      roles: ["admin", "user", "approver"],
    },
  ],
  bottomNavItems: [
    {
      label: "ארכיון",
      href: "/dovrut/projects/archive",
      description: "אייטמים, פרויקטים וקמפיינים שהסתיימו",
      roles: ["admin", "user", "viewer"],
    },
    {
      label: "סל מחזור",
      href: "/dovrut/recycle-bin",
      description: "שחזור ומחיקה לצמיתות",
      roles: ["admin", "user"],
    },
  ],
  adminNavItems: [
    {
      label: "ניהול מאשרים",
      href: "/dovrut/admin/approvers",
      description: "טלפונים לשליחה בוואטסאפ",
    },
    {
      label: "משתמשים",
      href: "/dovrut/admin/users",
      description: "ניהול משתמשים, אפליקציות והרשאות",
      // The platform-wide users screen requires a platform admin; module admins were bounced out.
      platformAdminOnly: true,
    },
  ],
  breadcrumbLabels: {
    dovrut: "דוברות",
    campaigns: "קמפיינים",
    projects: "פרויקטים",
    concepts: "אייטמים",
    items: "אייטמים",
    "inquiry-subjects": "תחקורי גורמים",
    tasks: "משימות כלליות",
    audiences: "מסרים",
    news: "חדשות",
    approvals: "אישורי אייטמים",
    approval: "אישור",
    "branch-head": "רמ״ח",
    "deputy-commander": "רמ״ט",
    "chief-rabbi": "רבצ״ר",
    archive: "ארכיון",
    "recycle-bin": "סל מחזור",
    admin: "ניהול",
    users: "משתמשים",
    approvers: "מאשרים",
  },
};
