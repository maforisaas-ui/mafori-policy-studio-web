import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function generateToken() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let token = '';
  for (let i = 0; i < 48; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });

  try {
    const body = await req.json();
    const { action } = body;

    // ── ACTION: generate ──────────────────────────────────────────
    if (action === "generate") {
      const base44 = createClientFromRequest(req);
      const user = await base44.auth.me();
      if (!user) return Response.json({ error: "Unauthorized" }, { status: 401, headers: CORS });

      const {
        client_id, client_name, client_id_number,
        document_url, document_type, document_name,
        allow_download = false, allow_print = false, watermark = true,
        expires_hours = 72,
      } = body;

      if (!client_id_number || !document_url) {
        return Response.json({ error: "Missing required fields" }, { status: 400, headers: CORS });
      }

      const token = generateToken();
      const expires_at = new Date(Date.now() + expires_hours * 60 * 60 * 1000).toISOString();

      const link = await base44.asServiceRole.entities.SecureDocumentLink.create({
        token,
        client_id,
        client_name,
        client_id_number,
        document_url,
        document_type: document_type || "Other",
        document_name: document_name || "Document",
        expires_at,
        allow_download,
        allow_print,
        watermark,
        status: "active",
        view_count: 0,
        failed_attempts: 0,
      });

      // Build the secure URL pointing to our app's secure viewer page
      const appOrigin = req.headers.get("origin") || "https://app.maforigroup.co.za";
      const secureUrl = `${appOrigin}/secure-doc?token=${token}`;

      return Response.json({ success: true, token, secureUrl, link }, { headers: CORS });
    }

    // ── ACTION: verify ────────────────────────────────────────────
    if (action === "verify") {
      const base44 = createClientFromRequest(req);
      const { token, id_number } = body;

      if (!token || !id_number) {
        return Response.json({ error: "Token and ID number required" }, { status: 400, headers: CORS });
      }

      // Find the link record
      const links = await base44.asServiceRole.entities.SecureDocumentLink.filter({ token });
      if (!links || links.length === 0) {
        return Response.json({ error: "Invalid or expired link" }, { status: 404, headers: CORS });
      }

      const link = links[0];

      // Check status
      if (link.status !== "active") {
        return Response.json({ error: "This link has been revoked or expired", denied: true }, { status: 403, headers: CORS });
      }

      // Check expiry
      if (link.expires_at && new Date(link.expires_at) < new Date()) {
        await base44.asServiceRole.entities.SecureDocumentLink.update(link.id, { status: "expired" });
        return Response.json({ error: "This secure link has expired", denied: true }, { status: 403, headers: CORS });
      }

      // Check too many failed attempts
      if ((link.failed_attempts || 0) >= 5) {
        return Response.json({ error: "Too many failed attempts. This link has been locked.", denied: true }, { status: 403, headers: CORS });
      }

      // Record first open
      const updates = {};
      if (!link.first_opened_at) {
        updates.first_opened_at = new Date().toISOString();
        // Log link-opened event for consultant
        try {
          await base44.asServiceRole.entities.CommunicationLog.create({
            client_id: link.client_id,
            client_name: link.client_name,
            channel: "Email",
            direction: "inbound",
            body: `🔗 Client opened secure link for "${link.document_name || link.document_type}" — awaiting ID verification`,
            status: "delivered",
          });
        } catch (_) { /* non-critical */ }
      }

      // Verify ID number
      const enteredId = (id_number || "").trim().replace(/\s/g, "");
      const storedId = (link.client_id_number || "").trim().replace(/\s/g, "");

      if (enteredId !== storedId) {
        updates.failed_attempts = (link.failed_attempts || 0) + 1;
        await base44.asServiceRole.entities.SecureDocumentLink.update(link.id, updates);
        return Response.json({
          error: "Invalid verification details. Please check your ID number.",
          denied: true,
          attempts_remaining: Math.max(0, 5 - updates.failed_attempts),
        }, { status: 403, headers: CORS });
      }

      // Success — update view count
      const isFirstView = (link.view_count || 0) === 0;
      updates.view_count = (link.view_count || 0) + 1;
      updates.last_viewed_at = new Date().toISOString();
      await base44.asServiceRole.entities.SecureDocumentLink.update(link.id, updates);

      // Log to CommunicationLog so consultant sees it in client timeline
      try {
        await base44.asServiceRole.entities.CommunicationLog.create({
          client_id: link.client_id,
          client_name: link.client_name,
          channel: "Email",
          direction: "inbound",
          body: `✅ Client ${isFirstView ? "opened" : "re-viewed"} secure document: "${link.document_name || link.document_type}" (view #${updates.view_count})`,
          status: "delivered",
        });
      } catch (_) { /* non-critical */ }

      return Response.json({
        success: true,
        document_url: link.document_url,
        document_name: link.document_name,
        document_type: link.document_type,
        client_name: link.client_name,
        allow_download: link.allow_download,
        allow_print: link.allow_print,
        watermark: link.watermark,
      }, { headers: CORS });
    }

    // ── ACTION: revoke ────────────────────────────────────────────
    if (action === "revoke") {
      const base44 = createClientFromRequest(req);
      const user = await base44.auth.me();
      if (!user) return Response.json({ error: "Unauthorized" }, { status: 401, headers: CORS });

      const { link_id } = body;
      await base44.asServiceRole.entities.SecureDocumentLink.update(link_id, { status: "revoked" });
      return Response.json({ success: true }, { headers: CORS });
    }

    return Response.json({ error: "Unknown action" }, { status: 400, headers: CORS });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500, headers: CORS });
  }
});