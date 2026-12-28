import { getPostAuthRoute } from "../utils/authRoute";
import { Navigate, useLocation } from "react-router-dom";
import useAuth from "../hooks/useAuth";

const ProtectedRoute = ({ children, role = "customer" }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center text-lg text-textSecondary">
        Loading your training vault...
      </div>
    );
  }

  if (!user) {
    sessionStorage.setItem("redirected", "1");
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (user.role !== role || (role === "customer" && !user.isOnboarded && location.pathname !== "/onboarding"))
    return <Navigate to={getPostAuthRoute(user)} replace />;
  return children;
};

export default ProtectedRoute;
