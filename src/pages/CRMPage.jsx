import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  LayoutDashboard, MessageSquare, Users, CheckSquare,
  BarChart2, Heart, Send, Zap, Calendar, Mail
} from "lucide-react";
import CRMDashboard from "@/components/crm/CRMDashboard.jsx";
import CommsCenter from "@/components/crm/CommsCenter.jsx";
import ClientOverview from "@/components/crm/ClientOverview";
import CRMFollowUps from "@/components/crm/CRMFollowUps";
import CRMAnalytics from "@/components/crm/CRMAnalytics";
import ClientHealthScore from "@/components/crm/ClientHealthScore";
import BulkSend from "@/components/crm/BulkSend";
import AutomationWorkflow from "@/components/crm/AutomationWorkflow";
import CRMCalendar from "@/components/crm/CRMCalendar";
import CRMEmailCenter from "@/components/crm/CRMEmailCenter";

const TABS = [
  { value: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { value: "comms", label: "Comms", icon: MessageSquare },
  { value: "clients", label: "Clients", icon: Users },
  { value: "followups", label: "Follow-ups", icon: CheckSquare },
  { value: "analytics", label: "Analytics", icon: BarChart2 },
  { value: "health", label: "Health", icon: Heart },
  { value: "bulk", label: "Bulk Send", icon: Send },
  { value: "automations", label: "Automations", icon: Zap },
  { value: "calendar", label: "Calendar", icon: Calendar },
  { value: "email", label: "Email", icon: Mail },
];

export default function CRMPage() {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState("dashboard");
  const [selectedClientId, setSelectedClientId] = useState(null);
  const [activeChannel, setActiveChannel] = useState("WhatsApp");

  // ── Central data fetching ────────────────────────────────────
  const { data: clients = [] } = useQuery({
    queryKey: ["clients"],
    queryFn: () => base44.entities.Client.list("-created_date", 500),
  });
  const { data: policies = [] } = useQuery({
    queryKey: ["policies"],
    queryFn: () => base44.entities.Policy.list("-created_date", 1000),
  });
  const { data: templates = [] } = useQuery({
    queryKey: ["message-templates"],
    queryFn: () => base44.entities.MessageTemplate.list("-created_date", 200),
  });
  const { data: commLogs = [] } = useQuery({
    queryKey: ["comm-logs"],
    queryFn: () => base44.entities.CommunicationLog.list("-created_date", 500),
  });
  const { data: tasks = [] } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => base44.entities.Task.list("-created_date", 500),
  });
  const { data: loaRecords = [] } = useQuery({
    queryKey: ["client-authorisations"],
    queryFn: () => base44.entities.ClientAuthorisation.list("-created_date", 500),
  });
  const { data: reports = [] } = useQuery({
    queryKey: ["reports"],
    queryFn: () => base44.entities.Report.list("-created_date", 500),
  });

  // ── Shared mutations ─────────────────────────────────────────
  const createLog = useMutation({
    mutationFn: (data) => base44.entities.CommunicationLog.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comm-logs"] }),
  });
  const createTask = useMutation({
    mutationFn: (data) => base44.entities.Task.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tasks"] }),
  });
  const updateTask = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Task.update(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tasks"] }),
  });

  const navigateTo = (tab, clientId = null, channel = null) => {
    if (clientId) setSelectedClientId(clientId);
    if (channel) setActiveChannel(channel);
    setActiveTab(tab);
  };

  const sharedProps = {
    clients, policies, templates, commLogs, tasks, loaRecords, reports,
    selectedClientId, setSelectedClientId,
    activeChannel, setActiveChannel,
    createLog, createTask, updateTask,
    navigateTo,
  };

  return (
    <div className="flex flex-col h-full">
      <div className="px-6 pt-6 pb-0">
        <h1 className="text-2xl font-heading font-bold">CRM</h1>
        <p className="text-muted-foreground text-sm mt-0.5 mb-4">Client relationship management hub</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0">
        <div className="px-6">
          <TabsList className="flex w-full h-auto p-1 gap-0.5 flex-wrap">
            {TABS.map(({ value, label, icon: TabIcon }) => (
              <TabsTrigger key={value} value={value} className="flex items-center gap-1.5 py-2 px-3 text-xs flex-1 min-w-0">
                <TabIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline truncate">{label}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <div className="flex-1 overflow-auto">
          <TabsContent value="dashboard" className="p-6 m-0"><CRMDashboard {...sharedProps} /></TabsContent>
          <TabsContent value="comms" className="p-6 m-0"><CommsCenter {...sharedProps} /></TabsContent>
          <TabsContent value="clients" className="p-6 m-0"><ClientOverview {...sharedProps} /></TabsContent>
          <TabsContent value="followups" className="p-6 m-0"><CRMFollowUps {...sharedProps} /></TabsContent>
          <TabsContent value="analytics" className="p-6 m-0"><CRMAnalytics {...sharedProps} /></TabsContent>
          <TabsContent value="health" className="p-6 m-0"><ClientHealthScore {...sharedProps} /></TabsContent>
          <TabsContent value="bulk" className="p-6 m-0"><BulkSend {...sharedProps} /></TabsContent>
          <TabsContent value="automations" className="p-6 m-0"><AutomationWorkflow {...sharedProps} /></TabsContent>
          <TabsContent value="calendar" className="p-6 m-0"><CRMCalendar {...sharedProps} /></TabsContent>
          <TabsContent value="email" className="p-6 m-0"><CRMEmailCenter clients={clients} templates={templates} commLogs={commLogs} createLog={createLog} /></TabsContent>
        </div>
      </Tabs>
    </div>
  );
}