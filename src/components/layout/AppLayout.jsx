import React from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import MobileNav from "./MobileNav";

export default function AppLayout() {
  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Desktop sidebar — hidden on mobile */}
      <div className="hidden md:flex">
        <Sidebar />
      </div>

      {/* Mobile top + bottom nav */}
      <MobileNav />

      {/* Main content */}
      <main className="flex-1 min-w-0 overflow-auto md:pt-0 pt-14 pb-16 md:pb-0">
        <Outlet />
      </main>

    </div>
  );
}