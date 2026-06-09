import { useState } from "react";
import { Search } from "lucide-react";
import { apiRequest } from "../api/client";

function AdvancedSearchBar({ token }) {
  const [query, setQuery] = useState("");
  const [eventName, setEventName] = useState("");
  const [userName, setUserName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [selectedTags, setSelectedTags] = useState([]);
  const [photosOfMe, setPhotosOfMe] = useState(false);
  const [results, setResults] = useState([]);
  const [error, setError] = useState("");
  const [isSearching, setIsSearching] = useState(false);

  const handleAddTag = (e) => {
    if (e) e.preventDefault();
    const trimmed = tagInput.trim();
    if (trimmed && !selectedTags.includes(trimmed)) {
      setSelectedTags([...selectedTags, trimmed]);
      setTagInput("");
    }
  };

  const handleRemoveTag = (tagToRemove) => {
    setSelectedTags(selectedTags.filter((t) => t !== tagToRemove));
  };

  const handleReset = () => {
    setQuery("");
    setEventName("");
    setUserName("");
    setStartDate("");
    setEndDate("");
    setSelectedTags([]);
    setTagInput("");
    setPhotosOfMe(false);
    setResults([]);
  };

  async function searchMedia(event) {
    if (event) event.preventDefault();
    setError("");
    setIsSearching(true);

    try {
      const params = new URLSearchParams();

      if (query.trim()) {
        params.set("q", query.trim());
      }
      if (eventName.trim()) {
        params.set("event_name", eventName.trim());
      }
      if (userName.trim()) {
        params.set("user_name", userName.trim());
      }
      if (startDate) {
        params.set("start_date", startDate);
      }
      if (endDate) {
        params.set("end_date", endDate);
      }
      if (photosOfMe) {
        params.set("photosOfMe", "true");
      }
      if (selectedTags.length > 0) {
        selectedTags.forEach((t) => params.append("tags", t));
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
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
          {/* Keyword Search */}
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Keywords (Filename / Description)
            </span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="e.g. beach"
              className="mt-1 h-10 w-full rounded-md border border-stone-300 px-3 text-sm outline-none ring-mint/20 transition focus:border-mint focus:ring-4"
            />
          </label>

          {/* Event Name */}
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Event Name
            </span>
            <input
              value={eventName}
              onChange={(event) => setEventName(event.target.value)}
              placeholder="e.g. Summer Party"
              className="mt-1 h-10 w-full rounded-md border border-stone-300 px-3 text-sm outline-none ring-mint/20 transition focus:border-mint focus:ring-4"
            />
          </label>

          {/* Uploader Name */}
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Uploader Name
            </span>
            <input
              value={userName}
              onChange={(event) => setUserName(event.target.value)}
              placeholder="e.g. Alice"
              className="mt-1 h-10 w-full rounded-md border border-stone-300 px-3 text-sm outline-none ring-mint/20 transition focus:border-mint focus:ring-4"
            />
          </label>

          {/* Start Date */}
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Start Date
            </span>
            <input
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              className="mt-1 h-10 w-full rounded-md border border-stone-300 px-3 text-sm outline-none ring-mint/20 transition focus:border-mint focus:ring-4"
            />
          </label>

          {/* End Date */}
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              End Date
            </span>
            <input
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              className="mt-1 h-10 w-full rounded-md border border-stone-300 px-3 text-sm outline-none ring-mint/20 transition focus:border-mint focus:ring-4"
            />
          </label>

          {/* Multi-Tag Input */}
          <div className="block">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Filter by Tags
            </span>
            <div className="mt-1 flex gap-2">
              <input
                value={tagInput}
                onChange={(event) => setTagInput(event.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                placeholder="Type tag and press Enter"
                className="h-10 flex-1 rounded-md border border-stone-300 px-3 text-sm outline-none ring-mint/20 transition focus:border-mint focus:ring-4"
              />
              <button
                type="button"
                onClick={handleAddTag}
                className="h-10 rounded-md bg-stone-100 border border-stone-300 px-3 text-xs font-semibold text-slate-700 hover:bg-stone-200"
              >
                Add
              </button>
            </div>
            {/* Tag Pills Container */}
            {selectedTags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {selectedTags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 rounded-full bg-mint/10 border border-mint/20 px-2 py-0.5 text-xs font-medium text-mint"
                  >
                    {t}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(t)}
                      className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full hover:bg-mint/25 text-mint"
                    >
                      &times;
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Submit & Extra Controls */}
        <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-4">
          <label className="inline-flex h-10 items-center gap-2 rounded-md border border-stone-300 px-3 text-sm font-semibold text-slate-700 cursor-pointer hover:bg-stone-50 select-none">
            <input
              type="checkbox"
              checked={photosOfMe}
              onChange={(event) => setPhotosOfMe(event.target.checked)}
              className="h-4 w-4 accent-mint"
            />
            Photos of Me
          </label>

          <div className="flex gap-2">
            {/* Reset Button */}
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex h-10 items-center justify-center rounded-md border border-stone-300 px-4 text-sm font-semibold text-slate-700 hover:bg-stone-50"
            >
              Reset
            </button>
            <button
              type="submit"
              disabled={isSearching}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-ink px-4 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              {isSearching ? "Searching..." : "Search"}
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
