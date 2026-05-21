import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import AdminDashboard from "@/components/dashboard/AdminDashboard";
import UserDashboard from "@/components/dashboard/UserDashboard";

export default function Dashboard() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    base44.auth.me().then(u => { setUser(u); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin" />
    </div>
  );

  const isAdminOrManager = user?.role === "admin" || user?.role === "manager";

  if (isAdminOrManager) return <AdminDashboard user={user} />;
  return <UserDashboard user={user} />;
}