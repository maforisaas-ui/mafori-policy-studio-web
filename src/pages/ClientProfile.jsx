import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { logAudit } from "@/lib/audit";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { ArrowLeft, Pencil, Plus, Trash2, Shield, FileText, User, MapPin } from "lucide-react";
import ClientInsuranceJourney from "@/components/crm/ClientInsuranceJourney";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { format } from "date-fns";

const PROVIDERS = ["Old Mutual","Liberty Group Limited","Momentum","Discovery Life","Professional Provident Society","ABSA Life","Nedbank Insurance","Bidvest Life","First National Bank","Sanlam Collective Investments","STANLIB","Allan Gray","Assupol"];

export default function ClientProfile() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [showPolicyForm, setShowPolicyForm] = useState(false);
  const [editPolicy, setEditPolicy] = useState(null);
  const [deletePolicyId, setDeletePolicyId] = useState(null);
  const [policyForm, setPolicyForm] = useState({ product_provider: "", product_type: "", status: "Active", details: "", premium: "", benefit: "", policy_number: "", start_date: "" });

  const { data: client, isLoading } = useQuery({
    queryKey: ["client", id],
    queryFn: async () => {
      const list = await base44.entities.Client.list();
      const found = list.find(c => c.id === id);
      if (found) logAudit("VIEW_CLIENT", "Client", `Viewed client profile: ${found.name} ${found.surname}`, id);
      return found;
    },
  });

  const { data: policies = [] } = useQuery({
    queryKey: ["policies", id],
    queryFn: () => base44.entities.Policy.filter({ client_id: id }),
  });

  const { data: reports = [] } = useQuery({
    queryKey: ["reports", id],
    queryFn: () => base44.entities.Report.filter({ client_id: id }, "-created_date"),
  });

  const { data: loaRecords = [] } = useQuery({
    queryKey: ["loa", id],
    queryFn: () => base44.entities.ClientAuthorisation.filter({ client_id: id }),
  });

  const { data: commLogs = [] } = useQuery({
    queryKey: ["commlogs", id],
    queryFn: () => base44.entities.CommunicationLog.filter({ client_id: id }, "-created_date"),
  });

  const createPolicyMutation = useMutation({
    mutationFn: (data) => base44.entities.Policy.create({ ...data, client_id: id }),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["policies", id] });
      setShowPolicyForm(false); resetPolicyForm();
      logAudit("UPDATE_RECORD", "Policy", `Added policy: ${vars.product_provider} — ${vars.product_type} for client ${id}`, id);
    },
  });

  const updatePolicyMutation = useMutation({
    mutationFn: ({ pid, data }) => base44.entities.Policy.update(pid, data),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["policies", id] });
      setShowPolicyForm(false); setEditPolicy(null); resetPolicyForm();
      logAudit("UPDATE_RECORD", "Policy", `Updated policy: ${vars.data.product_provider} — ${vars.data.product_type}`, vars.pid);
    },
  });

  const deletePolicyMutation = useMutation({
    mutationFn: (pid) => base44.entities.Policy.delete(pid),
    onSuccess: (_, pid) => {
      queryClient.invalidateQueries({ queryKey: ["policies", id] });
      setDeletePolicyId(null);
      logAudit("DELETE_RECORD", "Policy", `Deleted policy ID: ${pid} from client ${id}`, pid);
    },
  });

  const resetPolicyForm = () => setPolicyForm({ product_provider: "", product_type: "", status: "Active", details: "", premium: "", benefit: "", policy_number: "", start_date: "" });

  const openEditPolicy = (p) => {
    setEditPolicy(p);
    setPolicyForm({ product_provider: p.product_provider, product_type: p.product_type, status: p.status, details: p.details || "", premium: p.premium || "", benefit: p.benefit || "", policy_number: p.policy_number || "", start_date: p.start_date || "" });
    setShowPolicyForm(true);
  };

  const handlePolicySave = (e) => {
    e.preventDefault();
    if (editPolicy) {
      updatePolicyMutation.mutate({ pid: editPolicy.id, data: policyForm });
    } else {
      createPolicyMutation.mutate(policyForm);
    }
  };

  if (isLoading) return <div className="p-8 flex justify-center"><div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin" /></div>;
  if (!client) return <div className="p-8 text-center text-muted-foreground">Client not found</div>;

  const activePolicies = policies.filter(p => p.status === "Active");
  const inactivePolicies = policies.filter(p => p.status === "Inactive");

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-5xl">
      <div className="flex items-center gap-3">
        <Link to="/clients"><Button variant="ghost" size="icon"><ArrowLeft className="w-4 h-4" /></Button></Link>
        <div>
          <h1 className="text-2xl font-heading font-bold">{client.name} {client.surname}</h1>
          <p className="text-sm text-muted-foreground font-mono">{client.id_number}</p>
        </div>
      </div>

      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details"><User className="w-4 h-4 mr-1.5" /> Details</TabsTrigger>
          <TabsTrigger value="journey"><MapPin className="w-4 h-4 mr-1.5" /> Journey</TabsTrigger>
          <TabsTrigger value="policies"><Shield className="w-4 h-4 mr-1.5" /> Policies ({policies.length})</TabsTrigger>
          <TabsTrigger value="reports"><FileText className="w-4 h-4 mr-1.5" /> Reports ({reports.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="details">
          <Card>
            <CardContent className="pt-6">
              <div className="grid sm:grid-cols-2 gap-4">
                {[
                  { label: "Name", value: client.name },
                  { label: "Surname", value: client.surname },
                  { label: "ID Number", value: client.id_number },
                  { label: "Phone", value: client.phone },
                  { label: "Email", value: client.email },
                  { label: "Address", value: client.address },
                ].map(item => (
                  <div key={item.label} className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{item.label}</p>
                    <p className="text-sm">{item.value || "—"}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="journey">
          <ClientInsuranceJourney client={client} policies={policies} loaRecords={loaRecords} commLogs={commLogs} />
        </TabsContent>

        <TabsContent value="policies">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-lg font-heading">Policies</CardTitle>
              <Button size="sm" onClick={() => { setEditPolicy(null); resetPolicyForm(); setShowPolicyForm(true); }}>
                <Plus className="w-4 h-4 mr-1" /> Add Policy
              </Button>
            </CardHeader>
            <CardContent>
              {policies.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground">No policies recorded</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Provider</TableHead>
                      <TableHead>Product Type</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="hidden md:table-cell">Premium</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {policies.map(p => (
                      <TableRow key={p.id}>
                        <TableCell className="font-medium">{p.product_provider}</TableCell>
                        <TableCell>{p.product_type}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={p.status === "Active" ? "text-emerald-700 border-emerald-300 bg-emerald-50" : "text-muted-foreground"}>
                            {p.status === "Active" ? "● " : "○ "}{p.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">{p.premium || "—"}</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditPolicy(p)}><Pencil className="w-3.5 h-3.5" /></Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeletePolicyId(p.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reports">
          <Card>
            <CardContent className="pt-6">
              {reports.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground">No reports generated</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Source</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reports.map(r => (
                      <TableRow key={r.id}>
                        <TableCell>{r.created_date ? format(new Date(r.created_date), "dd MMM yyyy") : "—"}</TableCell>
                        <TableCell><Badge variant="outline">{r.status}</Badge></TableCell>
                        <TableCell>{r.source || "Manual"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Policy Form Modal */}
      <Dialog open={showPolicyForm} onOpenChange={() => { setShowPolicyForm(false); setEditPolicy(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading">{editPolicy ? "Edit Policy" : "Add Policy"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handlePolicySave} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Provider *</Label>
              <Select value={policyForm.product_provider} onValueChange={v => setPolicyForm({...policyForm, product_provider: v})}>
                <SelectTrigger><SelectValue placeholder="Select provider" /></SelectTrigger>
                <SelectContent>
                  {PROVIDERS.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Product Type *</Label>
              <Input value={policyForm.product_type} onChange={e => setPolicyForm({...policyForm, product_type: e.target.value})} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={policyForm.status} onValueChange={v => setPolicyForm({...policyForm, status: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Active">Active</SelectItem>
                    <SelectItem value="Inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Premium</Label>
                <Input value={policyForm.premium} onChange={e => setPolicyForm({...policyForm, premium: e.target.value})} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Policy Number</Label>
              <Input value={policyForm.policy_number} onChange={e => setPolicyForm({...policyForm, policy_number: e.target.value})} />
            </div>
            <div className="space-y-1.5">
              <Label>Details / Packages</Label>
              <Textarea value={policyForm.details} onChange={e => setPolicyForm({...policyForm, details: e.target.value})} rows={3} />
            </div>
            <div className="space-y-1.5">
              <Label>Benefit</Label>
              <Textarea value={policyForm.benefit} onChange={e => setPolicyForm({...policyForm, benefit: e.target.value})} rows={2} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setShowPolicyForm(false); setEditPolicy(null); }}>Cancel</Button>
              <Button type="submit" disabled={createPolicyMutation.isPending || updatePolicyMutation.isPending}>
                {editPolicy ? "Update" : "Add Policy"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletePolicyId} onOpenChange={() => setDeletePolicyId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Policy?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deletePolicyMutation.mutate(deletePolicyId)} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}