import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  Users, UserPlus, Search, MoreVertical, Shield, Crown,
  Eye, UserCheck, ChevronDown, AlertTriangle, Mail, Trash2
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const SUPER_ADMIN_EMAIL = "maforisaas@gmail.com";

const ROLES = {
  superadmin: {
    label: "Super Admin",
    level: 4,
    badge: "bg-purple-100 text-purple-800 border-purple-200",
    dot: "bg-purple-600",
    icon: Crown,
    description: "Platform owner — full control",
  },
  admin: {
    label: "Admin",
    level: 3,
    badge: "bg-red-100 text-red-800 border-red-200",
    dot: "bg-red-500",
    icon: Crown,
    description: "Full system control",
  },
  manager: {
    label: "Manager",
    level: 2,
    badge: "bg-orange-100 text-orange-800 border-orange-200",
    dot: "bg-orange-500",
    icon: Shield,
    description: "Manage team & view all data",
  },
  user: {
    label: "User",
    level: 1,
    badge: "bg-blue-100 text-blue-800 border-blue-200",
    dot: "bg-blue-500",
    icon: UserCheck,
    description: "Process own work only",
  },
  viewer: {
    label: "Viewer",
    level: 0,
    badge: "bg-gray-100 text-gray-600 border-gray-200",
    dot: "bg-gray-400",
    icon: Eye,
    description: "Read-only access",
  },
};

const RoleBadge = ({ role }) => {
  const cfg = ROLES[role] || ROLES.user;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${cfg.badge}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
};

