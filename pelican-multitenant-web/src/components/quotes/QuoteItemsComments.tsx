"use client";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sheet, SheetContent, SheetHeader, SheetOverlay, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { DELETE, GET, HTTP_CALL, POST, PUT } from "@/lib/api";
import { formatDistanceToNow } from "date-fns";
import { useCallback, useEffect, useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { MoreVertical } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";

type CommentLog = {
  id: number;
  created_at: string;
  comment: string;
  isSystem?: boolean; // for styling system messages
  created_by_name?: string;
  created_by_role?: string;
};

type ItemCommentsDrawerProps = {
  open: boolean;
  onOpenChange: (val: boolean) => void;
  quoteId: number;
  quoteStatus?: string;
  /** Parent comments state setter (used to keep badge count in sync) */
  commentsLog?: Dispatch<SetStateAction<unknown[]>>;
  itemType?: "quotes" | "invoices";
};

export function ItemCommentsDrawer({
  open,
  onOpenChange,
  quoteId,
  quoteStatus: _quoteStatus,
  commentsLog,
  itemType,
}: ItemCommentsDrawerProps) {
  const [draft, setDraft] = useState("");
  const [commentLogs, setCommentLogs] = useState<CommentLog[]>([]);
  const [loading, setLoading] = useState<"idle" | "fetching" | "adding" | "updating" | "deleting">(
    "idle"
  );
  const [editingComment, setEditingComment] = useState<null | { id: number; text: string }>(null);

  const handleAddComment = async () => {
    const isEdit = editingComment !== null;
    setLoading(isEdit ? "updating" : "adding");
    try {
      await HTTP_CALL({
        method: isEdit ? PUT : POST,
        url: `${itemType}/${quoteId}/comments${isEdit ? `/${editingComment?.id}` : ""}`,
        body: { comment: draft.trim() },
      })
        .then(response => {
          if (!isEdit) {
            commentsLog?.((prev: unknown[]) => [...prev, response?.comment as unknown]);
          }
          onOpenChange(false); // Handle successful quote creation
          setEditingComment(null);
          toast({
            title: `Comment ${isEdit ? "Updated" : "Added"}`,
            description: `${response?.message}`,
          });
        })
        .catch((error: unknown) => {
          onOpenChange(false);
          const e = error as { error?: string; message?: string };
          const errorMessage =
            e?.error || e?.message || `Failed to add comment to this quote. Please try again.`;
          toast({
            title: "Error",
            description: errorMessage,
            variant: "destructive",
          });
        });
    } catch (error: unknown) {
    } finally {
      setLoading("idle");
    }
    setDraft("");
  };

  const getCommentLogs = useCallback(async () => {
    setLoading("fetching");
    try {
      await HTTP_CALL({
        method: GET,
        url: `${itemType}/${quoteId}/comments`,
      })
        .then(response => {
          setCommentLogs((response?.data || []) as CommentLog[]);
        })
        .catch((error: unknown) => {
          const e = error as { error?: string; message?: string };
          const errorMessage =
            e?.error || e?.message || "Failed to fetch logs for quotes. Please try again.";
          toast({
            title: "Error",
            description: errorMessage,
            variant: "destructive",
          });
        });
    } catch (error: unknown) {
    } finally {
      setLoading("idle");
    }
  }, [itemType, quoteId]);
  const deleteComment = async (commentId: number) => {
    setLoading("deleting");
    try {
      await HTTP_CALL({
        method: DELETE,
        url: `${itemType}/${quoteId}/comments/${commentId}`,
      })
        .then(_response => {
          commentsLog?.((prev: unknown[]) =>
            Array.isArray(prev) ? prev.filter(c => (c as { id?: number })?.id !== commentId) : []
          );
        })
        .catch((error: unknown) => {
          const e = error as { error?: string; message?: string };
          const errorMessage =
            e?.error || e?.message || "Failed to delete comment for quotes. Please try again.";
          toast({
            title: "Error",
            description: errorMessage,
            variant: "destructive",
          });
        });
    } catch (error: unknown) {
    } finally {
      onOpenChange(false);
      setLoading("idle");
    }
  };

  useEffect(() => {
    getCommentLogs();
  }, [getCommentLogs]);

  return (
    <Sheet
      open={open}
      onOpenChange={val => {
        onOpenChange(val);
      }}
    >
      <SheetOverlay />
      <SheetContent side="right" className="w-[420px] sm:w-[560px] flex flex-col">
        <SheetHeader>
          <SheetTitle className="text-lg font-semibold">Comments</SheetTitle>
        </SheetHeader>

        {/* Logs */}
        <div className="flex-1 overflow-y-auto my-4">
          <ScrollArea className="h-full px-1 pr-2">
            {loading === "fetching" ? (
              <p className="text-sm text-muted-foreground">Loading comments...</p>
            ) : commentLogs?.length === 0 ? (
              <p className="text-sm text-muted-foreground">No comments yet.</p>
            ) : (
              commentLogs?.map((log: CommentLog, _idx: number) => {
                const isSystem = false;
                // log?.log_type !== "user_comment";

                const formattedTime = new Date(log.created_at).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: true,
                });

                const relativeTime = formatDistanceToNow(new Date(log.created_at), {
                  addSuffix: true,
                });

                return (
                  <div key={log.id} className="mb-3 min-w-0">
                    {isSystem ? (
                      // All system logs (deleted, restored, changed)
                      <div className="rounded-md border-l-4 border-blue-500 bg-white p-3">
                        <p className="font-medium text-sm mb-1">{log.comment}</p>
                        <div className="flex justify-between text-xs text-gray-500">
                          <span>
                            Done by: {log.created_by_name}
                            {log.created_by_role ? `, ${log.created_by_role}` : ""}
                          </span>
                          <span>{formattedTime}</span>
                        </div>
                      </div>
                    ) : (
                      // Normal comment style
                      <div className="rounded-md border border-gray-200 bg-white p-3 text-gray-900 min-w-0">
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-xs font-medium text-gray-600">
                            {log.created_by_name && (
                              <span className="text-gray-500">
                                <span className="font-semibold">{log.created_by_name}</span>
                                {/* {log.created_by_role ? `, ${log.created_by_role}` : ""} */}
                              </span>
                            )}
                          </span>
                          <span className="text-xs text-gray-500 flex-shrink-0">
                            {relativeTime}
                          </span>
                          {loading !== "deleting" && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button className="p-1 hover:bg-gray-100 rounded flex-shrink-0">
                                  <MoreVertical className="h-4 w-4 text-gray-500" />
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-28">
                                <DropdownMenuItem
                                  onClick={() => {
                                    setDraft(log.comment);
                                    setEditingComment({ id: log.id, text: log.comment });
                                  }}
                                >
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => {
                                    deleteComment(log.id);
                                  }}
                                >
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </div>
                        <p
                          className="whitespace-pre-wrap break-words text-sm"
                          style={{ wordBreak: "break-word", overflowWrap: "anywhere" }}
                        >
                          {log.comment}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </ScrollArea>
        </div>

        {/* Footer with form */}
        <div className="border-t pt-3">
          <Label htmlFor="new-comment">Comment</Label>
          <Textarea
            id="new-comment"
            placeholder="Type here"
            value={draft}
            onChange={e => setDraft(e.target.value)}
            className="mt-1"
          />
          <div className="flex justify-end gap-2 mt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onOpenChange(false);
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="bg-orange-500 hover:bg-orange-600"
              onClick={handleAddComment}
              disabled={
                ["adding", "updating", "deleting"].includes(loading) || !draft.trim()?.length
              }
            >
              {loading === "adding"
                ? "Adding..."
                : loading === "updating"
                  ? "Updating..."
                  : editingComment
                    ? "Update Comment"
                    : "Add Comment"}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
