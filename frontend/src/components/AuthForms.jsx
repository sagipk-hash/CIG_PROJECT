import { useState } from "react";
import { LogIn, UserPlus } from "lucide-react";
import { apiRequest } from "../api/client";

const ROLES = ["Admin", "Photographer", "Club Member", "Viewer"];

function AuthForms({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "Viewer"
  });
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isRegistering = mode === "register";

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
      const payload = isRegistering
        ? {
            name: form.name,
            email: form.email,
            password: form.password,
            role: form.role
          }
        : {
            email: form.email,
            password: form.password
          };

      const auth = await apiRequest(isRegistering ? "/api/auth/register" : "/api/auth/login", {
        method: "POST",
        body: payload
      });

      onAuth(auth);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="flex flex-1 items-center justify-center py-8">
      <div className="w-full max-w-[440px]">
        <form
          onSubmit={submitForm}
          className="rounded-lg border border-stone-200 bg-white p-6 shadow-panel"
        >
          <div className="mb-6">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-mint">
              Event Media Platform
            </p>
            <h1 className="mt-2 text-2xl font-semibold">{isRegistering ? "Register" : "Login"}</h1>
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-md bg-stone-100 p-1">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`inline-flex items-center justify-center gap-2 rounded px-3 py-2 text-sm font-semibold transition ${
                !isRegistering ? "bg-white text-ink shadow-sm" : "text-slate-600 hover:text-ink"
              }`}
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Login
            </button>
            <button
              type="button"
              onClick={() => setMode("register")}
              className={`inline-flex items-center justify-center gap-2 rounded px-3 py-2 text-sm font-semibold transition ${
                isRegistering ? "bg-white text-ink shadow-sm" : "text-slate-600 hover:text-ink"
              }`}
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Register
            </button>
          </div>

          <div className="mt-6 space-y-4">
            {isRegistering ? (
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Name</span>
                <input
                  name="name"
                  type="text"
                  value={form.name}
                  onChange={updateField}
                  autoComplete="name"
                  className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2 text-sm outline-none ring-mint/20 transition focus:border-mint focus:ring-4"
                />
              </label>
            ) : null}

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Email</span>
              <input
                name="email"
                type="email"
                value={form.email}
                onChange={updateField}
                autoComplete="email"
                className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2 text-sm outline-none ring-mint/20 transition focus:border-mint focus:ring-4"
              />
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Password</span>
              <input
                name="password"
                type="password"
                value={form.password}
                onChange={updateField}
                autoComplete={isRegistering ? "new-password" : "current-password"}
                className="mt-1 w-full rounded-md border border-stone-300 px-3 py-2 text-sm outline-none ring-mint/20 transition focus:border-mint focus:ring-4"
              />
            </label>

            {isRegistering ? (
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Role</span>
                <select
                  name="role"
                  value={form.role}
                  onChange={updateField}
                  className="mt-1 w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm outline-none ring-mint/20 transition focus:border-mint focus:ring-4"
                >
                  {ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>

          {error ? (
            <div className="mt-4 rounded-md border border-coral/30 bg-coral/10 px-3 py-2 text-sm text-red-800">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-md bg-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isRegistering ? (
              <UserPlus className="h-4 w-4" aria-hidden="true" />
            ) : (
              <LogIn className="h-4 w-4" aria-hidden="true" />
            )}
            {isSubmitting ? "Submitting" : isRegistering ? "Create account" : "Login"}
          </button>
        </form>
      </div>
    </section>
  );
}

export default AuthForms;
