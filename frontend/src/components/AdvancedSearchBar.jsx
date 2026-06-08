import { useState } from "react";
import { Search } from "lucide-react";
import { apiRequest } from "../api/client";

function AdvancedSearchBar({ token }) {
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("");
  const [photosOfMe, setPhotosOfMe] = useState(false);
  const [results, setResults] = useState([]);
  const [error, setError] = useState("");
  const [isSearching, setIsSearching] = useState(false);

  async function searchMedia(event) {
    event.preventDefault();
    setError("");
    setIsSearching(true);

    try {
      const params = new URLSearchParams();

      if (query.trim()) {
        params.set("q", query.trim());
      }

      if (tag.trim()) {
        params.set("tag", tag.trim());
      }

      if (photosOfMe) {
        params.set("photosOfMe", "true");
      }

      const response = await apiRequest(`/api/search/media?${params.toString()}`, {
        token
      });

      setResults(response.media || []);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSearching(false);
    }
  }

  return (
    <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-panel">
      <form onSubmit={searchMedia}>
        <div className="grid gap-3 md:grid-cols-[1fr_180px_auto]">
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Search media
            </span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="mt-1 h-10 w-full rounded-md border border-stone-300 px-3 text-sm outline-none ring-mint/20 transition focus:border-mint focus:ring-4"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Tag
            </span>
            <input
              value={tag}
              onChange={(event) => setTag(event.target.value)}
              className="mt-1 h-10 w-full rounded-md border border-stone-300 px-3 text-sm outline-none ring-mint/20 transition focus:border-mint focus:ring-4"
            />
          </label>

          <div className="flex items-end gap-3">
            <label className="inline-flex h-10 items-center gap-2 rounded-md border border-stone-300 px-3 text-sm font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={photosOfMe}
                onChange={(event) => setPhotosOfMe(event.target.checked)}
                className="h-4 w-4 accent-mint"
              />
              Me
            </label>
            <button
              type="submit"
              disabled={isSearching}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-ink px-4 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              Search
            </button>
          </div>
        </div>
      </form>

      {error ? (
        <div className="mt-4 rounded-md border border-coral/30 bg-coral/10 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      {results.length > 0 ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((media) => (
            <article key={media.id} className="min-w-0 rounded-lg border border-stone-200 p-3">
              {media.mediaType === "Image" ? (
                <img
                  src={media.s3Url}
                  alt={media.originalFilename}
                  className="aspect-video w-full rounded-md object-cover"
                />
              ) : (
                <video src={media.s3Url} controls className="aspect-video w-full rounded-md object-cover">
                  <track kind="captions" />
                </video>
              )}
              <h3 className="mt-2 truncate text-sm font-semibold">{media.originalFilename}</h3>
              <p className="truncate text-xs text-slate-500">{media.eventName}</p>
            </article>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default AdvancedSearchBar;
