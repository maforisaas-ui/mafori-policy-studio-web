import React, { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function ClientFormModal({ open, onClose, onSave, client, isSaving }) {
  const [form, setForm] = useState({ name: "", surname: "", id_number: "", phone: "", whatsapp: "", email: "", address: "" });

  useEffect(() => {
    if (client) {
      setForm({
        name: client.name || "",
        surname: client.surname || "",
        id_number: client.id_number || "",
        phone: client.phone || "",
        whatsapp: client.whatsapp || "",
        email: client.email || "",
        address: client.address || "",
      });
    } else {
      setForm({ name: "", surname: "", id_number: "", phone: "", whatsapp: "", email: "", address: "" });
    }
  }, [client, open]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(form);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading">{client ? "Edit Client" : "Add Client"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Name *</Label>
              <Input value={form.name} onChange={e => setForm({...form, name: e.target.value})} required />
            </div>
            <div className="space-y-1.5">
              <Label>Surname *</Label>
              <Input value={form.surname} onChange={e => setForm({...form, surname: e.target.value})} required />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>ID Number * (13 digits)</Label>
            <Input value={form.id_number} onChange={e => setForm({...form, id_number: e.target.value})} required maxLength={13} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Phone *</Label>
              <Input value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} placeholder="+27 82 000 0000" required />
            </div>
            <div className="space-y-1.5">
              <Label>Email *</Label>
              <Input type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} placeholder="client@email.com" required />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>WhatsApp Number</Label>
            <Input value={form.whatsapp} onChange={e => setForm({...form, whatsapp: e.target.value})} placeholder="+27 82 000 0000 (if different from phone)" />
          </div>
          <div className="space-y-1.5">
            <Label>Address</Label>
            <Textarea value={form.address} onChange={e => setForm({...form, address: e.target.value})} rows={2} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Saving..." : client ? "Update" : "Add Client"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}