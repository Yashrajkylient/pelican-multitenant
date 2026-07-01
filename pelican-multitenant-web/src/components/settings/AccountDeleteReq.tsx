"use client";

import { ChevronRight, Trash2 } from "lucide-react";
import Image from "next/image";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import React, { useCallback, useEffect, useState } from "react";
import { GET, HTTP_CALL } from "@/lib/api";
import { sanitizeUrl } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import FullScreenLoader from "../ui/FullScreenLoader";
import DeleteAccountDialog from "@/components/helpSupport/DeleteAccount";
import { Button } from "../ui/button";
import { RevertDeleteIcon } from "../icons/RevertDeleteIcon";
import { getErrorMessage } from "@/lib/utils";

type User = {
  id: number;
  name: string;
  role: string;
  status: "active" | "inactive";
  image?: string;
  user_id?: string | number;
};

type AccountDeleteRequestRow = User & {
  tenant_name?: string;
  profile_picture_url?: string;
  request_status?: string;
  is_active?: boolean;
  user_id?: string | number;
};

export default function AccountDeleteRequest({
  open,
  onClose,
  mode,
}: {
  open: boolean;
  onClose: () => void;
  mode: string | null;
}) {
  const [users, setUsers] = useState<AccountDeleteRequestRow[]>([]);

  const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AccountDeleteRequestRow | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchDeletedAcc = useCallback(async () => {
    try {
      setLoading(true);
      const res = await HTTP_CALL({ url: "help-support/account-delete-request", method: GET });
      setUsers(res?.data || []);
      if (
        res?.data?.length &&
        !((res?.data as AccountDeleteRequestRow[]) ?? []).filter(user =>
          mode ? [mode].includes(user?.request_status ?? "") : false
        )?.length
      ) {
        toast({
          title: "No Requests",
          description: `There are no account ${mode === "pending" ? "delete" : "restore"} requests at the moment.`,
        });
        onClose();
      }
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error, "Failed to fetch deleted accounts"),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [mode, onClose]);

  useEffect(() => {
    if (open) {
      fetchDeletedAcc();
    }
  }, [open, fetchDeletedAcc]);

  const handleRequest = async (user: User) => {
    try {
      setLoading(true);
      await HTTP_CALL({
        url: `help-support/restore-account`,
        method: "PUT",
        body: { userId: user?.user_id },
      });
      toast({
        title: `Request Restored`,
        description: `The account restore request has been processed successfully.`,
      });
      setLoading(false);
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(error, "Failed to process request."),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
      onClose();
    }
  };

  return (
    <>
      {!loading ? (
        <Dialog open={open} onOpenChange={onClose}>
          <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto popup-background px-0 pb-0 delete-ticket-dialog">
            <DialogHeader className="px-4">
              <DialogTitle className="text-xl sm:text-2xl font-bold flex items-center mb-3">
                <Trash2 className="h-6 w-6 mr-3" />
                Account {mode === "pending" ? "delete" : "restore"} request
              </DialogTitle>
            </DialogHeader>

            <div className="px-4 pb-4 space-y-3">
              {users
                ?.filter(user => (user as AccountDeleteRequestRow).request_status === mode)
                ?.map(user => {
                  const row = user as AccountDeleteRequestRow;
                  return (
                    <div
                      key={row?.id}
                      className="shadow-sm rounded-lg border border-[#C4D3F2] bg-[#F7F9FD]"
                    >
                      <div className="flex items-center gap-4 py-3 px-3">
                        {/* Avatar */}
                        <div className="relative h-12 w-12 rounded-full overflow-hidden bg-[#E6E7FF] flex items-center justify-center">
                          {row?.profile_picture_url ? (
                            <Image
                              src={sanitizeUrl(row?.profile_picture_url, "")}
                              alt={row?.tenant_name ?? "Profile"}
                              fill
                              className="object-cover"
                            />
                          ) : (
                            <span className="text-[#302F9C] font-semibold text-lg">
                              {String(row?.tenant_name ?? "").charAt(0)}
                            </span>
                          )}
                        </div>

                        {/* User Info */}
                        <div className="flex-1">
                          <div className="flex gap-2 items-center">
                            <p className="font-semibold max-w-[200px] truncate">
                              {row?.tenant_name}
                            </p>

                            {/* Status Badge */}
                            <div
                              className={`inline-flex items-center rounded px-3 py-1 text-xs font-semibold border ${
                                row?.is_active
                                  ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                                  : "bg-red-100 text-red-700 border-red-200"
                              }`}
                            >
                              {row?.is_active ? "Active" : "Inactive"}
                            </div>
                          </div>

                          <p className="text-sm text-muted-foreground">{row?.role}</p>
                        </div>
                        {mode === "pending" ? (
                          <button
                            onClick={() => {
                              setSelectedUser(row);
                              setOpenDeleteDialog(true);
                            }}
                            className="h-9 w-9 flex items-center justify-center rounded bg-white hover:bg-gray-100 transition-colors"
                          >
                            <ChevronRight className="h-4 w-4" />
                          </button>
                        ) : (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => {
                              handleRequest(row);
                            }}
                          >
                            <RevertDeleteIcon className="h-8 w-8" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          </DialogContent>
        </Dialog>
      ) : (
        <FullScreenLoader isLoading={loading} />
      )}

      {/* Only One Delete Dialog */}
      {openDeleteDialog && (
        <DeleteAccountDialog
          open={openDeleteDialog}
          onClose={() => {
            setOpenDeleteDialog(false);
            setSelectedUser(null);
          }}
          isDeleteRequest={true}
          user={selectedUser}
        />
      )}
    </>
  );
}
