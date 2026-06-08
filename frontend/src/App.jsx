import { useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import AuthForms from "./components/AuthForms";
import EventDashboard from "./components/EventDashboard";
import ProtectedRoute from "./components/ProtectedRoute";
import { clearStoredAuth, readStoredAuth, storeAuth } from "./api/client";

function App() {
  const [auth, setAuth] = useState(() => readStoredAuth());

  function handleAuth(nextAuth) {
    storeAuth(nextAuth);
    setAuth(nextAuth);
  }

  function handleLogout() {
    clearStoredAuth();
    setAuth(null);
  }

  function handleUserUpdate(user) {
    setAuth((currentAuth) => {
      if (!currentAuth) {
        return currentAuth;
      }

      const nextAuth = {
        ...currentAuth,
        user: {
          ...currentAuth.user,
          ...user
        }
      };

      storeAuth(nextAuth);
      return nextAuth;
    });
  }

  return (
    <BrowserRouter>
      <main className="min-h-screen bg-linen text-ink">
        <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-4 py-6 sm:px-6 lg:px-8">
          {!auth ? (
            <AuthForms onAuth={handleAuth} />
          ) : (
            <Routes>
              <Route
                path="/admin"
                element={
                  <ProtectedRoute auth={auth} allowedRoles={["Admin"]}>
                    <EventDashboard auth={auth} onLogout={handleLogout} onUserUpdate={handleUserUpdate} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/photographer"
                element={
                  <ProtectedRoute auth={auth} allowedRoles={["Photographer"]}>
                    <EventDashboard auth={auth} onLogout={handleLogout} onUserUpdate={handleUserUpdate} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/member"
                element={
                  <ProtectedRoute auth={auth} allowedRoles={["Club Member"]}>
                    <EventDashboard auth={auth} onLogout={handleLogout} onUserUpdate={handleUserUpdate} />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/"
                element={
                  <EventDashboard auth={auth} onLogout={handleLogout} onUserUpdate={handleUserUpdate} />
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          )}
        </div>
      </main>
    </BrowserRouter>
  );
}

export default App;
