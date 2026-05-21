import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Users, FileText, Upload, Sparkles,
  Send, Monitor, Settings, Shield, FolderOpen, BarChart2,
  LogOut, X, Menu
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { cn } from "@/lib/utils";

const bottomNav = [
  { icon: LayoutDashboard, label: "Home", path: "/dashboard" },
  { icon: Users, label: "Clients", path: "/clients" },
  { icon: Sparkles, label: "Report", path: "/simplified" },
  { icon: Shield, label: "LOA", path: "/loa" },
  { icon: Menu, label: "More", path: null },
];

const allNav = [
  { icon: FileText, label: "Reports", path: "/reports" },
  { icon: Upload, label: "Import", path: "/import" },
  { icon: FolderOpen, label: "Documents", path: "/documents" },
  { icon: Send, label: "Send", path: "/send" },
  { icon: BarChart2, label: "Analytics", path: "/system-reports" },
  { icon: Monitor, label: "Desktop", path: "/desktop" },
  { icon: Settings, label: "Settings", path: "/settings" },
];

export default function MobileNav() {
  const location = useLocation();
  const [showDrawer, setShowDrawer] = useState(false);

  return (
    <>
      {/* Top Header */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-40 bg-card border-b border-border flex items-center justify-between px-4 h-14 shadow-sm">
        <div className="flex items-center gap-2.5">
          <img
            src="https://media.base44.com/images/public/69de3071529660af65972503/2bd0c83b3_MaforiPolicyStudioLogowithOriginalmM.png"
            alt="Mafori"
            className="w-8 h-8 object-contain"
          />
          <div>
            <div className="font-heading font-bold text-xs tracking-widest leading-none">MAFORI</div>
            <div className="text-[9px] text-muted-foreground tracking-wider">POLICY STUDIO</div>
          </div>
        </div>
        <button
          onClick={() => setShowDrawer(true)}
          className="p-2 rounded-lg hover:bg-muted transition-colors"
        >
          <Menu className="w-5 h-5 text-foreground" />
        </button>
      </header>

      {/* Bottom Tab Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-card border-t border-border flex items-stretch h-16 shadow-lg">
        {bottomNav.map((item) => {
          const isActive = item.path && (
            location.pathname === item.path ||
            (item.path !== "/dashboard" && location.pathname.startsWith(item.path))
          );
          const isMore = item.path === null;

          const content = (
            <div className={cn(
              "flex flex-col items-center justify-center gap-1 flex-1 py-2 transition-all",
              isActive ? "text-primary" : "text-muted-foreground",
              isMore && showDrawer ? "text-primary" : ""
            )}>
              <item.icon className={cn("w-5 h-5 shrink-0", isActive ? "stroke-[2.5px]" : "")} />
              <span className="text-[10px] font-medium leading-none">{item.label}</span>
            </div>
          );

          if (isMore) {
            return (
              <button key="more" className="flex-1" onClick={() => setShowDrawer(true)}>
                {content}
              </button>
            );
          }

          return (
            <Link key={item.path} to={item.path} className="flex-1">
              {content}
            </Link>
          );
        })}
      </nav>

      {/* Slide-up Drawer for "More" */}
      {showDrawer && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setShowDrawer(false)}
          />
          {/* Sheet */}
          <div className="relative bg-card rounded-t-2xl shadow-2xl z-10 pb-8">
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full bg-border" />
            </div>
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-border">
              <span className="font-heading font-bold text-sm tracking-wider">More Options</span>
              <button onClick={() => setShowDrawer(false)} className="p-1.5 rounded-lg hover:bg-muted">
                <X className="w-4 h-4" />
              </button>
            </div>
            {/* Nav Grid */}
            <div className="grid grid-cols-3 gap-3 p-5">
              {allNav.map((item) => {
                const isActive = location.pathname === item.path ||
                  (item.path !== "/dashboard" && location.pathname.startsWith(item.path));
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setShowDrawer(false)}
                    className={cn(
                      "flex flex-col items-center gap-2 p-4 rounded-xl border transition-all",
                      isActive
                        ? "bg-primary/10 border-primary/30 text-primary"
                        : "bg-muted/40 border-border text-muted-foreground hover:bg-muted"
                    )}
                  >
                    <item.icon className="w-6 h-6" />
                    <span className="text-xs font-medium text-center leading-tight">{item.label}</span>
                  </Link>
                );
              })}
            </div>
            {/* Sign Out */}
            <div className="px-5">
              <button
                onClick={() => base44.auth.logout()}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-destructive/30 bg-destructive/5 text-destructive text-sm font-medium"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}