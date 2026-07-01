import { AlertCircle, File, FileText, Image, Upload, Video, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SetStateAction, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useSession } from "next-auth/react";
import { useToast } from "@/hooks/use-toast";
import uploadFile from "@/lib/uploadFileV2";
import { sanitizeUrl } from "@/lib/utils";

interface UploadedDocument {
  id: string;
  name: string;
  size: number;
  type: string;
  url?: string;
  file: File;
  progress?: number;
  status?: "uploading" | "completed" | "error";
  folder?: "task" | "lead" | "customer" | "viste" | "project" | "other";
}

interface DocumentUploadProps {
  documents: UploadedDocument[];
  onDocumentsChange: (value: SetStateAction<UploadedDocument[]>) => void;
  maxFiles?: number;
  onUploadStateChange: (isUploading: boolean) => void;
  folder?: string;
  publicAccessKey?: string;
}

export default function DocumentUpload({
  documents,
  onDocumentsChange,
  maxFiles = 10,
  onUploadStateChange,
  folder,
  publicAccessKey,
}: DocumentUploadProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const { toast } = useToast();
  const { data: session } = useSession();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  useEffect(() => {
    const currentlyUploading = documents.some(doc => doc.status === "uploading");
    onUploadStateChange(currentlyUploading);
  }, [documents, onUploadStateChange]);

  const getFileIcon = (type: string) => {
    if (type.startsWith("image/")) {
      // eslint-disable-next-line jsx-a11y/alt-text -- Lucide icon, not img
      return <Image className="h-4 w-4" aria-hidden />;
    }
    if (type.startsWith("video/")) return <Video className="h-4 w-4" />;
    if (type.includes("pdf") || type.includes("document")) return <FileText className="h-4 w-4" />;
    return <File className="h-4 w-4" />;
  };

  const validateFile = (file: File): string | null => {
    const allowedTypes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "image/jpeg",
      "image/jpg",
      "image/png",
      "video/mp4",
    ];

    const allowedExtensions = [".pdf", ".doc", ".docx", ".xlsx", ".jpg", ".jpeg", ".png", ".mp4"];
    const fileExtension = "." + file.name.split(".").pop()?.toLowerCase();

    if (!allowedTypes.includes(file.type) && !allowedExtensions.includes(fileExtension)) {
      return `Unsupported file`;
    }

    if (documents.length >= maxFiles) {
      return `Maximum ${maxFiles} files allowed`;
    }
    const existingFile = documents.find(doc => doc.name === file.name && doc.size === file.size);
    if (existingFile) {
      return `File already added`;
    }
    return null;
  };

  const handleFileSelect = async (files: FileList | null) => {
    if (!files) return;

    const allSelectedFiles = Array.from(files);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    const remainingSlots = maxFiles - documents.length;

    if (remainingSlots <= 0) {
      toast({
        title: `You can only upload up to ${maxFiles} files.`,
        description: `You have already uploaded ${documents.length} files.`,
        variant: "destructive",
      });
      return;
    }

    const filesToUpload = allSelectedFiles.slice(0, remainingSlots);
    const skippedCount = allSelectedFiles.length - filesToUpload.length;

    if (skippedCount > 0) {
      toast({
        title: "File limit exceeded",
        description: `Only ${filesToUpload.length} file(s) were added. ${skippedCount} file(s) were ignored.`,
        variant: "destructive",
      });
    }

    const errors: string[] = [];
    const initialDocuments: UploadedDocument[] = [];

    for (const file of filesToUpload) {
      const error = validateFile(file);
      if (error) {
        errors.push(`${file.name}: ${error}`);
        continue;
      }

      initialDocuments.push({
        id: `${file.name}-${file.lastModified}`,
        name: file.name,
        size: file.size,
        type: file.type,
        file,
        progress: 0,
        status: "uploading",
      });
    }

    if (initialDocuments.length > 0) {
      onDocumentsChange([...documents, ...initialDocuments]);
    }

    if (errors.length > 0) {
      toast({
        title: "Unsupported File",
        description: errors.join(", "),
        variant: "destructive",
      });
    }

    const updateDocumentState = (id: string, updates: Partial<UploadedDocument>) => {
      onDocumentsChange(currentDocs =>
        currentDocs.map(d => (d.id === id ? { ...d, ...updates } : d))
      );
    };

    const canUseAuthenticatedUpload = Boolean(session?.user?.token);
    const canUsePublicBackendUpload = !canUseAuthenticatedUpload && Boolean(publicAccessKey);

    const dynamicFileName = canUsePublicBackendUpload
      ? `image/public/${folder || "other"}`
      : `image/tenant/${folder}/${session?.user?.tenantId ?? 0}`;

    const uploadOne = async (doc: UploadedDocument) => {
      try {
        const result = await uploadFile(
          doc.file,
          dynamicFileName,
          progress => updateDocumentState(doc.id, { progress }),
          canUsePublicBackendUpload ? { checkAuth: false, code: publicAccessKey } : undefined
        );
        updateDocumentState(doc.id, { status: "completed", progress: 100, url: result.fileUrl });
      } catch {
        updateDocumentState(doc.id, { status: "error", progress: 0 });
        toast({
          title: `Upload Failed for ${doc.name}`,
          description: "Could not upload the file. Please try again.",
          variant: "destructive",
        });
      }
    };

    for (const doc of initialDocuments) {
      void uploadOne(doc);
    }
  };

  const handleRemoveDocument = (id: string) => {
    onDocumentsChange(documents.filter(doc => doc.id !== id));
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    handleFileSelect(e.dataTransfer.files);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Document Attachments</CardTitle>
        <p className="text-sm text-muted-foreground">Upload relevant documents (Multiple file)</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div
          className={`input-bg border-2 border-dashed rounded-lg p-6 text-center transition-colors ${
            isDragOver
              ? "border-primary bg-primary/5"
              : "border-muted-foreground/25 hover:border-primary/50"
          }`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
        >
          <Upload className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
          <p className="text-sm font-medium mb-1">Upload file here</p>
          <p className="text-xs text-muted-foreground mb-1">
            Supported formats: PDF, DOC, DOCX, XLSX, JPG, PNG, MP4
          </p>
          <div className="relative inline-block">
            <button
              type="button"
              className="px-4 py-2 rounded-md border bg-white hover:bg-orange-50"
            >
              Choose Files
            </button>
            <input
              type="file"
              multiple
              ref={fileInputRef}
              accept=".pdf,.doc,.docx,.xlsx,.jpg,.png,.mp4"
              onChange={e => handleFileSelect(e.target.files)}
              className="absolute inset-0 w-full h-full opacity-0 z-50 cursor-pointer"
            />
          </div>
        </div>

        {documents.length > 0 && (
          <div className="space-y-2  w-full">
            <h4 className="text-sm font-medium">Uploaded Files ({documents.length})</h4>
            <div className="space-y-2">
              {documents.map(doc => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between p-2 bg-muted/50 rounded-lg"
                >
                  <div className="flex items-center space-x-2 flex-1 min-w-0">
                    {getFileIcon(doc.type || "image/")}
                    <div className="flex-1 min-w-0 space-y-1">
                      <div>
                        <a
                          href={sanitizeUrl(doc.url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block text-sm font-medium text-blue-600 hover:text-blue-700 underline truncate"
                          title={doc.name}
                        >
                          {doc.name.length > 40
                            ? `${doc.name.slice(0, 25)}...${doc.name.slice(-10)}`
                            : doc.name}
                        </a>
                      </div>
                      {doc.status === "uploading" && (
                        <div className="flex items-center space-x-2">
                          <Progress value={doc.progress} className="h-2 w-full" />
                          <span className="text-xs text-muted-foreground w-10 text-right">
                            {doc.progress}%
                          </span>
                        </div>
                      )}
                      {doc.status === "completed" && (
                        <p className="text-xs text-muted-foreground">
                          {doc.size > 0 ? `${formatFileSize(doc.size)} - Completed` : "Completed"}
                        </p>
                      )}
                      {doc.status === "error" && (
                        <div className="flex items-center space-x-1 text-xs text-destructive">
                          <AlertCircle className="h-3 w-3" />
                          <span>Upload Failed</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveDocument(doc.id)}
                    className="h-8 w-8 p-0 hover:bg-destructive/10 hover:text-destructive"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {documents.length >= maxFiles && (
          <p className="text-sm text-amber-600">Maximum number of files reached ({maxFiles})</p>
        )}
      </CardContent>
    </Card>
  );
}

export type { UploadedDocument };
