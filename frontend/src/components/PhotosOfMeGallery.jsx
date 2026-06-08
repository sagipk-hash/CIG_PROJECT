import { useEffect, useState } from "react";
import { Images } from "lucide-react";
import { apiRequest } from "../api/client";

function PhotosOfMeGallery({ token, refreshKey }) {
  const [mediaItems, setMediaItems] = useState([]);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function loadPhotosOfMe() {
      setIsLoading(true);
      setError("");

      try {
        const response = await apiRequest("/api/media/photos-of-me", { token });

        if (isMounted) {
          setMediaItems(response.media || []);
        }
      } catch (requestError) {
        if (isMounted) {
          setError(requestError.message);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadPhotosOfMe();

    return () => {
      isMounted = false;
    };
  }, [token, refreshKey]);

  return (
    <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-panel">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Photos of Me</h2>
        <Images className="h-5 w-5 text-mint" aria-hidden="true" />
      </div>

      {error ? (
        <div className="mt-4 rounded-md border border-coral/30 bg-coral/10 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      <div className="mt-4">
        {isLoading ? (
          <div className="grid grid-cols-2 gap-3">
            {[0, 1].map((item) => (
              <div key={item} className="h-28 animate-pulse rounded-md bg-stone-100" />
            ))}
          </div>
        ) : mediaItems.length === 0 ? (
          <div className="rounded-md border border-dashed border-stone-300 bg-stone-50 px-3 py-6 text-center text-sm text-slate-600">
            No matched photos yet.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {mediaItems.map((media) => (
              <article key={media.id} className="min-w-0">
                <img
                  src={media.s3Url}
                  alt={media.originalFilename}
                  className="aspect-square w-full rounded-md object-cover"
                />
                <h3 className="mt-2 truncate text-sm font-semibold">{media.originalFilename}</h3>
                <p className="truncate text-xs text-slate-500">{media.eventName}</p>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default PhotosOfMeGallery;
