import { base44 } from "@/api/base44Client";

/**
 * Log a sensitive action to the AuditLog entity.
 * Call this from anywhere: await logAudit("EXPORT_PDF", "Client", "Exported 12 clients to PDF")
 */
export async function logAudit(action, resource = "", details = "", resourceId = "") {
  try {
    const user = await base44.auth.me().catch(() => null);
    await base44.entities.AuditLog.create({
      user_email: user?.email || "unknown",
      user_name: user?.full_name || user?.email || "unknown",
      user_role: user?.role || "user",
      action,
      resource,
      resource_id: resourceId,
      details,
    });
  } catch {
    // Never block the main action due to audit failure
  }
}