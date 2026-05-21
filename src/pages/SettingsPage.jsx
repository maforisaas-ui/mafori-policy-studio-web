import React, { useState, useEffect } from "react";
import { Building2, Shield, Users, Plug, KeyRound, Mail } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import UserManagementTab from "@/components/settings/UserManagementTab";
import ApiIntegrationsTab from "@/components/settings/ApiIntegrationsTab";
import AdminLogsTab from "@/components/settings/AdminLogsTab";
import EmailIntegrationTab from "@/components/settings/EmailIntegrationTab";

export default function SettingsPage() {
  const [currentUser, setCurrentUser] = useState(null);
  useEffect(() => { base44.auth.me().then(setCurrentUser).catch(() => {}); }, []);

  const [company, setCompany] = useState({
    name: "Mafori Insurance Brokers",
    phone: "+27 86 1 (MAFORI) 62 3674",
    email: "insurance@mafori.co.za",
    address: "Agri-Hub Office Park, 477 Witherite Street, Die Wilgers, Pretoria, 0184",
    fsp: "51562",
    reg: "2020/856570/07",
    director: "P.M. Mphahlele",
  });

  const [requireAuth, setRequireAuth] = useState(true);

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl lg:text-3xl font-heading font-bold">Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">Manage your company and app settings</p>
      </div>

      <Tabs defaultValue="company">
        <TabsList className="grid w-full grid-cols-6 h-auto p-1">
          <TabsTrigger value="company" className="flex flex-col sm:flex-row items-center gap-1 sm:gap-1.5 py-2 text-xs sm:text-sm">
            <Building2 className="w-4 h-4" />
            <span>Company</span>
          </TabsTrigger>
          <TabsTrigger value="auth" className="flex flex-col sm:flex-row items-center gap-1 sm:gap-1.5 py-2 text-xs sm:text-sm">
            <Shield className="w-4 h-4" />
            <span className="hidden sm:inline">Authorisation</span>
            <span className="sm:hidden">Auth</span>
          </TabsTrigger>
          <TabsTrigger value="users" className="flex flex-col sm:flex-row items-center gap-1 sm:gap-1.5 py-2 text-xs sm:text-sm">
            <Users className="w-4 h-4" />
            <span>Users</span>
          </TabsTrigger>
          <TabsTrigger value="integrations" className="flex flex-col sm:flex-row items-center gap-1 sm:gap-1.5 py-2 text-xs sm:text-sm">
            <Plug className="w-4 h-4" />
            <span className="hidden sm:inline">Integrations</span>
            <span className="sm:hidden">APIs</span>
          </TabsTrigger>
          <TabsTrigger value="email" className="flex flex-col sm:flex-row items-center gap-1 sm:gap-1.5 py-2 text-xs sm:text-sm">
            <Mail className="w-4 h-4" />
            <span className="hidden sm:inline">Email</span>
            <span className="sm:hidden">Email</span>
          </TabsTrigger>
          <TabsTrigger value="logs" className="flex flex-col sm:flex-row items-center gap-1 sm:gap-1.5 py-2 text-xs sm:text-sm">
            <Shield className="w-4 h-4" />
            <span className="hidden sm:inline">Audit Logs</span>
            <span className="sm:hidden">Logs</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="company">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg font-heading">Company Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { label: "Company Name", key: "name" },
                { label: "Phone", key: "phone" },
                { label: "Email", key: "email" },
                { label: "Address", key: "address" },
                { label: "FSP License Number", key: "fsp" },
                { label: "Registration Number", key: "reg" },
                { label: "Director", key: "director" },
              ].map(field => (
                <div key={field.key} className="space-y-1.5">
                  <Label>{field.label}</Label>
                  <Input value={company[field.key]} onChange={e => setCompany({...company, [field.key]: e.target.value})} />
                </div>
              ))}
              <Button>Save Changes</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="auth">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg font-heading">Authorisation Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                <div>
                  <p className="font-medium text-sm">Require LOA Before Print/Send</p>
                  <p className="text-xs text-muted-foreground mt-0.5">When enabled, clients must have a valid Letter of Authorisation before reports can be printed or sent.</p>
                </div>
                <Switch checked={requireAuth} onCheckedChange={setRequireAuth} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>OTP Expiry (minutes)</Label>
                  <Input type="number" defaultValue={5} />
                </div>
                <div className="space-y-1.5">
                  <Label>Max OTP Attempts</Label>
                  <Input type="number" defaultValue={3} />
                </div>
              </div>
              <Button>Save Settings</Button>
            </CardContent>
          </Card>

          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-lg font-heading flex items-center gap-2"><KeyRound className="w-5 h-5" /> PIN Lock</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">Reset your app PIN. You will be prompted to set a new PIN immediately.</p>
              <Button variant="outline" onClick={() => {
                if (currentUser?.id) localStorage.removeItem(`mafori_pin_${currentUser.id}`);
                window.location.reload();
              }}>
                Reset My PIN
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="users">
          <UserManagementTab />
        </TabsContent>

        <TabsContent value="integrations">
          <ApiIntegrationsTab />
        </TabsContent>

        <TabsContent value="email">
          <EmailIntegrationTab />
        </TabsContent>

        <TabsContent value="logs">
          <AdminLogsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}