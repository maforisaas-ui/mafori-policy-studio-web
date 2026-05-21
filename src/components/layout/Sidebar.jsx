import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { 
  LayoutDashboard, Users, FileText, Upload, Sparkles, 
  Send, Monitor, Settings, ChevronLeft, ChevronRight, LogOut,
  FolderOpen, BarChart2, Shield, Puzzle, TrendingUp, CheckSquare, Contact, Inbox, ClipboardList
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { cn } from "@/lib/utils";

const navItems = [
  { icon: LayoutDashboard, label: "Dashboard", path: "/dashboard" },
  { icon: Users, label: "Clients", path: "/clients" },
  { icon: FileText, label: "Reports", path: "/reports" },
  { icon: Upload, label: "Import Astute", path: "/import" },
  { icon: Sparkles, label: "Simplified Report", path: "/simplified" },
  { icon: Shield, label: "Authorisations", path: "/loa" },
  { icon: FolderOpen, label: "Documents", path: "/documents" },
  { icon: Send, label: "Send", path: "/send" },
  { icon: TrendingUp, label: "Analytics", path: "/analytics" },
  { icon: CheckSquare, label: "Tasks", path: "/tasks" },
  { icon: Contact, label: "CRM", path: "/crm" },
  { icon: Inbox, label: "Inbox", path: "/inbox" },
  { icon: BarChart2, label: "System Reports", path: "/system-reports" },
  { icon: Monitor, label: "Desktop App", path: "/desktop" },
  { icon: Puzzle, label: "Browser Extension", path: "/extension" },
  { icon: ClipboardList, label: "Project Report", path: "/project-report" },
  { icon: Settings, label: "Settings", path: "/settings" },
];

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();

  return (
    <aside className={cn(
      "h-screen sticky top-0 flex flex-col bg-card border-r border-border transition-all duration-300",
      collapsed ? "w-16" : "w-60"
    )}>
      {/* Logo */}
      <div className="p-4 border-b border-border flex items-center gap-3">
        <img 
          src="https://media.base44.com/images/public/69de3071529660af65972503/2bd0c83b3_MaforiPolicyStudioLogowithOriginalmM.png" 
          alt="Mafori Policy Studio" 
          className="w-9 h-9 object-contain"
        />
        {!collapsed && (
          <div className="min-w-0">
            <h1 className="font-heading font-bold text-sm tracking-widest text-foreground leading-none">MAFORI</h1>
            <p className="text-[10px] text-muted-foreground tracking-wider">INSURANCE BROKERS</p>
          </div>
        )}
      </div>

      {/* Nav Items */}
      <nav className="flex-1 py-3 px-2 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path || 
            (item.path !== "/dashboard" && location.pathname.startsWith(item.path));
          return (
            <Link key={item.path} to={item.path}>
              <div className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all text-sm font-medium",
                isActive
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}>
                <item.icon className="w-4.5 h-4.5 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </div>
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-2 border-t border-border space-y-1">
        <Button 
          variant="ghost" 
          size="sm"
          className="w-full justify-start text-muted-foreground hover:text-destructive"
          onClick={() => base44.auth.logout()}
        >
          <LogOut className="w-4 h-4 mr-2" />
          {!collapsed && "Sign Out"}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="w-full h-8"
          onClick={() => setCollapsed(!collapsed)}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </Button>
      </div>
    </aside>
  );
}