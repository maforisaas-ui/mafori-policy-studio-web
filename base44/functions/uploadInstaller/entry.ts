import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (user?.role !== 'admin') {
      return Response.json({ error: 'Forbidden: Admin only' }, { status: 403 });
    }

    // Expect multipart/form-data with a "file" field
    const formData = await req.formData();
    const file = formData.get('file');

    if (!file || typeof file === 'string') {
      return Response.json({ error: 'No file provided' }, { status: 400 });
    }

    // Forward file to base44 upload integration
    const uploadFormData = new FormData();
    uploadFormData.append('file', file, file.name);

    const APP_ID = Deno.env.get('BASE44_APP_ID');
    const uploadRes = await fetch(`https://api.base44.com/api/apps/${APP_ID}/integrations/Core/UploadFile`, {
      method: 'POST',
      headers: {
        'Authorization': req.headers.get('Authorization') || '',
      },
      body: uploadFormData,
    });

    if (!uploadRes.ok) {
      const err = await uploadRes.text();
      return Response.json({ error: `Upload failed: ${err}` }, { status: 500 });
    }

    const result = await uploadRes.json();
    return Response.json({ file_url: result.file_url });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});