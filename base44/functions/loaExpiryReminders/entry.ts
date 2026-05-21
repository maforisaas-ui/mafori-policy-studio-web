import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    const isScheduled = req.headers.get("x-base44-scheduled") === "true";
    if (!isScheduled) {
      const user = await base44.auth.me();
      if (user?.role !== "admin") {
        return Response.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const [clients, loas, policies] = await Promise.all([
      base44.asServiceRole.entities.Client.list(),
      base44.asServiceRole.entities.ClientAuthorisation.list(),
      base44.asServiceRole.entities.Policy.list(),
    ]);

    const now = new Date();
    const in30 = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const in31 = new Date(now.getTime() + 31 * 24 * 60 * 60 * 1000);

    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    const TWILIO_ACCOUNT_SID = Deno.env.get("TWILIO_ACCOUNT_SID");
    const TWILIO_AUTH_TOKEN = Deno.env.get("TWILIO_AUTH_TOKEN");
    const TWILIO_FROM = Deno.env.get("TWILIO_FROM_NUMBER");

    let emailsSent = 0;
    let whatsappsSent = 0;

    // Helper: send email via Resend
    async function sendEmail(to, subject, html) {
      if (!to || !RESEND_API_KEY) return;
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { "Authorization": `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: "Mafori Insurance Brokers <insurance@mafori.co.za>", to, subject, html }),
      });
      emailsSent++;
    }

    // Helper: send WhatsApp via Twilio
    async function sendWhatsApp(to, body) {
      if (!to || !TWILIO_ACCOUNT_SID) return;
      const phone = to.startsWith("+") ? to : `+27${to.replace(/^0/, "")}`;
      const auth = btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`);
      await fetch(`https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`, {
        method: "POST",
        headers: { "Authorization": `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ From: `whatsapp:${TWILIO_FROM}`, To: `whatsapp:${phone}`, Body: body }),
      });
      whatsappsSent++;
    }

    // ── 1. LOA Expiry Reminders ──
    for (const client of clients) {
      const loa = loas.find(l => l.client_id === client.id);
      if (!loa?.loa_signed_at) continue;

      const expiry = new Date(new Date(loa.loa_signed_at).getTime() + 365 * 24 * 60 * 60 * 1000);
      if (expiry < in30 || expiry >= in31) continue;

      const expiryStr = expiry.toLocaleDateString("en-ZA", { day: "2-digit", month: "long", year: "numeric" });

      const emailHtml = `
        <div style="font-family: Georgia, serif; color: #1a1a1a; max-width: 600px; margin: 0 auto; padding: 32px;">
          <div style="font-size: 18px; font-weight: 700; letter-spacing: 0.15em; margin-bottom: 4px;">MAFORI INSURANCE BROKERS</div>
          <div style="color: #888; font-size: 12px; margin-bottom: 24px;">FSP No. 51562</div>
          <p>Dear ${client.name} ${client.surname},</p>
          <p>Your <strong>Letter of Authorisation (LOA)</strong> is due to expire on <strong>${expiryStr}</strong>.</p>
          <p>To ensure we can continue managing your insurance portfolio without interruption, please renew your LOA by signing a new one at your earliest convenience.</p>
          <div style="margin: 24px 0;">
            <a href="https://maforipolicystudio.site/loa-signing" style="background: #d95f02; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600; font-size: 14px;">
              Renew My LOA Now
            </a>
          </div>
          <p style="color: #666; font-size: 12px; margin-top: 32px;">
            Kind regards,<br/><strong>Mafori Insurance Brokers</strong><br/>
            P.M. Mphahlele — Director<br/>+27 86 1 (MAFORI) 62 3674<br/>insurance@mafori.co.za
          </p>
        </div>`;

      await sendEmail(client.email, "Your Letter of Authorisation is expiring soon", emailHtml);

      const whatsappMsg = `Dear ${client.name}, your Letter of Authorisation (LOA) with Mafori Insurance Brokers expires on ${expiryStr}. Please renew at: https://maforipolicystudio.site/loa-signing\n\n— Mafori Insurance Brokers (+27 861 623 674)`;
      await sendWhatsApp(client.whatsapp || client.phone, whatsappMsg);
    }

    // ── 2. Policy Expiry Reminders ──
    for (const policy of policies) {
      if (!policy.end_date || policy.status !== "Active") continue;

      const expiry = new Date(policy.end_date);
      if (expiry < in30 || expiry >= in31) continue;

      const client = clients.find(c => c.id === policy.client_id);
      if (!client) continue;

      const expiryStr = expiry.toLocaleDateString("en-ZA", { day: "2-digit", month: "long", year: "numeric" });

      const emailHtml = `
        <div style="font-family: Georgia, serif; color: #1a1a1a; max-width: 600px; margin: 0 auto; padding: 32px;">
          <div style="font-size: 18px; font-weight: 700; letter-spacing: 0.15em; margin-bottom: 4px;">MAFORI INSURANCE BROKERS</div>
          <div style="color: #888; font-size: 12px; margin-bottom: 24px;">FSP No. 51562</div>
          <p>Dear ${client.name} ${client.surname},</p>
          <p>Your policy <strong>${policy.product_type}</strong> with <strong>${policy.product_provider}</strong>${policy.policy_number ? ` (Policy No. ${policy.policy_number})` : ""} is due to expire on <strong>${expiryStr}</strong>.</p>
          <p>Please contact us to review and renew this policy to ensure your continued coverage.</p>
          <div style="margin: 16px 0; padding: 16px; background: #faf8f5; border-radius: 8px; border: 1px solid #e5e0d8;">
            <div style="font-size: 12px; color: #555;"><strong>Provider:</strong> ${policy.product_provider}</div>
            <div style="font-size: 12px; color: #555;"><strong>Product:</strong> ${policy.product_type}</div>
            ${policy.premium ? `<div style="font-size: 12px; color: #555;"><strong>Premium:</strong> R${policy.premium}/month</div>` : ""}
            <div style="font-size: 12px; color: #d95f02; font-weight: 700; margin-top: 6px;"><strong>Expiry:</strong> ${expiryStr}</div>
          </div>
          <p style="color: #666; font-size: 12px; margin-top: 32px;">
            Kind regards,<br/><strong>Mafori Insurance Brokers</strong><br/>
            P.M. Mphahlele — Director<br/>+27 86 1 (MAFORI) 62 3674<br/>insurance@mafori.co.za
          </p>
        </div>`;

      await sendEmail(client.email, `Policy Expiry Notice — ${policy.product_provider} ${policy.product_type}`, emailHtml);

      const whatsappMsg = `Dear ${client.name}, your *${policy.product_type}* policy with *${policy.product_provider}* expires on ${expiryStr}. Please contact Mafori Insurance Brokers to renew.\n\n📞 +27 861 623 674\n✉️ insurance@mafori.co.za\n\n— Mafori Insurance Brokers`;
      await sendWhatsApp(client.whatsapp || client.phone, whatsappMsg);
    }

    return Response.json({
      loa_reminders: emailsSent,
      emails_sent: emailsSent,
      whatsapps_sent: whatsappsSent,
      message: `Processed reminders: ${emailsSent} emails, ${whatsappsSent} WhatsApps sent`,
    });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});