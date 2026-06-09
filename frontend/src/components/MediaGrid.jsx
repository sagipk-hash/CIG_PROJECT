import { useEffect, useState } from "react";
import { Download, Heart, MessageSquare, Star } from "lucide-react";
import { apiRequest, API_BASE_URL } from "../api/client";

function MediaGrid({ token, selectedEvent, refreshKey, currentUser }) {
  console.log("[MediaGrid Debug] Component render. currentUser:", currentUser);
  const [mediaItems, setMediaItems] = useState([]);
  const [commentDrafts, setCommentDrafts] = useState({});
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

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
        return;
      }
      setIsLoading(true);
      setError("");
      try {
        const response = await apiRequest(`/api/events/${selectedEvent.id}/media`, { token });
        if (isMounted) setMediaItems(response.media || []);
      } catch (requestError) {
        if (isMounted) setError(requestError.message);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    loadMedia();
    return () => { isMounted = false; };
  }, [selectedEvent, token, refreshKey]);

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

  const [openComments, setOpenComments] = useState({});

  async function toggleLike(media) {
    const wasLiked = media.isLiked || media.likedByCurrentUser;
    try {
      const result = await apiRequest(`/api/media/${media.id}/likes`, {
        method: wasLiked ? "DELETE" : "POST",
        token
      });
      setMediaItems((prev) =>
        prev.map((item) =>
          item.id === media.id
            ? { ...item, isLiked: !wasLiked, likedByCurrentUser: !wasLiked, likeCount: result.likeCount }
            : item
        )
      );
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleFavorite(media) {
    const wasFavorited = media.isFavorited || media.favoritedByCurrentUser;
    try {
      const result = await apiRequest(`/api/media/${media.id}/favorites`, {
        method: wasFavorited ? "DELETE" : "POST",
        token
      });
      setMediaItems((prev) =>
        prev.map((item) =>
          item.id === media.id
            ? { ...item, isFavorited: !wasFavorited, favoritedByCurrentUser: !wasFavorited, favoriteCount: result.favoriteCount }
            : item
        )
      );
    } catch (err) {
      setError(err.message);
    }
  }

  function toggleComments(media) {
    setOpenComments((prev) => ({ ...prev, [media.id]: !prev[media.id] }));
  }

  function openComment(media) {
    toggleComments(media);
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
            {mediaItems.map((media) => {
              console.log("[MediaGrid Debug] Rendering Media Item:", media);
              return (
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
                </div>

                <div className="mt-3 flex items-center gap-2 border-t border-stone-100 pt-3">
                  {/* Like Button */}
                  <button
                    type="button"
                    onClick={() => toggleLike(media)}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold border border-stone-300 transition ${
                      media.isLiked
                        ? "bg-red-50 text-red-600 border-red-200"
                        : "text-slate-600 hover:bg-stone-50"
                    }`}
                    aria-label={media.isLiked ? "Unlike" : "Like"}
                  >
                    <Heart
                      className="h-4 w-4"
                      fill={media.isLiked ? "currentColor" : "none"}
                    />
                    <span>{media.likeCount || 0}</span>
                  </button>

                  {/* Favorite Button */}
                  <button
                    type="button"
                    onClick={() => toggleFavorite(media)}
                    className="inline-flex h-9 items-center justify-center rounded-md border border-stone-300 px-2 text-slate-700 hover:border-mint hover:text-mint"
                    aria-label={media.isFavorited ? "Unfavorite" : "Favorite"}
                  >
                    <span className="text-sm mr-1">
                      {media.isFavorited ? "⭐" : "☆"}
                    </span>
                    <span className="text-xs font-semibold">Fav</span>
                  </button>

                  {/* Comment Button */}
                  <button
                    type="button"
                    onClick={() => openComment(media)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md border border-stone-300 px-2 text-xs font-semibold text-slate-700 hover:border-mint hover:text-mint"
                    aria-label="Toggle comments"
                  >
                    <MessageSquare className="h-4 w-4" />
                    <span>{media.commentCount || 0}</span>
                  </button>

                  {/* Spacer */}
                  <div className="flex-1" />

                  {/* Download Button */}
                  <button 
                    type="button" 
                    onClick={(e) => {
                      e.preventDefault();
                      downloadWatermarked(media).catch((e) => setError(e.message));
                    }} 
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-stone-300 text-slate-700 hover:border-mint hover:text-mint"
                    aria-label="Download watermarked"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                </div>
              </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default MediaGrid;