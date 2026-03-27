import React from "react";
import { Link, Route, Routes } from "react-router-dom";
import { LandingPage } from "./pages/LandingPage";
import { HomePage } from "./pages/HomePage";
import { LobbyPage } from "./pages/LobbyPage";
import { LeaderboardPage } from "./pages/LeaderboardPage";
import { AuthPage } from "./pages/AuthPage";
import { AboutPage } from "./pages/AboutPage";
import { ProtectedRoute } from "./ProtectedRoute";
import { useAuth } from "./auth";

export function App() {
  const auth = useAuth();

  return (
    <div className="container">
      <header className="appHeader" style={{ marginBottom: 16 }}>
        <div className="row">
          <strong>Game Platform</strong>
          <span className="muted" style={{ marginLeft: 12 }}>
            (multiplayer migration)
          </span>
        </div>
        <nav className="appNav" aria-label="Primary">
          <Link to="/">Home</Link>
          <Link to="/about">About</Link>
          <Link to="/leaderboard">Leaderboard</Link>
          <Link to="/auth">Account</Link>
          <Link to="/play">Play</Link>
          {auth.isAuthenticated ? (
            <button className="ghost" onClick={auth.logout} style={{ padding: "6px 10px" }}>
              Logout
            </button>
          ) : null}
        </nav>
      </header>

      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route
          path="/play"
          element={
            <ProtectedRoute>
              <HomePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/lobby/:lobbyId"
          element={
            <ProtectedRoute>
              <LobbyPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/leaderboard"
          element={
            <ProtectedRoute>
              <LeaderboardPage />
            </ProtectedRoute>
          }
        />
        <Route path="/auth" element={<AuthPage />} />
      </Routes>
    </div>
  );
}
