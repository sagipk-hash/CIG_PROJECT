import { useState } from "react";
import { ScanFace, Upload } from "lucide-react";
import { apiRequest } from "../api/client";

function ProfileSelfieSection({ token, user, onProfileUpdated }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [status, setStatus] = useState(user.hasFaceEmbedding ? "Face profile active" : "");

  function setFile(file) {
    setError("");
    setStatus("");

    if (!file) {
      return;
    }

    if (!file.type.startsWith("image/")) {
      setError("Reference selfie must be an image");
      return;
    }

    setSelectedFile(file);
  }

  async function saveFaceProfile() {
    if (!selectedFile) {
      setError("Choose a reference selfie");
      return;
    }

    setError("");
    setIsSaving(true);

    try {
      const presignedUpload = await apiRequest("/api/ai/users/me/reference-face/presign", {
        method: "POST",
        token,
        body: {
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

      const response = await apiRequest("/api/ai/users/me/reference-face", {
        method: "POST",
        token,
        body: {
          referenceSelfieUrl: presignedUpload.s3Url
        }
      });

      setSelectedFile(null);
      setStatus("Face profile active");
      onProfileUpdated(response.user);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-panel">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Reference Selfie</h2>
        <ScanFace className="h-5 w-5 text-mint" aria-hidden="true" />
      </div>

      <label className="mt-4 block">
        <span className="text-sm font-medium text-slate-700">Reference selfie</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => setFile(event.target.files[0])}
          className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2 text-sm file:mr-3 file:rounded file:border-0 file:bg-stone-100 file:px-3 file:py-1 file:text-sm file:font-semibold file:text-ink"
        />
      </label>

      {selectedFile ? (
        <p className="mt-3 truncate text-sm font-semibold text-slate-700">{selectedFile.name}</p>
      ) : null}

      {status ? <p className="mt-3 text-sm font-semibold text-mint">{status}</p> : null}

      {error ? (
        <div className="mt-4 rounded-md border border-coral/30 bg-coral/10 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      <button
        type="button"
        onClick={saveFaceProfile}
        disabled={isSaving}
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-md bg-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Upload className="h-4 w-4" aria-hidden="true" />
        {isSaving ? "Saving" : "Save Face Profile"}
      </button>
    </div>
  );
}

export default ProfileSelfieSection;
