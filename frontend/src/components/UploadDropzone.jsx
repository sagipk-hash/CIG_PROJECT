import { useEffect, useState } from "react";
import { Cloud, ImagePlus, Upload, X } from "lucide-react";
import { apiRequest } from "../api/client";

function getFileMediaType(file) {
  if (file.type.startsWith("image/")) {
    return "Image";
  }

  if (file.type.startsWith("video/")) {
    return "Video";
  }

  return "";
}

function UploadDropzone({ token, selectedEvent, onUploaded }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [error, setError] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function setFile(file) {
    setError("");

    if (!file) {
      return;
    }

    const mediaType = getFileMediaType(file);

    if (!mediaType) {
      setError("Only image and video files are supported");
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function handleDrop(event) {
    event.preventDefault();
    setIsDragging(false);
    setFile(event.dataTransfer.files[0]);
  }

  function clearSelection() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setSelectedFile(null);
    setPreviewUrl("");
    setError("");
  }

  async function uploadFile() {
    if (!selectedEvent) {
      setError("Select an event before uploading media");
      return;
    }

    if (!selectedFile) {
      setError("Choose a file before uploading");
      return;
    }

    setError("");
    setIsUploading(true);

    try {
      const presignedUpload = await apiRequest("/api/media/presign", {
        method: "POST",
        token,
        body: {
          eventId: selectedEvent.id,
          fileName: selectedFile.name,
          contentType: selectedFile.type,
          fileSize: selectedFile.size
        }
      });

      const s3Response = await fetch(presignedUpload.uploadUrl, {
        method: "PUT",
        headers: presignedUpload.headers,
        body: selectedFile
      });

      if (!s3Response.ok) {
        throw new Error("S3 upload failed");
      }

      await apiRequest("/api/media", {
        method: "POST",
        token,
        body: {
          eventId: selectedEvent.id,
          objectKey: presignedUpload.objectKey,
          s3Url: presignedUpload.s3Url,
          mediaType: presignedUpload.mediaType,
          originalFilename: selectedFile.name,
          contentType: selectedFile.type
        }
      });

      clearSelection();
      onUploaded();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-panel">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Upload Media</h2>
        <Cloud className="h-5 w-5 text-mint" aria-hidden="true" />
      </div>

      <label
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`mt-4 flex min-h-40 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-4 py-5 text-center transition ${
          isDragging ? "border-mint bg-mint/10" : "border-stone-300 bg-stone-50 hover:border-mint"
        }`}
      >
        <ImagePlus className="h-8 w-8 text-mint" aria-hidden="true" />
        <span className="mt-3 text-sm font-semibold text-ink">Upload media</span>
        <span className="mt-1 text-xs text-slate-500">
          Images and videos up to 100MB
        </span>
        <input
          aria-label="Upload media"
          type="file"
          accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
          className="sr-only"
          onChange={(event) => setFile(event.target.files[0])}
        />
      </label>

      {previewUrl && selectedFile ? (
        <div className="mt-4 rounded-lg border border-stone-200 p-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{selectedFile.name}</p>
              <p className="mt-1 text-xs text-slate-500">{getFileMediaType(selectedFile)}</p>
            </div>
            <button
              type="button"
              onClick={clearSelection}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-stone-300 text-slate-600 hover:border-coral hover:text-red-800"
              aria-label="Clear selected media"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {selectedFile.type.startsWith("image/") ? (
            <img
              src={previewUrl}
              alt="Selected media preview"
              className="mt-3 aspect-video w-full rounded-md object-cover"
            />
          ) : (
            <video src={previewUrl} controls className="mt-3 aspect-video w-full rounded-md object-cover">
              <track kind="captions" />
            </video>
          )}
        </div>
      ) : null}

      {error ? (
        <div className="mt-4 rounded-md border border-coral/30 bg-coral/10 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      <button
        type="button"
        onClick={uploadFile}
        disabled={isUploading || !selectedEvent}
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-md bg-mint px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Upload className="h-4 w-4" aria-hidden="true" />
        {isUploading ? "Uploading" : "Upload to S3"}
      </button>
    </div>
  );
}

export default UploadDropzone;