export default function UserManagementTab() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [filterRole, setFilterRole] = useState("all");
  const [showInvite, setShowInvite] = useState(false);
  const [showChangeRole, setShowChangeRole] = useState(false);
  const [showResetPin, setShowResetPin] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("user");
  const [newRole, setNewRole] = useState("");
  const [showRemoveUser, setShowRemoveUser] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [removing, setRemoving] = useState(false);

  const { data: users = [], isLoading } = useQuery({
    queryKey: ["users"],
    queryFn: () => base44.entities.User.list(),
  });

  const { data: currentUser } = useQuery({
    queryKey: ["me"],
    queryFn: () => base44.auth.me(),
  });

  const isSuperAdmin = currentUser?.email === SUPER_ADMIN_EMAIL || currentUser?.role === "superadmin";
  const isAdmin = isSuperAdmin || currentUser?.role === "admin";
  const isManager = isAdmin || currentUser?.role === "manager";

  const filteredUsers = users.filter(u => {
    const matchSearch = !search ||
      (u.full_name || "").toLowerCase().includes(search.toLowerCase()) ||
      (u.email || "").toLowerCase().includes(search.toLowerCase());
    const matchRole = filterRole === "all" || u.role === filterRole;
    return matchSearch && matchRole;
  });

  const counts = Object.keys(ROLES).reduce((acc, role) => {
    acc[role] = users.filter(u => u.role === role).length;
    return acc;
  }, {});

  const handleInvite = async () => {
    if (!inviteEmail) { toast.error("Enter an email address"); return; }
    setInviting(true);
    try {
      await base44.users.inviteUser(inviteEmail, inviteRole === "admin" ? "admin" : "user");
      toast.success(`Invitation sent to ${inviteEmail}`);
      setInviteEmail("");
      setInviteRole("user");
      setShowInvite(false);
      queryClient.invalidateQueries({ queryKey: ["users"] });
    } catch (e) {
      toast.error("Failed to send invitation");
    }
    setInviting(false);
  };

  const handleChangeRole = async () => {
    if (!selectedUser || !newRole) return;
    setUpdating(true);
    try {
      await base44.entities.User.update(selectedUser.id, { role: newRole });
      toast.success(`Role updated to ${ROLES[newRole]?.label}`);
      queryClient.invalidateQueries({ queryKey: ["users"] });
      setShowChangeRole(false);
    } catch (e) {
      toast.error("Failed to update role");
    }
    setUpdating(false);
  };

  const handleRemoveUser = async () => {
    if (!selectedUser) return;
    setRemoving(true);
    try {
      await base44.entities.User.delete(selectedUser.id);
      toast.success(`${selectedUser?.full_name || selectedUser?.email} removed`);
      queryClient.invalidateQueries({ queryKey: ["users"] });
      setShowRemoveUser(false);
    } catch (e) {
      toast.error("Failed to remove user");
    }
    setRemoving(false);
  };

  const handleResetPin = () => {
    // Clear the user's device PIN so they are forced to set a new one on next login
    if (selectedUser?.id) localStorage.removeItem(`mafori_pin_${selectedUser.id}`);
    toast.success(`PIN cleared for ${selectedUser?.full_name || selectedUser?.email}. They will set a new PIN on next login.`);
    setShowResetPin(false);
  };

  return (
    <div className="space-y-6">

      {/* Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <Card className="sm:col-span-1">
          <CardContent className="pt-4 pb-4 text-center">
            <div className="text-2xl font-bold font-heading text-foreground">{users.length}</div>
            <div className="text-xs text-muted-foreground mt-0.5 flex items-center justify-center gap-1">
              <Users className="w-3 h-3" /> Total Users
            </div>
          </CardContent>
        </Card>
        {Object.entries(ROLES).map(([role, cfg]) => (
          <Card key={role} className="overflow-hidden">
            <CardContent className="pt-4 pb-4 text-center relative">
              <div className={`absolute top-0 left-0 right-0 h-0.5 ${cfg.dot}`} />
              <div className="text-2xl font-bold font-heading">{counts[role] || 0}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{cfg.label}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Users Table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
            <CardTitle className="text-base font-heading">Team Members</CardTitle>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search users..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="pl-8 h-8 w-44 text-sm"
                />
              </div>
              <Select value={filterRole} onValueChange={setFilterRole}>
                <SelectTrigger className="h-8 w-32 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Roles</SelectItem>
                  {Object.entries(ROLES).map(([role, cfg]) => (
                    <SelectItem key={role} value={role}>{cfg.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {isAdmin && (
                <Button size="sm" className="h-8 gap-1.5 text-xs" onClick={() => setShowInvite(true)}>
                  <UserPlus className="w-3.5 h-3.5" /> Add User
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {isLoading ? (
            <div className="text-center py-12 text-muted-foreground text-sm">Loading users…</div>
          ) : filteredUsers.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground text-sm">No users found</div>
          ) : (
            <div className="rounded-lg border overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/50 border-b">
                    <th className="text-left py-2.5 px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Name</th>
                    <th className="text-left py-2.5 px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden md:table-cell">Email</th>
                    <th className="text-left py-2.5 px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Role</th>
                    <th className="text-left py-2.5 px-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden sm:table-cell">Joined</th>
                    <th className="py-2.5 px-4 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredUsers.map(u => {
                    const initials = (u.full_name || u.email || "?").slice(0, 2).toUpperCase();
                    const roleCfg = ROLES[u.role] || ROLES.user;
                    const isMe = u.email === currentUser?.email;
                    const displayRole = u.email === SUPER_ADMIN_EMAIL ? "superadmin" : (u.role || "user");
                    return (
                      <tr key={u.id} className="hover:bg-muted/20 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 ${roleCfg.dot}`}>
                              {initials}
                            </div>
                            <div>
                              <div className="font-medium text-sm flex items-center gap-1.5">
                                {u.full_name || "—"}
                                {isMe && <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded font-medium">You</span>}
                              </div>
                              <div className="text-xs text-muted-foreground md:hidden">{u.email}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-muted-foreground text-sm hidden md:table-cell">{u.email}</td>
                        <td className="py-3 px-4"><RoleBadge role={displayRole} /></td>
                        <td className="py-3 px-4 text-xs text-muted-foreground hidden sm:table-cell">
                          {u.created_date ? format(new Date(u.created_date), "dd MMM yyyy") : "—"}
                        </td>
                        <td className="py-3 px-4">
                          {(isAdmin || isManager) && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-7 w-7">
                                  <MoreVertical className="w-4 h-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-44">
                                {isAdmin && (
                                  <DropdownMenuItem onClick={() => { setSelectedUser(u); setNewRole(u.role || "user"); setShowChangeRole(true); }}>
                                    <Shield className="w-3.5 h-3.5 mr-2" /> Change Role
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem onClick={() => { setSelectedUser(u); setShowResetPin(true); }}>
                                   <Mail className="w-3.5 h-3.5 mr-2" /> Reset PIN / Password
                                 </DropdownMenuItem>
                                 {isSuperAdmin && !isMe && (
                                   <>
                                     <DropdownMenuSeparator />
                                     <DropdownMenuItem
                                       className="text-destructive focus:text-destructive"
                                       onClick={() => { setSelectedUser(u); setShowRemoveUser(true); }}
                                     >
                                       <Trash2 className="w-3.5 h-3.5 mr-2" /> Remove User
                                     </DropdownMenuItem>
                                   </>
                                 )}
                                </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Role Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {Object.entries(ROLES).map(([role, cfg]) => {
          const Icon = cfg.icon;
          return (
            <Card key={role} className="overflow-hidden">
              <div className={`h-1 ${cfg.dot}`} />
              <CardContent className="pt-4 pb-5">
                <div className="flex items-center gap-2 mb-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${cfg.badge}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-semibold text-sm">{cfg.label}</div>
                    <div className="text-xs text-muted-foreground">Level {cfg.level}</div>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">{cfg.description}</p>
                <div className="mt-3 text-xs font-semibold">
                  <span className={`px-2 py-0.5 rounded-full border ${cfg.badge}`}>{counts[role] || 0} {counts[role] === 1 ? "user" : "users"}</span>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Invite Modal */}
      <Dialog open={showInvite} onOpenChange={setShowInvite}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-heading flex items-center gap-2">
              <UserPlus className="w-4 h-4" /> Add New User
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Email Address</Label>
              <Input value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} placeholder="colleague@mafori.co.za" type="email" />
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select value={inviteRole} onValueChange={setInviteRole}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(ROLES).filter(([role]) => isSuperAdmin || role !== "superadmin").map(([role, cfg]) => (
                    <SelectItem key={role} value={role}>
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
                        {cfg.label} — {cfg.description}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowInvite(false)}>Cancel</Button>
            <Button onClick={handleInvite} disabled={inviting}>
              {inviting ? "Sending…" : "Send Invitation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Change Role Modal */}
      <Dialog open={showChangeRole} onOpenChange={setShowChangeRole}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-heading flex items-center gap-2">
              <Shield className="w-4 h-4" /> Change User Role
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="p-3 bg-muted/40 rounded-lg text-sm space-y-1">
              <p><span className="text-muted-foreground">User:</span> <span className="font-semibold">{selectedUser?.full_name || selectedUser?.email}</span></p>
              <p><span className="text-muted-foreground">Current Role:</span> <RoleBadge role={selectedUser?.role || "user"} /></p>
            </div>
            <div className="space-y-1.5">
              <Label>New Role</Label>
              <Select value={newRole} onValueChange={setNewRole}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(ROLES).map(([role, cfg]) => (
                    <SelectItem key={role} value={role}>
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
                        {cfg.label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-start gap-2 p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              Changing role updates permissions immediately.
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowChangeRole(false)}>Cancel</Button>
            <Button onClick={handleChangeRole} disabled={updating}>
              {updating ? "Updating…" : "Update Role"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove User Modal */}
      <Dialog open={showRemoveUser} onOpenChange={setShowRemoveUser}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-heading flex items-center gap-2 text-destructive">
              <Trash2 className="w-4 h-4" /> Remove User
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="p-3 bg-muted/40 rounded-lg text-sm space-y-1">
              <p><span className="text-muted-foreground">User:</span> <span className="font-semibold">{selectedUser?.full_name || "—"}</span></p>
              <p><span className="text-muted-foreground">Email:</span> <span className="font-mono text-xs">{selectedUser?.email}</span></p>
            </div>
            <div className="flex items-start gap-2 p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              This will permanently remove the user from the system.
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRemoveUser(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleRemoveUser} disabled={removing}>
              {removing ? "Removing…" : "Remove User"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset PIN Modal */}
      <Dialog open={showResetPin} onOpenChange={setShowResetPin}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-heading flex items-center gap-2">
              <Mail className="w-4 h-4" /> Reset User Password
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="p-3 bg-muted/40 rounded-lg text-sm space-y-1">
              <p><span className="text-muted-foreground">User:</span> <span className="font-semibold">{selectedUser?.full_name || "—"}</span></p>
              <p><span className="text-muted-foreground">Email:</span> <span className="font-mono text-xs">{selectedUser?.email}</span></p>
            </div>
            <p className="text-sm text-muted-foreground">A password reset link will be sent to this email address.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowResetPin(false)}>Cancel</Button>
            <Button onClick={handleResetPin}>Send Reset Link</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}