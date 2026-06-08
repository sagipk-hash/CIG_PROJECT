import { Navigate } from "react-router-dom";

function ProtectedRoute({ auth, allowedRoles, children }) {
  if (!auth) {
    return <Navigate to="/" replace />;
  }

  if (!allowedRoles.includes(auth.user.role)) {
    return <Navigate to="/" replace />;
  }

  return children;
}

export default ProtectedRoute;
