import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle, Upload, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import uploadFile from "@/lib/uploadFileV2";

interface UploadedImage {
  id: string;
  name: string;
  size: number;
  type: string;
  url?: string;
  file: File;
  progress: number;
  status: "uploading" | "completed" | "error";
}

interface ProfilePictureUploadProps {
  picture: UploadedImage | null;
  onPictureChange: (image: UploadedImage | null) => void;
  maxFileSize?: number; // in MB
  onUploadStateChange: (isUploading: boolean) => void;
}

export default function ProfilePictureUpload({
  picture,
  onPictureChange,
  maxFileSize = 1,
  onUploadStateChange,
}: ProfilePictureUploadProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    onUploadStateChange(picture?.status === "uploading");
  }, [picture, onUploadStateChange]);

  const validateFile = (file: File): string | null => {
    if (!file.type.startsWith("image/")) {
      return "Only image files are allowed.";
    }
    if (file.size > maxFileSize * 1024 * 1024) {
      return `File size must be less than ${maxFileSize}MB`;
    }
    return null;
  };

  const handleFileSelect = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const file = files[0];
    const error = validateFile(file);
    if (error) {
      toast({ title: "Invalid file", description: error, variant: "destructive" });
      return;
    }

    const newImage: UploadedImage = {
      id: `${file.name}-${file.lastModified}`,
      name: file.name,
      size: file.size,
      type: file.type,
      file,
      progress: 0,
      status: "uploading",
    };

    onPictureChange(newImage);

    try {
      const dynamicFileName = "profile-pictures";
      const { fileUrl } = await uploadFile(file, dynamicFileName, progress => {
        onPictureChange({ ...newImage, progress });
      });

      onPictureChange({ ...newImage, status: "completed", progress: 100, url: fileUrl });
    } catch (error) {
      onPictureChange({ ...newImage, status: "error", progress: 0 });
      toast({
        title: "Upload Failed",
        description: "Could not upload the image. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleRemovePicture = () => {
    onPictureChange(null);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    handleFileSelect(e.dataTransfer.files);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Upload Profile Picture</CardTitle>
        <p className="text-sm text-muted-foreground">
          Only 1 profile picture (max {maxFileSize}MB)
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {!picture && (
          <div
            className={`input-bg border-2 border-dashed rounded-lg p-6 text-center transition-colors ${
              isDragOver
                ? "border-primary bg-primary/5"
                : "border-muted-foreground/25 hover:border-primary/50"
            }`}
            onDrop={handleDrop}
            onDragOver={e => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={e => {
              e.preventDefault();
              setIsDragOver(false);
            }}
          >
            <Upload className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
            <p className="text-sm font-medium mb-1">Drag and drop image here, or click to browse</p>
            <p className="text-xs text-muted-foreground mb-3">Supported: JPG, JPEG, PNG</p>
            <input
              type="file"
              className="hidden"
              id="file-upload"
              accept=".jpg,.jpeg,.png"
              onChange={e => handleFileSelect(e.target.files)}
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => document.getElementById("file-upload")?.click()}
            >
              Choose Image
            </Button>
          </div>
        )}

        {picture && (
          <div className="flex flex-col items-center space-y-2">
            <div className="relative w-40 h-40">
              <Image
                src={picture.url || URL.createObjectURL(picture.file)}
                alt="Profile preview"
                width={160}
                height={160}
                unoptimized
                className="w-full h-full rounded-full object-cover border"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleRemovePicture}
                className="absolute -top-8 right-0 h-8 w-8 p-0 rounded-full hover:bg-destructive/20 hover:text-destructive flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {picture.status === "uploading" && (
              <div className="w-full flex items-center space-x-2 mt-2">
                <Progress value={picture.progress} className="h-2 w-full" />
                <span className="text-xs text-muted-foreground w-10 text-right">
                  {picture.progress}%
                </span>
              </div>
            )}

            {picture.status === "error" && (
              <div className="flex items-center space-x-1 text-xs text-destructive mt-1">
                <AlertCircle className="h-3 w-3" />
                <span>Upload Failed</span>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export type { UploadedImage };
