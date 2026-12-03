import type { Metadata } from "next";
import type { Session } from "next-auth";
import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth-options";
import { AgamEvaluatorLoginPage, type EvaluatorLoginState } from "@/modules/agam/pages/evaluator-login-page";
import { ModuleAccessRequestService } from "@/shared/services/module-access-request.service";
import { ModuleRoleService } from "@/shared/services/module-role.service";
import { NotificationService } from "@/services/notification.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "כניסת מעריכים · קצינים",
};

const STAFF_ROLES = new Set(["admin", "ramad", "user", "viewer"]);

/** Records that this user asked for the evaluator role, so admins see it in user management. */
async function requestEvaluatorAccess(userId: string, email: string | null, name: string | null) {
  try {
    const { status, created } = await new ModuleAccessRequestService().request(userId, "agam", "user");
    if (created) {
      await new NotificationService()
        .notifyModuleAccessRequest({ userId, name: name ?? email ?? "משתמש", email, moduleLabel: "קצינים · מעריך" })
        .catch(() => 0);
    }
    return status;
  } catch (error) {
    console.error("[agam] evaluator access request failed:", error);
    return "pending" as const;
  }
}

export default async function Page() {
  const session = (await getServerSession(authOptions as never)) as Session | null;
  const userId = session?.user?.id;
  const email = session?.user?.email ?? null;

  let state: EvaluatorLoginState = { kind: "signed_out" };
  if (userId) {
    if (!session?.user?.isApproved) {
      await requestEvaluatorAccess(userId, email, session?.user?.name ?? null);
      state = { kind: "pending", email };
    } else {
      const roles = await new ModuleRoleService().getRolesForUser(userId);
      const agamRole = roles.agam;
      if (session.user.role === "admin" || (agamRole && STAFF_ROLES.has(agamRole))) {
        redirect("/agam/evaluate");
      }
      if (agamRole === "candidate") {
        state = { kind: "candidate", email };
      } else {
        const status = await requestEvaluatorAccess(userId, email, session?.user?.name ?? null);
        state = status === "rejected" ? { kind: "rejected", email } : { kind: "pending", email };
      }
    }
  }

  return <AgamEvaluatorLoginPage state={state} />;
}
