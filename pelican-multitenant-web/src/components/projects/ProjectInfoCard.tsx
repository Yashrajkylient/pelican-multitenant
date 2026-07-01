"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import AddressListModal from "../common/AddressListModal";
import ContactListModal from "../common/ContactListModal";
import { Progress } from "@/components/ui/progress";
import StatusBadge from "../ui/StatusBadge";
import { formatDate } from "@/lib/utils";
import type { Address } from "../common/AddressListModal";

interface ProjectInfoCardProps {
  project: null | {
    customer_name?: string;
    status?: string;
    priority?: string;
    start_date?: string;
    end_date?: string;
    progress?: number;
    operatives?: Array<{ operative_name?: string; name?: string }>;
    key_contacts?: Array<{ id: number; number: string; type: string }>;
    addresses?: Address[];
  };
}

export default function ProjectInfoCard({ project }: ProjectInfoCardProps) {
  const progressValue = Number(project?.progress ?? 0) || 0;

  const contacts = Array.isArray(project?.key_contacts) ? project.key_contacts : [];
  const addresses = Array.isArray(project?.addresses) ? project.addresses : [];

  return (
    <Card className=" border-none rounded-none shadow-none mt-3">
      <CardHeader className="notes-and-files-header px-4 py-2 border-b border-t bg-slate-50 data-details-page-header mb-6">
        <CardTitle className="text-xl font-bold text-gray-800">Project Details</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <h3 className="text-sm font-medium text-muted-foreground">Customer</h3>
              <p className="mt-1 font-medium">{project?.customer_name}</p>
            </div>

            <div>
              <h3 className="text-sm font-medium text-muted-foreground">Status</h3>
              <div className="mt-1">
                <StatusBadge status={project?.status || "N/A"} />
              </div>
            </div>

            <div>
              <h3 className="text-sm font-medium text-muted-foreground">Priority</h3>
              <div className="mt-1 capitalize font-medium">
                <StatusBadge status={project?.priority || ""} />
              </div>
            </div>

            <div>
              <h3 className="text-sm font-medium text-muted-foreground">Start Date</h3>
              <p className="mt-1 font-medium">
                {project?.start_date ? formatDate(project.start_date) : "N/A"}
              </p>
            </div>

            <div>
              <h3 className="text-sm font-medium text-muted-foreground">End Date</h3>
              <p className="mt-1 font-medium">
                {project?.end_date ? formatDate(project.end_date) : "N/A"}
              </p>
            </div>

            <div>
              <h3 className="text-sm font-medium text-muted-foreground">Assigned Operative</h3>
              <p className="mt-1 capitalize font-medium">
                {project?.operatives?.length
                  ? project.operatives
                      .map(op => op.operative_name || op.name || "")
                      .filter(Boolean)
                      .join(", ")
                  : "N/A"}
              </p>
            </div>

            {/* Contact */}
            <div>
              <h3 className="text-sm font-medium text-muted-foreground">Contact</h3>
              <div className="mt-1 capitalize font-medium">
                <ContactListModal contacts={contacts} />
              </div>
            </div>

            {/* Address */}
            <div>
              <h3 className="text-sm font-medium text-muted-foreground">Address</h3>
              <div className="mt-1 capitalize font-medium">
                <AddressListModal addresses={addresses} />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-muted-foreground">Progress</h3>
                <span className="text-xs text-muted-foreground">{progressValue}% complete</span>
              </div>

              <div className="mt-2">
                <Progress value={progressValue} className="h-2" />
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
