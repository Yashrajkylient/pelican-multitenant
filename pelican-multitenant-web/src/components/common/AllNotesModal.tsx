"use client";

import { useCallback, useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreVertical, Pencil, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatDateTime, getErrorMessage } from "@/lib/utils";
import {
  getProjectNotes,
  addProjectNote,
  updateProjectNote,
  deleteProjectNote,
} from "@/services/projectService";
import { ProjectNote } from "@/types/projectTypes";
import { ConfirmationModal } from "@/components/ui/confirm-modal";
import { Skeleton } from "@/components/ui/skeleton";

export interface AllNotesModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: number | string;
  onSuccess?: () => void;
}

const NOTE_PREVIEW_WORDS = 15;

function truncateToWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return text;
  return words.slice(0, maxWords).join(" ") + "...";
}

export default function AllNotesModal({
  isOpen,
  onClose,
  projectId,
  onSuccess,
}: AllNotesModalProps) {
  const [notes, setNotes] = useState<ProjectNote[]>([]);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [addSubmitting, setAddSubmitting] = useState(false);
  const [newNote, setNewNote] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editText, setEditText] = useState("");
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: number; note: string } | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const { toast } = useToast();

  const fetchNotes = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      const res = await getProjectNotes(projectId);
      const list = Array.isArray(res?.data) ? res.data : [];
      setNotes(list);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load notes.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [projectId, toast]);

  useEffect(() => {
    if (isOpen && projectId) fetchNotes();
  }, [isOpen, projectId, fetchNotes]);

  const handleAddNote = async () => {
    const note = newNote.trim();
    if (!note) return;
    setAddSubmitting(true);
    try {
      await addProjectNote(projectId, { note });
      toast({ title: "Note added", description: "Your note has been saved." });
      setNewNote("");
      setAdding(false);
      await fetchNotes();
      onSuccess?.();
    } catch (e: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(e, "Failed to add note."),
        variant: "destructive",
      });
    } finally {
      setAddSubmitting(false);
    }
  };

  const handleStartEdit = (n: ProjectNote) => {
    setAdding(false);
    setEditingId(n.id);
    setEditText(n.note);
  };

  const handleSaveEdit = async () => {
    if (editingId == null) return;
    const note = editText.trim();
    if (!note) return;
    setEditSubmitting(true);
    try {
      await updateProjectNote(projectId, editingId, { note });
      toast({ title: "Note updated", description: "Your note has been updated." });
      setEditingId(null);
      setEditText("");
      await fetchNotes();
      onSuccess?.();
    } catch (e: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(e, "Failed to update note."),
        variant: "destructive",
      });
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleDeleteNote = async () => {
    if (!deleteConfirm) return;
    setDeleteLoading(true);
    try {
      await deleteProjectNote(projectId, deleteConfirm.id);
      toast({ title: "Note deleted", description: "The note has been removed." });
      setDeleteConfirm(null);
      await fetchNotes();
      onSuccess?.();
    } catch (e: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(e, "Failed to delete note."),
        variant: "destructive",
      });
    } finally {
      setDeleteLoading(false);
    }
  };

  const toggleExpand = (id: number) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const resetState = () => {
    setAdding(false);
    setNewNote("");
    setEditingId(null);
    setEditSubmitting(false);
    setEditText("");
    setExpandedIds(new Set());
    setDeleteConfirm(null);
  };

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      resetState();
      onClose();
    }
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-[500px] max-h-[90vh] flex flex-col p-0 gap-0 [&>button]:flex-shrink-0">
          <DialogHeader className="flex-shrink-0 px-6 pt-6 pb-4">
            <DialogTitle className="text-center">All Notes</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col flex-1 min-h-0 px-6 pb-6">
            {/* Static: Add button or Add form */}
            <div className="flex-shrink-0 space-y-4">
              {!adding && editingId == null && (
                <div className="w-full">
                  <Button
                    type="button"
                    className="w-full h-10 bg-orange-500 hover:bg-orange-600 text-white rounded-md flex items-center justify-center"
                    onClick={() => setAdding(true)}
                  >
                    Add Notes
                  </Button>
                </div>
              )}

              {adding && (
                <div className="rounded-lg border border-border bg-card p-4 shadow-sm space-y-3">
                  <label className="text-sm font-medium block">Add notes</label>
                  <Textarea
                    placeholder="Enter your note..."
                    value={newNote}
                    onChange={e => setNewNote(e.target.value)}
                    rows={4}
                    className="resize-none border-input rounded-md bg-[#F9FAFB]"
                  />
                  <div className="flex gap-3 w-full">
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1 h-10 bg-white border border-input text-foreground hover:bg-muted"
                      onClick={() => {
                        setAdding(false);
                        setNewNote("");
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      className="flex-1 h-10 bg-orange-500 hover:bg-orange-600 text-white"
                      onClick={handleAddNote}
                      disabled={!newNote.trim()}
                      loading={addSubmitting}
                    >
                      Save
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* Scrollable: notes list */}
            <div className="flex-1 min-h-0 overflow-y-auto mt-4">
              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map(i => (
                    <div
                      key={i}
                      className="rounded-lg border border-border bg-card p-4 shadow-sm space-y-2"
                    >
                      <Skeleton className="h-3 w-24" />
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-3/4" />
                    </div>
                  ))}
                </div>
              ) : notes.length === 0 ? (
                <p className="text-sm text-muted-foreground">No notes yet.</p>
              ) : (
                <div className="space-y-3">
                  {notes.map(n => (
                    <div
                      key={n.id}
                      className="rounded-lg border border-border bg-card p-4 shadow-sm text-sm"
                    >
                      {editingId === n.id ? (
                        <div className="space-y-3">
                          <label className="text-sm font-medium block">Edit notes</label>
                          <Textarea
                            value={editText}
                            onChange={e => setEditText(e.target.value)}
                            rows={4}
                            className="resize-none border-input rounded-md bg-[#F9FAFB]"
                          />
                          <div className="flex gap-3 w-full">
                            <Button
                              type="button"
                              variant="outline"
                              className="flex-1 h-10 bg-white border border-input text-foreground hover:bg-muted"
                              onClick={() => {
                                setEditingId(null);
                                setEditText("");
                              }}
                            >
                              Cancel
                            </Button>
                            <Button
                              type="button"
                              className="flex-1 h-10 bg-orange-500 hover:bg-orange-600 text-white"
                              onClick={handleSaveEdit}
                              loading={editSubmitting}
                            >
                              Save
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-[#4A4A4A] text-sm">
                              {n.created_by_name || "Unknown"} •{" "}
                              {n.created_at ? formatDateTime(n.created_at) : "—"}
                            </p>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button
                                  type="button"
                                  className="p-1 rounded hover:bg-muted text-[#4A4A4A]"
                                  onClick={e => e.stopPropagation()}
                                >
                                  <MoreVertical className="h-4 w-4" />
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => handleStartEdit(n)}>
                                  <Pencil className="h-4 w-4 mr-2" />
                                  Edit
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="text-destructive"
                                  onClick={() => setDeleteConfirm({ id: n.id, note: n.note })}
                                >
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                          <p className="mt-1 text-[#4A4A4A] text-sm">
                            {expandedIds.has(n.id)
                              ? n.note
                              : truncateToWords(n.note, NOTE_PREVIEW_WORDS)}
                            {n.note.trim().split(/\s+/).filter(Boolean).length >
                              NOTE_PREVIEW_WORDS && (
                              <button
                                type="button"
                                className="text-[#0066CC] underline hover:text-[#0052A3] ml-1 text-sm"
                                onClick={() => toggleExpand(n.id)}
                              >
                                {expandedIds.has(n.id) ? "show less" : "show more"}
                              </button>
                            )}
                          </p>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmationModal
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={handleDeleteNote}
        title="Delete Note"
        message="Are you sure you want to delete this note? This cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        isLoading={deleteLoading}
      />
    </>
  );
}
