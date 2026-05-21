import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FileText, Clock } from "lucide-react";
import { format } from "date-fns";

const statusColors = {
  Processing: "bg-accent/20 text-accent-foreground border-accent/30",
  Complete: "bg-primary/10 text-primary border-primary/20",
  Sent: "bg-emerald-100 text-emerald-700 border-emerald-200",
  Failed: "bg-destructive/10 text-destructive border-destructive/20",
};

export default function RecentActivity({ reports }) {
  const recent = (reports || []).slice(0, 5);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg font-heading">Recent Activity</CardTitle>
      </CardHeader>
      <CardContent>
        {recent.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">No recent activity</p>
        ) : (
          <div className="space-y-3">
            {recent.map((report) => (
              <div key={report.id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                <div className="p-2 rounded-lg bg-primary/10">
                  <FileText className="w-4 h-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{report.client_name}</p>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                    <Clock className="w-3 h-3" />
                    {report.created_date ? format(new Date(report.created_date), "dd MMM yyyy, HH:mm") : "—"}
                  </div>
                </div>
                <Badge variant="outline" className={statusColors[report.status] || ""}>
                  {report.status}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}