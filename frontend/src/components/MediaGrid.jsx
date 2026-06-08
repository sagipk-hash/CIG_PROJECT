import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Heart, MessageSquare, Star } from "lucide-react";
import { apiRequest, API_BASE_URL } from "../api/client";

const MEDIA_PAGE_SIZE = 12;

function MediaGrid({ token, selectedEvent, refreshKey }) {
  const [mediaItems, setMediaItems] = useState([]);
  const [commentDrafts, setCommentDrafts] = useState({});
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const pageOffsetRef = useRef(0);
  const observerRef = useRef(null);

  const getDisplayUrl = (url) => {
    if (!url) return "";
    try {
      // Decode and ensure it points to the backend
      const decoded = decodeURIComponent(url);
      if (decoded.startsWith("http")) return decoded;
      return `${API_BASE_URL}${decoded.startsWith("/") ? "" : "/"}${decoded}`;
    } catch (e) {
      return url;
    }
  };

  useEffect(() => {
    let isMounted = true;
    async function loadMedia() {
      if (!selectedEvent) {
        setMediaItems([]);
        setHasMore(false);
        pageOffsetRef.current = 0;
        return;
      }
      setIsLoading(true);
      setError("");
      try {
        const response = await apiRequest(
          `/api/events/${selectedEvent.id}/media?limit=${MEDIA_PAGE_SIZE}&offset=0`,
          { token }
        );
        if (isMounted) {
          const media = response.media || [];
          setMediaItems(media);
          setHasMore(Boolean(response.pagination && response.pagination.hasMore));
          pageOffsetRef.current = media.length;
        }
      } catch (requestError) {
        if (isMounted) setError(requestError.message);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    loadMedia();
    return () => { isMounted = false; };
  }, [selectedEvent, token, refreshKey]);

  const loadMoreMedia = useCallback(async () => {
    if (!selectedEvent || isLoading || isLoadingMore || !hasMore) {
      return;
    }

    setIsLoadingMore(true);
    setError("");
    try {
      const response = await apiRequest(
        `/api/events/${selectedEvent.id}/media?limit=${MEDIA_PAGE_SIZE}&offset=${pageOffsetRef.current}`,
        { token }
      );
      const media = response.media || [];
      setMediaItems((items) => [...items, ...media]);
      setHasMore(Boolean(response.pagination && response.pagination.hasMore));
      pageOffsetRef.current += media.length;
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsLoadingMore(false);
    }
  }, [hasMore, isLoading, isLoadingMore, selectedEvent, token]);

  const loadMoreTriggerRef = useCallback((node) => {
    if (observerRef.current) observerRef.current.disconnect();
    if (!node || isLoading || isLoadingMore || !hasMore || typeof IntersectionObserver === "undefined") {
      return;
    }

    observerRef.current = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        loadMoreMedia();
      }
    });
    observerRef.current.observe(node);
  }, [hasMore, isLoading, isLoadingMore, loadMoreMedia]);

  async function downloadWatermarked(media) {
    // Ensure we are using the correct API base
    const downloadUrl = `${API_BASE_URL}/api/media/${media.id}/download`;
    const response = await fetch(downloadUrl, {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!response.ok) throw new Error("Download request failed");

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${media.originalFilename || "download"}-watermarked.png`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }

  if (!selectedEvent) {
    return (
      <div className="rounded-lg border border-dashed border-stone-300 bg-stone-50 p-6 text-center text-sm text-slate-600">
        Select an event to view media.
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-panel">
      <div className="flex flex-col gap-1 border-b border-stone-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Media</h2>
          <p className="text-sm text-slate-600">{selectedEvent.name}</p>
        </div>
        <p className="text-sm font-semibold text-slate-700">{mediaItems.length} items</p>
      </div>

      {error && (
        <div className="mt-4 rounded-md border border-coral/30 bg-coral/10 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="mt-4">
        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[0, 1].map((item) => <div key={item} className="h-72 animate-pulse rounded-lg bg-stone-100" />)}
          </div>
        ) : mediaItems.length === 0 ? (
          <div className="flex min-h-52 items-center justify-center rounded-lg border border-dashed border-stone-300 bg-stone-50 px-4 text-center text-sm text-slate-600">
            No media has been uploaded for this event.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {mediaItems.map((media) => (
              <article key={media.id} className="rounded-lg border border-stone-200 bg-white p-3">
                {media.mediaType === "Image" ? (
                  <img
                    src={getDisplayUrl(media.s3Url)}
                    alt={media.originalFilename}
                    className="aspect-video w-full rounded-md object-cover"
                  />
                ) : (
                  <video src={getDisplayUrl(media.s3Url)} controls className="aspect-video w-full rounded-md object-cover">
                    <track kind="captions" />
                  </video>
                )}
                <div className="mt-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold">{media.originalFilename}</h3>
                    <p className="mt-1 text-xs text-slate-500">{media.mediaType}</p>
                  </div>
                  <button 
                    type="button" 
                    onClick={(e) => {
                      e.preventDefault();
                      downloadWatermarked(media).catch((e) => setError(e.message));
                    }} 
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-stone-300 text-slate-700 hover:border-mint hover:text-mint"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                </div>
              </article>
            ))}
            <div ref={loadMoreTriggerRef} className="h-8 md:col-span-2">
              {isLoadingMore && (
                <p className="text-center text-sm text-slate-500">Loading more media...</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default MediaGrid;
