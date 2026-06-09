import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownAZ,
  ArrowUpDown,
  CalendarDays,
  Globe2,
  Lock,
  LogOut,
  RefreshCw
} from "lucide-react";
import { apiRequest } from "../api/client";
import CreateEventForm from "./CreateEventForm";
import UploadDropzone from "./UploadDropzone";
import MediaGrid from "./MediaGrid";
import ProfileSelfieSection from "./ProfileSelfieSection";
import PhotosOfMeGallery from "./PhotosOfMeGallery";
import AdvancedSearchBar from "./AdvancedSearchBar";
import useSocketNotifications from "../hooks/useSocketNotifications";

const CREATOR_ROLES = ["Admin", "Photographer"];

const NOTIFICATION_VERBS = {
  like: "liked",
  comment: "commented on"
};

function formatDate(value) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
}

function EventDashboard({ auth, onLogout, onUserUpdate }) {
  const [events, setEvents] = useState([]);
  const [sortBy, setSortBy] = useState("date");
  const [sortOrder, setSortOrder] = useState("asc");
  const [refreshKey, setRefreshKey] = useState(0);
  const [mediaRefreshKey, setMediaRefreshKey] = useState(0);
  const [selectedEventId, setSelectedEventId] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const notifications = useSocketNotifications(auth.token);
  const canCreateEvents = CREATOR_ROLES.includes(auth.user.role);

  const eventCountLabel = useMemo(() => {
    if (events.length === 1) {
      return "1 event";
    }

    return `${events.length} events`;
  }, [events.length]);

  const selectedEvent = useMemo(
    () => events.find((event) => event.id === selectedEventId) || null,
    [events, selectedEventId]
  );

  useEffect(() => {
    let isMounted = true;

    async function loadEvents() {
      setIsLoading(true);
      setError("");

      try {
        const params = new URLSearchParams({ sortBy, sortOrder });
        const response = await apiRequest(`/api/events?${params.toString()}`, {
          token: auth.token
        });

        if (isMounted) {
          setEvents(response.events);
          setSelectedEventId((currentEventId) => {
            if (currentEventId && response.events.some((event) => event.id === currentEventId)) {
              return currentEventId;
            }

            return response.events[0] ? response.events[0].id : "";
          });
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

    loadEvents();

    return () => {
      isMounted = false;
    };
  }, [auth.token, sortBy, sortOrder, refreshKey]);

  function refreshEvents() {
    setRefreshKey((currentKey) => currentKey + 1);
  }

  function refreshMedia() {
    setMediaRefreshKey((currentKey) => currentKey + 1);
  }

  return (
    <section className="flex flex-1 flex-col gap-6">
      <header className="rounded-lg border border-stone-200 bg-white px-4 py-4 shadow-panel sm:px-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-mint">
              Event Dashboard
            </p>
            <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">Event-wise Albums</h1>
            <p className="mt-2 text-sm text-slate-600">
              Signed in as {auth.user.name} - {auth.user.role}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={refreshEvents}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-stone-300 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:border-mint hover:text-mint"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-ink px-3 text-sm font-semibold text-white transition hover:bg-slate-700"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <aside className="space-y-4">
          <ProfileSelfieSection
            token={auth.token}
            user={auth.user}
            onProfileUpdated={(updatedUser) => {
              onUserUpdate(updatedUser);
              refreshMedia();
            }}
          />
          <PhotosOfMeGallery token={auth.token} refreshKey={mediaRefreshKey} />
          {canCreateEvents ? (
            <>
              <CreateEventForm token={auth.token} onCreated={refreshEvents} />
              <UploadDropzone
                token={auth.token}
                selectedEvent={selectedEvent}
                onUploaded={refreshMedia}
              />
            </>
          ) : (
            <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-panel">
              <h2 className="text-lg font-semibold">Event Access</h2>
              <dl className="mt-3 grid gap-2 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="font-medium text-slate-600">Role</dt>
                  <dd className="font-semibold text-ink">{auth.user.role}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="font-medium text-slate-600">Events</dt>
                  <dd className="font-semibold text-ink">{eventCountLabel}</dd>
                </div>
              </dl>
            </div>
          )}
          {notifications.length > 0 ? (
            <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-panel">
              <h2 className="text-lg font-semibold">Notifications</h2>
              <div className="mt-3 space-y-2">
                {notifications.map((notification) => (
                  <div
                    key={`${notification.interactionType}-${notification.mediaId}-${notification.createdAt}`}
                    className="rounded-md bg-stone-50 px-3 py-2 text-sm text-slate-700"
                  >
                    {notification.actorName}{" "}
                    {NOTIFICATION_VERBS[notification.interactionType] || "updated"} media in{" "}
                    {notification.eventName}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </aside>

        <div className="space-y-6">
          <AdvancedSearchBar token={auth.token} />
          <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-panel">
          <div className="flex flex-col gap-3 border-b border-stone-200 pb-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <h2 className="text-lg font-semibold">Events</h2>
              <p className="mt-1 text-sm text-slate-600">{eventCountLabel}</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Sort by
                </span>
                <select
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-stone-300 bg-white px-3 text-sm outline-none ring-mint/20 transition focus:border-mint focus:ring-4"
                >
                  <option value="date">Date</option>
                  <option value="name">Event Name</option>
                  <option value="category">Category</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Order
                </span>
                <select
                  value={sortOrder}
                  onChange={(event) => setSortOrder(event.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-stone-300 bg-white px-3 text-sm outline-none ring-mint/20 transition focus:border-mint focus:ring-4"
                >
                  <option value="asc">Ascending</option>
                  <option value="desc">Descending</option>
                </select>
              </label>

              <div className="flex items-end">
                <div className="inline-flex h-10 items-center gap-2 rounded-md border border-stone-300 px-3 text-sm font-semibold text-slate-700">
                  <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
                  Active
                </div>
              </div>
            </div>
          </div>

          {error ? (
            <div className="mt-4 rounded-md border border-coral/30 bg-coral/10 px-3 py-2 text-sm text-red-800">
              {error}
            </div>
          ) : null}

          <div className="mt-4 min-h-[280px]">
            {isLoading ? (
              <div className="grid gap-3">
                {[0, 1, 2].map((item) => (
                  <div key={item} className="h-28 animate-pulse rounded-lg bg-stone-100" />
                ))}
              </div>
            ) : events.length === 0 ? (
              <div className="flex min-h-[280px] items-center justify-center rounded-lg border border-dashed border-stone-300 bg-stone-50 px-4 text-center text-sm text-slate-600">
                No events match the current access scope.
              </div>
            ) : (
              <div className="grid gap-3">
                {events.map((event) => (
                  <article
                    key={event.id}
                    className={`rounded-lg border bg-white p-4 transition ${
                      selectedEventId === event.id
                        ? "border-mint ring-4 ring-mint/10"
                        : "border-stone-200 hover:border-mint/50"
                    }`}
                  >
                    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-semibold">{event.name}</h3>
                          <span className="inline-flex items-center gap-1 rounded bg-stone-100 px-2 py-1 text-xs font-semibold text-slate-700">
                            <ArrowDownAZ className="h-3.5 w-3.5" aria-hidden="true" />
                            {event.category}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold ${
                              event.visibility === "Public"
                                ? "bg-mint/10 text-mint"
                                : "bg-coral/10 text-red-800"
                            }`}
                          >
                            {event.visibility === "Public" ? (
                              <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {event.visibility}
                          </span>
                        </div>
                        <p className="mt-2 text-sm leading-6 text-slate-600">{event.description}</p>
                      </div>

                      <div className="inline-flex shrink-0 items-center gap-2 rounded-md border border-stone-200 px-3 py-2 text-sm font-semibold text-slate-700">
                        <CalendarDays className="h-4 w-4 text-mint" aria-hidden="true" />
                        {formatDate(event.date)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedEventId(event.id)}
                      className="mt-3 inline-flex h-9 items-center justify-center rounded-md border border-stone-300 px-3 text-sm font-semibold text-slate-700 transition hover:border-mint hover:text-mint"
                    >
                      Select Event
                    </button>
                  </article>
                ))}
              </div>
            )}
          </div>
          </div>
          <MediaGrid token={auth.token} selectedEvent={selectedEvent} refreshKey={mediaRefreshKey} />
        </div>
      </div>
    </section>
  );
}

export default EventDashboard;
