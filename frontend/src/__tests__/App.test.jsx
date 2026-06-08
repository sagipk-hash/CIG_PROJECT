import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";
import { AUTH_STORAGE_KEY } from "../api/client";

function okJson(payload) {
  return Promise.resolve({
    ok: true,
    json: async () => payload
  });
}

describe("Phase 1 React app", () => {
  test("registers a user with the selected role and stores the authenticated session", async () => {
    const user = userEvent.setup();
    global.fetch.mockImplementation((url) => {
      if (url === "http://localhost:4000/api/auth/register") {
        return okJson({
          token: "viewer-token",
          user: {
            id: "viewer-id",
            name: "Vera Viewer",
            email: "vera@example.com",
            role: "Viewer"
          }
        });
      }

      if (String(url).includes("/api/events")) {
        return okJson({ events: [] });
      }

      return okJson({ media: [] });
    });

    render(<App />);

    await user.click(screen.getByRole("button", { name: /register/i }));
    await user.type(screen.getByLabelText(/name/i), "Vera Viewer");
    await user.type(screen.getByLabelText(/email/i), "vera@example.com");
    await user.type(screen.getByLabelText(/password/i), "Str0ngPass!");
    await user.selectOptions(screen.getByLabelText(/role/i), "Viewer");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY)).user.role).toBe("Viewer");
    });

    expect(global.fetch).toHaveBeenCalledWith(
      "http://localhost:4000/api/auth/register",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          name: "Vera Viewer",
          email: "vera@example.com",
          password: "Str0ngPass!",
          role: "Viewer"
        })
      })
    );
  });

  test("fetches dashboard events with sorting query parameters and exposes create form to Admins", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({
        token: "admin-token",
        user: {
          id: "admin-id",
          name: "Ada Admin",
          email: "admin@example.com",
          role: "Admin"
        }
      })
    );

    global.fetch.mockImplementation((url) => {
      if (String(url).includes("/api/events?")) {
        return okJson({
          events: [
            {
              id: "event-1",
              name: "Open Gallery Night",
              description: "A public gallery album.",
              category: "Gallery",
              date: "2026-07-10T15:00:00.000Z",
              visibility: "Public",
              creatorId: "admin-id"
            }
          ]
        });
      }

      return okJson({ media: [] });
    });

    render(<App />);

    expect(
      await screen.findByRole("heading", { name: "Open Gallery Night" })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/event name/i)).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith(
      "http://localhost:4000/api/events?sortBy=date&sortOrder=asc",
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer admin-token" })
      })
    );

    await user.selectOptions(screen.getByLabelText(/sort by/i), "name");

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        "http://localhost:4000/api/events?sortBy=name&sortOrder=asc",
        expect.any(Object)
      );
    });
  });

  test("hides the create-event form from Viewers", async () => {
    localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({
        token: "viewer-token",
        user: {
          id: "viewer-id",
          name: "Vera Viewer",
          email: "vera@example.com",
          role: "Viewer"
        }
      })
    );

    global.fetch.mockImplementation((url) => {
      if (String(url).includes("/api/events?")) {
        return okJson({ events: [] });
      }

      return okJson({ media: [] });
    });

    render(<App />);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        "http://localhost:4000/api/events?sortBy=date&sortOrder=asc",
        expect.any(Object)
      );
    });

    expect(screen.queryByLabelText(/event name/i)).not.toBeInTheDocument();
  });
});
