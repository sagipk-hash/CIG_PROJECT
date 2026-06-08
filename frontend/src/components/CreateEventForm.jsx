import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { apiRequest } from "../api/client";

function getDefaultLocalDateTime() {
  const nextDay = new Date(Date.now() + 24 * 60 * 60 * 1000);
  nextDay.setSeconds(0, 0);
  return nextDay.toISOString().slice(0, 16);
}

function CreateEventForm({ token, onCreated }) {
  const defaultDate = useMemo(() => getDefaultLocalDateTime(), []);
  const [form, setForm] = useState({
    name: "",
    description: "",
    category: "",
    date: defaultDate,
    visibility: "Public"
  });
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function updateField(event) {
    setForm((currentForm) => ({
      ...currentForm,
      [event.target.name]: event.target.value
    }));
  }

  async function submitForm(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const eventDate = new Date(form.date);

      if (Number.isNaN(eventDate.getTime())) {
        throw new Error("date must be a valid ISO-8601 date string");
      }

      await apiRequest("/api/events", {
        method: "POST",
        token,
        body: {
          name: form.name,
          description: form.description,
          category: form.category,
          date: eventDate.toISOString(),
          visibility: form.visibility
        }
      });

      setForm({
        name: "",
        description: "",
        category: "",
        date: getDefaultLocalDateTime(),
        visibility: "Public"
      });
      onCreated();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={submitForm} className="rounded-lg border border-stone-200 bg-white p-4 shadow-panel">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Create Event</h2>
        <span className="rounded bg-mint/10 px-2 py-1 text-xs font-semibold text-mint">
          Album container
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="text-sm font-medium text-slate-700">Event name</span>
          <input
            name="name"
            value={form.name}
            onChange={updateField}
            className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2 text-sm outline-none ring-mint/20 transition focus:border-mint focus:ring-4"
          />
        </label>

        <label className="block sm:col-span-2">
          <span className="text-sm font-medium text-slate-700">Description</span>
          <textarea
            name="description"
            value={form.description}
            onChange={updateField}
            rows={3}
            className="mt-1 w-full resize-none rounded-md border border-stone-300 px-3 py-2 text-sm outline-none ring-mint/20 transition focus:border-mint focus:ring-4"
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium text-slate-700">Category</span>
          <input
            name="category"
            value={form.category}
            onChange={updateField}
            className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2 text-sm outline-none ring-mint/20 transition focus:border-mint focus:ring-4"
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium text-slate-700">Date</span>
          <input
            name="date"
            type="datetime-local"
            value={form.date}
            onChange={updateField}
            className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2 text-sm outline-none ring-mint/20 transition focus:border-mint focus:ring-4"
          />
        </label>

        <label className="block sm:col-span-2">
          <span className="text-sm font-medium text-slate-700">Visibility</span>
          <select
            name="visibility"
            value={form.visibility}
            onChange={updateField}
            className="mt-1 w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm outline-none ring-mint/20 transition focus:border-mint focus:ring-4"
          >
            <option value="Public">Public</option>
            <option value="Private">Private</option>
          </select>
        </label>
      </div>

      {error ? (
        <div className="mt-4 rounded-md border border-coral/30 bg-coral/10 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={isSubmitting}
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-md bg-mint px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        {isSubmitting ? "Creating" : "Create Event"}
      </button>
    </form>
  );
}

export default CreateEventForm;
