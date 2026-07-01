import Image from "next/image";
import { X } from "lucide-react";
import { sanitizeUrl } from "@/lib/utils";

type PreviewDoc = {
  type: "image" | "video";
  url: string;
};

export function DocumentPreviewModal({
  doc,
  onClose,
}: {
  doc: PreviewDoc | null;
  onClose: () => void;
}) {
  if (!doc) return null;

  const safeUrl = sanitizeUrl(doc.url, "");

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg max-w-4xl w-full overflow-hidden">
        {/* Header */}
        <div className="flex justify-end p-3 border-b">
          <button onClick={onClose} className="text-gray-500 hover:text-gray-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 flex justify-center items-center bg-black">
          {doc.type === "image" ? (
            <Image
              src={safeUrl}
              alt="Preview"
              width={800}
              height={600}
              className="max-h-[70vh] max-w-full object-contain"
              unoptimized
            />
          ) : (
            <video src={safeUrl} controls autoPlay className="max-h-[70vh] max-w-full" />
          )}
        </div>
      </div>
    </div>
  );
}
