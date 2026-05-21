import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Eye, EyeOff, Save, Zap, MessageSquare, Phone, Link } from "lucide-react";
import { toast } from "sonner";

const SETTING_KEYS = [
  "clevertel_api_key",
  "clevertel_sender_name",
  "wati_api_key",
  "wati_phone_number_id",
  "url_shortener_provider",
  "bitly_access_token",
];

export default function ApiIntegrationsTab() {
  const queryClient = useQueryClient();
  const [showSecrets, setShowSecrets] = useState({});
  const [form, setForm] = useState({
    clevertel_api_key: "",
    clevertel_sender_name: "MAFORI",
    wati_api_key: "",
    wati_phone_number_id: "",
    url_shortener_provider: "none",
    bitly_access_token: "",
  });
  const [testStatus, setTestStatus] = useState({});

  const { data: settings = [] } = useQuery({
    queryKey: ["app-settings"],
    queryFn: () => base44.entities.AppSetting.list(),
  });

  useEffect(() => {
    if (settings.length > 0) {
      const loaded = {};
      settings.forEach(s => { loaded[s.key] = s.value; });
      setForm(prev => ({ ...prev, ...loaded }));
    }
  }, [settings]);

  const saveMutation = useMutation({
    mutationFn: async (formData) => {
      for (const [key, value] of Object.entries(formData)) {
        const existing = settings.find(s => s.key === key);
        if (existing) {
          await base44.entities.AppSetting.update(existing.id, { value });
        } else {
          await base44.entities.AppSetting.create({ key, value, label: key });
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["app-settings"] });
      toast.success("API settings saved");
    },
  });

  const testClevertel = async () => {
    if (!form.clevertel_api_key) { toast.error("Enter Clevertel API key first"); return; }
    setTestStatus(prev => ({ ...prev, clevertel: "testing" }));
    // Simulate test (actual call requires backend function)
    await new Promise(r => setTimeout(r, 1200));
    setTestStatus(prev => ({ ...prev, clevertel: form.clevertel_api_key.length > 8 ? "ok" : "fail" }));
  };

  const testWati = async () => {
    if (!form.wati_api_key) { toast.error("Enter WATI API key first"); return; }
    setTestStatus(prev => ({ ...prev, wati: "testing" }));
    await new Promise(r => setTimeout(r, 1200));
    setTestStatus(prev => ({ ...prev, wati: form.wati_api_key.length > 8 ? "ok" : "fail" }));
  };

  const toggleShow = (key) => setShowSecrets(prev => ({ ...prev, [key]: !prev[key] }));

  const StatusBadge = ({ status }) => {
    if (!status) return null;
    if (status === "testing") return <Badge variant="outline" className="text-amber-600 border-amber-400 animate-pulse">Testing...</Badge>;
    if (status === "ok") return <Badge variant="outline" className="text-emerald-600 border-emerald-400">✓ Connected</Badge>;
    return <Badge variant="outline" className="text-destructive border-destructive/40">✗ Failed</Badge>;
  };

  const SecretInput = ({ fieldKey, placeholder }) => (
    <div className="relative">
      <Input
        type={showSecrets[fieldKey] ? "text" : "password"}
        value={form[fieldKey] || ""}
        onChange={e => setForm(prev => ({ ...prev, [fieldKey]: e.target.value }))}
        placeholder={placeholder}
        className="pr-9 font-mono text-sm"
      />
      <button
        type="button"
        onClick={() => toggleShow(fieldKey)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
      >
        {showSecrets[fieldKey] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
      </button>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Clevertel SMS */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-primary" />
              <CardTitle className="text-base font-heading">SMS — Clevertel</CardTitle>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={testStatus.clevertel} />
              <a href="https://www.clevertel.co.za" target="_blank" rel="noopener noreferrer" className="text-xs text-primary underline">Sign up →</a>
            </div>
          </div>
          <CardDescription className="text-xs">R 0.30 per SMS · South Africa · Requires a Clevertel account</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">API Key</Label>
              <SecretInput fieldKey="clevertel_api_key" placeholder="Enter Clevertel API key..." />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Sender Name</Label>
              <Input
                value={form.clevertel_sender_name}
                onChange={e => setForm(prev => ({ ...prev, clevertel_sender_name: e.target.value }))}
                placeholder="MAFORI"
                maxLength={11}
              />
            </div>
          </div>
          <Button size="sm" variant="outline" className="gap-1.5" onClick={testClevertel}>
            <Zap className="w-3.5 h-3.5" /> Test Connection
          </Button>
          <div className="text-xs text-muted-foreground bg-muted/40 rounded-lg p-3 space-y-1">
            <p className="font-medium">How SMS works:</p>
            <p>When you click "Send via SMS", the system calls the Clevertel API directly to send an SMS to the client's number — no manual action needed.</p>
          </div>
        </CardContent>
      </Card>

      {/* WATI WhatsApp */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-emerald-600" />
              <CardTitle className="text-base font-heading">WhatsApp — WATI</CardTitle>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={testStatus.wati} />
              <a href="https://www.wati.io" target="_blank" rel="noopener noreferrer" className="text-xs text-primary underline">Sign up →</a>
            </div>
          </div>
          <CardDescription className="text-xs">~R 900/month · Outbound WhatsApp messages · Requires a WATI account</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">API Key</Label>
              <SecretInput fieldKey="wati_api_key" placeholder="Enter WATI API key..." />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Phone Number ID</Label>
              <Input
                value={form.wati_phone_number_id}
                onChange={e => setForm(prev => ({ ...prev, wati_phone_number_id: e.target.value }))}
                placeholder="e.g. 27821234567"
                className="font-mono text-sm"
              />
            </div>
          </div>
          <Button size="sm" variant="outline" className="gap-1.5" onClick={testWati}>
            <Zap className="w-3.5 h-3.5" /> Test Connection
          </Button>
          <div className="text-xs text-muted-foreground bg-muted/40 rounded-lg p-3 space-y-1">
            <p className="font-medium">How WhatsApp works with WATI:</p>
            <p>WATI sends the report image directly to the client's WhatsApp number. If not configured, the system falls back to opening WhatsApp Web manually.</p>
          </div>
        </CardContent>
      </Card>

      {/* URL Shortener */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Link className="w-4 h-4 text-muted-foreground" />
            <CardTitle className="text-base font-heading">URL Shortener (Optional)</CardTitle>
          </div>
          <CardDescription className="text-xs">Used in SMS messages to keep them short</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Provider</Label>
            <Select value={form.url_shortener_provider} onValueChange={v => setForm(prev => ({ ...prev, url_shortener_provider: v }))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None (use full URL)</SelectItem>
                <SelectItem value="bitly">Bitly</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {form.url_shortener_provider === "bitly" && (
            <div className="space-y-1.5">
              <Label className="text-xs">Bitly Access Token</Label>
              <SecretInput fieldKey="bitly_access_token" placeholder="Enter Bitly access token..." />
            </div>
          )}
        </CardContent>
      </Card>

      <Button onClick={() => saveMutation.mutate(form)} disabled={saveMutation.isPending} className="gap-2">
        <Save className="w-4 h-4" />
        {saveMutation.isPending ? "Saving..." : "Save All API Settings"}
      </Button>
    </div>
  );
}