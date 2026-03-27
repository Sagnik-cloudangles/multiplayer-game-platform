import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./auth";

export function ProtectedRoute(props: { children: React.ReactElement }) {
  const auth = useAuth();
  const loc = useLocation();

  if (!auth.isAuthenticated) {
    return <Navigate to="/auth" replace state={{ from: loc.pathname + loc.search }} />;
  }

  return props.children;
}

