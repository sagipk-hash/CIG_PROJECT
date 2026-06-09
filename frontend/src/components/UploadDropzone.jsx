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
  const [files, setFiles] = useState([]);
  const [error, setError] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    return () => {
      files.forEach((f) => {
        if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
      });
    };
  }, [files]);

  function addFiles(fileList) {
    setError("");
    const newFiles = [];

    Array.from(fileList).forEach((file) => {
      const mediaType = getFileMediaType(file);

      if (mediaType) {
        newFiles.push({
          file,
          previewUrl: URL.createObjectURL(file),
          status: "queued",
          error: ""
        });
      } else {
        setError("Some files were skipped because they are not supported");
      }
    });

    if (newFiles.length > 0) {
      setFiles((prev) => [...prev, ...newFiles]);
    }
  }

  function handleDrop(event) {
    event.preventDefault();
    setIsDragging(false);
    addFiles(event.dataTransfer.files);
  }

  function removeFile(index) {
    setFiles((prev) => {
      const target = prev[index];
      if (target && target.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((_, i) => i !== index);
    });
  }

  function clearAll() {
    files.forEach((f) => {
      if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
    });
    setFiles([]);
    setError("");
  }

  async function uploadSingle(index, fileEntry) {
    // Mark this specific file as uploading
    setFiles((prev) =>
      prev.map((f, idx) => (idx === index ? { ...f, status: "uploading", error: "" } : f))
    );

    try {
      const presignedUpload = await apiRequest("/api/media/presign", {
        method: "POST",
        token,
        body: {
          eventId: selectedEvent.id,
          fileName: fileEntry.file.name,
          contentType: fileEntry.file.type,
          fileSize: fileEntry.file.size
        }
      });

      const s3Response = await fetch(presignedUpload.uploadUrl, {
        method: "PUT",
        headers: presignedUpload.headers,
        body: fileEntry.file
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
          originalFilename: fileEntry.file.name,
          contentType: fileEntry.file.type
        }
      });

      setFiles((prev) =>
        prev.map((f, idx) => (idx === index ? { ...f, status: "done" } : f))
      );
    } catch (requestError) {
      setFiles((prev) =>
        prev.map((f, idx) => (idx === index ? { ...f, status: "error", error: requestError.message } : f))
      );
      throw requestError;
    }
  }

  async function uploadAll() {
    if (!selectedEvent) {
      setError("Select an event before uploading media");
      return;
    }

    const queued = files.filter((f) => f.status === "queued");
    if (queued.length === 0) {
      setError("Choose files before uploading");
      return;
    }

    setError("");
    setIsUploading(true);

    // Start all uploads concurrently
    const uploadPromises = files.map((fileEntry, index) => {
      if (fileEntry.status === "queued") {
        return uploadSingle(index, fileEntry);
      }
      return Promise.resolve();
    });

    try {
      await Promise.all(uploadPromises);
      // Clean up successfully uploaded files from state
      setFiles((prev) => {
        prev.forEach((f) => {
          if (f.status === "done" && f.previewUrl) URL.revokeObjectURL(f.previewUrl);
        });
        return prev.filter((f) => f.status !== "done");
      });
      onUploaded();
    } catch (err) {
      // Keep failed files in queue with their error messages
    } finally {
      setIsUploading(false);
    }
  }

  const queuedCount = files.filter((f) => f.status === "queued").length;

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
          multiple
          className="sr-only"
          onChange={(event) => addFiles(event.target.files)}
        />
      </label>

      {/* Queued Files Preview Strip */}
      {files.length > 0 ? (
        <div className="mt-4 space-y-2 max-h-60 overflow-y-auto">
          <div className="flex justify-between items-center pb-1 border-b border-stone-100">
            <span className="text-xs font-semibold text-slate-500">
              {files.length} file{files.length !== 1 ? "s" : ""} queued
            </span>
            {!isUploading && (
              <button
                type="button"
                onClick={clearAll}
                className="text-[10px] text-red-500 hover:underline"
              >
                Clear all
              </button>
            )}
          </div>
          {files.map((entry, index) => (
            <div
              key={entry.previewUrl}
              className="flex items-center gap-3 rounded-lg border border-stone-200 p-2"
            >
              {entry.file.type.startsWith("image/") ? (
                <img
                  src={entry.previewUrl}
                  alt={entry.file.name}
                  className="h-10 w-10 shrink-0 rounded-md object-cover"
                />
              ) : (
                <video
                  src={entry.previewUrl}
                  className="h-10 w-10 shrink-0 rounded-md object-cover"
                  muted
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold">{entry.file.name}</p>
                <p className="text-[10px] text-slate-400">
                  {(entry.file.size / 1024 / 1024).toFixed(1)} MB
                </p>
                {entry.status === "error" && (
                  <p className="text-[10px] text-red-600 truncate">{entry.error}</p>
                )}
              </div>
              <div className="shrink-0 text-xs font-medium text-slate-500 pr-1">
                {entry.status === "queued" && "Queued"}
                {entry.status === "uploading" && (
                  <span className="text-mint animate-pulse">Uploading...</span>
                )}
                {entry.status === "done" && (
                  <span className="text-emerald-600">✓ Done</span>
                )}
                {entry.status === "error" && (
                  <span className="text-red-600">✗ Failed</span>
                )}
              </div>
              {entry.status === "queued" && !isUploading && (
                <button
                  type="button"
                  onClick={() => removeFile(index)}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-stone-300 text-slate-600 hover:border-coral hover:text-red-800"
                  aria-label="Remove file"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      ) : null}

      {error ? (
        <div className="mt-4 rounded-md border border-coral/30 bg-coral/10 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      <button
        type="button"
        onClick={uploadAll}
        disabled={isUploading || !selectedEvent || queuedCount === 0}
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-md bg-mint px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Upload className="h-4 w-4" aria-hidden="true" />
        {isUploading
          ? "Uploading..."
          : queuedCount > 0
            ? `Upload ${queuedCount} file${queuedCount !== 1 ? "s" : ""}`
            : "Upload to S3"}
      </button>
    </div>
  );
}

export default UploadDropzone;
