/**
 * Main screens of malshabim, nagadim and dovrut open for a user who has the module
 * (docs/use-cases.md: ML-1, ML-5, NG-1, DV-1, DV-2, DV-5). Read-only.
 */
import { expectScreen, test } from "./helpers";

const SCREENS: Array<{ id: string; module: "malshabim" | "nagadim" | "dovrut"; roles?: string[]; paths: string[] }> = [
  { id: "ML-1", module: "malshabim", paths: ["/malshabim", "/malshabim/waitlist", "/malshabim/board"] },
  { id: "ML-5", module: "malshabim", roles: ["admin", "user", "viewer"], paths: ["/malshabim/statistics"] },
  { id: "NG-1", module: "nagadim", paths: ["/nagadim", "/nagadim/active", "/nagadim/positions"] },
  { id: "DV-1", module: "dovrut", roles: ["admin", "user", "viewer"], paths: ["/dovrut", "/dovrut/campaigns", "/dovrut/projects", "/dovrut/items"] },
  { id: "DV-2", module: "dovrut", roles: ["admin", "approver"], paths: ["/dovrut/approvals"] },
  { id: "DV-5", module: "dovrut", roles: ["admin", "user", "viewer"], paths: ["/dovrut/inquiry-subjects", "/dovrut/audiences", "/dovrut/news"] },
];

for (const screen of SCREENS) {
  test(`${screen.id} ${screen.module} screens render`, async ({ page, access }) => {
    test.skip(!access.has(screen.module, screen.roles), `test user has no ${screen.module} role for this`);
    for (const path of screen.paths) {
      await expectScreen(page, path);
    }
  });
}
