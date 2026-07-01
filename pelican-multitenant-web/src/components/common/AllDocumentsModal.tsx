"use client";

import { ConfirmationModal } from "@/components/ui/confirm-modal";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import uploadFile from "@/lib/uploadFileV2";
import { formatDateTime, getErrorMessage, sanitizeUrl } from "@/lib/utils";
import {
  addProjectDocuments,
  deleteProjectDocument,
  getProjectDocuments,
} from "@/services/projectService";
import { ProjectDocument } from "@/types/projectTypes";
import { AlertCircle, Eye, MoreVertical, Trash2, Upload } from "lucide-react";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useRef, useState } from "react";

export interface AllDocumentsModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: number | string;
  onSuccess?: () => void;
}

const MAX_DOCUMENTS = 10;
const ALLOWED_EXT = ".pdf,.doc,.docx,.xlsx,.jpg,.jpeg,.png,.mp4";

type UploadingFile = {
  id: string;
  name: string;
  progress: number;
  status: "uploading" | "completed" | "error";
};

export default function AllDocumentsModal({
  isOpen,
  onClose,
  projectId,
  onSuccess,
}: AllDocumentsModalProps) {
  const [documents, setDocuments] = useState<ProjectDocument[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState<UploadingFile[]>([]);
  const [deleteConfirm, setDeleteConfirm] = useState<ProjectDocument | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const { data: session } = useSession();

  const fetchDocuments = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      const res = await getProjectDocuments(projectId);
      const list = Array.isArray(res?.data) ? res.data : [];
      setDocuments(list);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load documents.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [projectId, toast]);

  useEffect(() => {
    if (isOpen && projectId) fetchDocuments();
  }, [isOpen, projectId, fetchDocuments]);

  const handleFileSelect = async (files: FileList | null) => {
    if (!files?.length || !projectId) return;

    const remainingSlots = MAX_DOCUMENTS - documents.length;
    if (remainingSlots <= 0) {
      toast({
        title: `Maximum ${MAX_DOCUMENTS} documents allowed`,
        description: `You have already uploaded ${documents.length} documents.`,
        variant: "destructive",
      });
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const filesToUpload = Array.from(files).slice(0, remainingSlots);
    const skippedCount = files.length - filesToUpload.length;
    if (skippedCount > 0) {
      toast({
        title: "Document limit exceeded",
        description: `Only ${filesToUpload.length} file(s) were added. ${skippedCount} file(s) were ignored.`,
        variant: "destructive",
      });
    }

    const tenantId = (session?.user as { tenantId?: number } | null)?.tenantId ?? 0;
    const dynamicFileName = `image/tenant/project/${tenantId}`;

    const toAdd: UploadingFile[] = filesToUpload.map((file, i) => ({
      id: `${file.name}-${Date.now()}-${i}`,
      name: file.name,
      progress: 0,
      status: "uploading" as const,
    }));
    setUploadingFiles(prev => [...prev, ...toAdd]);

    const uploadOne = async (file: File, id: string) => {
      const setProgress = (p: number) => {
        setUploadingFiles(prev => prev.map(u => (u.id === id ? { ...u, progress: p } : u)));
      };
      try {
        const { fileUrl } = await uploadFile(file, dynamicFileName, setProgress);
        await addProjectDocuments(projectId, {
          documents: [{ file_name: file.name, file_url: fileUrl, type: "plan" }],
        });
        setUploadingFiles(prev =>
          prev.map(u => (u.id === id ? { ...u, progress: 100, status: "completed" } : u))
        );
        return { ok: true as const, name: file.name };
      } catch (e: unknown) {
        setUploadingFiles(prev => prev.map(u => (u.id === id ? { ...u, status: "error" } : u)));
        toast({
          title: "Upload failed",
          description: getErrorMessage(e, `Could not upload "${file.name}".`),
          variant: "destructive",
        });
        return { ok: false as const, name: file.name };
      }
    };

    const results = await Promise.all(filesToUpload.map((file, i) => uploadOne(file, toAdd[i].id)));
    const successCount = results.filter(r => r.ok).length;
    if (successCount > 0) {
      await fetchDocuments();
      onSuccess?.();
      toast({
        title: "Documents uploaded",
        description: `${successCount} file(s) uploaded successfully.`,
      });
    }

    setUploadingFiles(prev => prev.filter(u => u.status === "error"));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    setDeleteLoading(true);
    try {
      await deleteProjectDocument(deleteConfirm.id);
      toast({ title: "Document deleted", description: "The document has been removed." });
      setDeleteConfirm(null);
      await fetchDocuments();
      onSuccess?.();
    } catch (e: unknown) {
      toast({
        title: "Error",
        description: getErrorMessage(e, "Failed to delete document."),
        variant: "destructive",
      });
    } finally {
      setDeleteLoading(false);
    }
  };

  const resetState = () => {
    setDeleteConfirm(null);
    setUploadingFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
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
            <DialogTitle className="text-center">All Documents</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col flex-1 min-h-0 px-6 pb-6">
            {/* Static: Upload area + uploading progress */}
            <div className="flex-shrink-0 space-y-4">
              <div
                className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors ${
                  documents.length >= MAX_DOCUMENTS
                    ? "border-muted-foreground/20 bg-muted/10 cursor-not-allowed opacity-70"
                    : "border-muted-foreground/25 bg-muted/20 hover:border-muted-foreground/40"
                }`}
                onDrop={e => {
                  e.preventDefault();
                  if (documents.length < MAX_DOCUMENTS) handleFileSelect(e.dataTransfer.files);
                }}
                onDragOver={e => e.preventDefault()}
              >
                <Upload className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
                <p className="text-sm font-medium mb-1">Upload file here</p>
                <p className="text-xs text-muted-foreground mb-1">
                  Supported formats: PDF, DOC, DOCX, XLSX, JPG, PNG, MP4
                </p>
                {/* <p className="text-sm text-muted-foreground mb-4">
                  File size support up to 10GB
                </p> */}
                {documents.length < MAX_DOCUMENTS && (
                  <div className="flex justify-center w-full">
                    <div className="relative inline-block">
                      <button
                        type="button"
                        className="h-10 px-6 py-2 rounded-md border border-input bg-white text-foreground hover:bg-muted/50 font-medium text-sm min-w-[140px]"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        Choose Files
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept={ALLOWED_EXT}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer rounded-md"
                        onChange={e => handleFileSelect(e.target.files)}
                      />
                    </div>
                  </div>
                )}
              </div>

              {uploadingFiles.length > 0 && (
                <div className="max-h-[160px] min-h-0 overflow-y-auto space-y-2 pr-1">
                  {uploadingFiles.map(u => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between p-3 bg-muted/50 rounded-lg text-sm border border-border/50 flex-shrink-0"
                    >
                      <span className="truncate flex-1 min-w-0">{u.name}</span>
                      {u.status === "uploading" && (
                        <div className="flex items-center gap-2 flex-shrink-0 w-24">
                          <Progress value={u.progress} className="h-2 flex-1" />
                          <span className="text-xs">{u.progress}%</span>
                        </div>
                      )}
                      {u.status === "error" && (
                        <AlertCircle className="h-4 w-4 text-destructive flex-shrink-0" />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Scrollable: document list */}
            <div className="flex-1 min-h-0 overflow-y-auto mt-4">
              {loading ? (
                <div className="space-y-2">
                  <Skeleton className="h-4 w-32 mb-2" />
                  {[1, 2, 3].map(i => (
                    <div
                      key={i}
                      className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
                    >
                      <div className="space-y-2 flex-1">
                        <Skeleton className="h-3 w-20" />
                        <Skeleton className="h-4 w-48" />
                      </div>
                      <Skeleton className="h-8 w-8 rounded" />
                    </div>
                  ))}
                </div>
              ) : documents.length === 0 && uploadingFiles.length === 0 ? (
                <p className="text-sm text-muted-foreground">No documents yet.</p>
              ) : (
                <div className="space-y-2">
                  <h4 className="text-sm font-medium">Uploaded Files ({documents.length})</h4>
                  {documents.map(doc => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between p-3 bg-muted/50 rounded-lg text-sm border border-border/50 shadow-sm"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-[#4A4A4A] text-sm">
                          {doc.uploaded_at ? formatDateTime(doc.uploaded_at) : "—"}
                        </p>
                        <a
                          href={sanitizeUrl(doc.file_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:text-blue-700 underline truncate block text-sm"
                        >
                          {doc.file_name}
                        </a>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            className="p-1 rounded hover:bg-muted flex-shrink-0 text-[#4A4A4A]"
                            onClick={e => e.stopPropagation()}
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <a
                              href={sanitizeUrl(doc.file_url)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center"
                            >
                              <Eye className="h-4 w-4 mr-2" />
                              View
                            </a>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => setDeleteConfirm(doc)}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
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
        onConfirm={handleDelete}
        title="Delete Document"
        message="Are you sure you want to delete this document? This cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        isLoading={deleteLoading}
      />
    </>
  );
}
