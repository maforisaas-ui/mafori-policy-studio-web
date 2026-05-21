import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { channel, phoneTo, emailTo, clientName, clientIdNumber, activePolicies, totalPolicies, fileUrl, emailSubject, emailBody, smsBody, fromEmail, attachmentUrl, attachmentName } = await req.json();

    // Fetch settings server-side
    const settings = await base44.asServiceRole.entities.AppSetting.list();
    const getSetting = (key) => settings.find(s => s.key === key)?.value || "";

    if (channel === "email") {
      if (!emailTo || !emailSubject || !emailBody) {
        return Response.json({ error: "Missing email fields" }, { status: 400 });
      }

      const resendApiKey = Deno.env.get("RESEND_API_KEY");
      if (!resendApiKey) {
        return Response.json({ error: "RESEND_API_KEY secret not set." }, { status: 400 });
      }

      // Determine sender name from configured accounts
      const emailAccountsSetting = settings.find(s => s.key === "email_accounts");
      const accounts = emailAccountsSetting ? JSON.parse(emailAccountsSetting.value || "[]") : [];
      const account = accounts.find(a => a.is_default) || accounts[0];
      const fromName = account?.label || "Mafori Insurance Brokers";
      const senderEmail = fromEmail || "noreply@maforiinsurance.co.za";

      // Send via Resend API
      const resendRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: `${fromName} <${senderEmail}>`,
          to: [emailTo],
          subject: emailSubject,
          text: emailBody,
          html: emailBody.replace(/\n/g, '<br/>'),
          ...(attachmentUrl ? {
            attachments: [{
              filename: attachmentName || "document.pdf",
              path: attachmentUrl,
            }]
          } : {}),
        }),
      });

      if (!resendRes.ok) {
        const err = await resendRes.text();
        return Response.json({ error: "Email send failed: " + err }, { status: 502 });
      }

      // Log to CommunicationLog
      try {
        await base44.asServiceRole.entities.CommunicationLog.create({
          channel: "Email",
          client_name: clientName || "Unknown",
          body: emailBody,
          subject: emailSubject,
          status: "sent",
          sent_by: account?.email || "noreply@maforigroup.co.za",
        });
      } catch (e) {
        console.error("Failed to log email:", e.message);
      }

      return Response.json({ success: true, message: `Email sent to ${emailTo}` });
    }

    if (channel === "whatsapp") {
      const watiKey = getSetting("wati_api_key");
      const watiPhoneId = getSetting("wati_phone_number_id");

      if (!watiKey || !watiPhoneId) {
        return Response.json({ error: "WATI not configured" }, { status: 400 });
      }

      const waNumber = phoneTo.replace(/\+/, "");
      const msgBody = `*MAFORI INSURANCE BROKERS*\n_Consolidated Client Portfolio_\n\n*Client:* ${clientName}\n*ID:* ${clientIdNumber}\n\n*Active Policies:* ${activePolicies} of ${totalPolicies}\n\nFor queries: +27861623674 | www.maforigroup.co.za`;

      const res = await fetch(`https://live-mt-server.wati.io/api/v1/sendSessionMediaMessage?whatsappNumber=${waNumber}`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${watiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ mediaUrl: fileUrl, caption: msgBody }),
      });

      if (!res.ok) {
        const err = await res.text();
        return Response.json({ error: "WATI API error: " + err }, { status: 502 });
      }

      return Response.json({ success: true });
    }

    if (channel === "sms") {
      const accountSid = Deno.env.get("TWILIO_ACCOUNT_SID");
      const authToken = Deno.env.get("TWILIO_AUTH_TOKEN");
      const fromNumber = Deno.env.get("TWILIO_FROM_NUMBER") || getSetting("twilio_from_number");

      if (!fromNumber) {
        return Response.json({ error: "Twilio sender number not configured." }, { status: 400 });
      }

      const message = smsBody || `Mafori Insurance: Hi ${clientName}, your consolidated policy summary is ready. Active: ${activePolicies}/${totalPolicies} policies. Contact us: +27861623674 or www.maforigroup.co.za`;

      const body = new URLSearchParams({ To: phoneTo, From: fromNumber, Body: message });
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
        method: "POST",
        headers: {
          "Authorization": "Basic " + btoa(`${accountSid}:${authToken}`),
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: body.toString(),
      });

      if (!res.ok) {
        const err = await res.text();
        return Response.json({ error: "Twilio API error: " + err }, { status: 502 });
      }

      return Response.json({ success: true });
    }

    return Response.json({ error: "Unknown channel" }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});