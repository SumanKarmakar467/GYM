
import GlobalBackground from "./components/three/GlobalBackground";
import { Suspense, lazy, useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import ErrorBoundary from "./components/ErrorBoundary";
import "./hooks/usePWAInstall";
import PageLoader from "./components/PageLoader";
import PageTransition from "./components/PageTransition";
import PWAUpdatePrompt from "./components/PWAUpdatePrompt";
import ProtectedRoute from "./components/ProtectedRoute";

const Verify = lazy(() => import("./pages/Verify"));
const Recovery = lazy(() => import("./pages/Recovery"));
const Workspace = lazy(() => import("./pages/Workspace"));
const Setup = lazy(() => import("./pages/public/Setup"));
const Goals = lazy(() => import("./pages/GoalTrackerPage"));
const LandingPage = lazy(() => import("./pages/LandingPage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const RegisterPage = lazy(() => import("./pages/RegisterPage"));
const OnboardingPage = lazy(() => import("./pages/OnboardingPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const WorkoutDetailPage = lazy(() => import("./pages/WorkoutDetailPage"));
const TodoListPage = lazy(() => import("./pages/TodoListPage"));
const DietPage = lazy(() => import("./pages/DietPage"));
const WallpaperPage = lazy(() => import("./pages/WallpaperPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));

function Connectivity(){
  const [offline,set]=useState(!navigator.onLine);
  useEffect(()=>{
    const update=()=>set(!navigator.onLine);
    window.addEventListener("online",update);
    window.addEventListener("offline",update);
    return ()=>{window.removeEventListener("online",update);window.removeEventListener("offline",update)};
  },[]);
  return offline?<div role="status" className="gf-offline">Offline. Reconnect before saving changes.</div>:null;
}
const App = () => {
  const location = useLocation();

  return (
    <ErrorBoundary>
      <GlobalBackground />

      <Connectivity/><PWAUpdatePrompt />
      <PageTransition>
        <Suspense fallback={<PageLoader />}>
          <Routes location={location}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/verify" element={<Verify />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route path="/forgot-password" element={<Recovery />} />
            <Route path="/reset-password" element={<Recovery />} />
            <Route path="/setup" element={<Setup />} />
            <Route
              path="/onboarding"
              element={
                <ProtectedRoute>
                  <OnboardingPage />
                </ProtectedRoute>
              }
            />
            {["customer", "trainer", "owner"].map((role) => (
              <Route
                key={role}
                path={"/" + role + "/*"}
                element={
                  <ProtectedRoute role={role}>
                    <Workspace
                      role={role}
                      legacy={{
                        dashboard: DashboardPage,
                        workouts: WorkoutDetailPage,
                        todos: TodoListPage,
                        goals: Goals,
                        diet: DietPage,
                        wallpaper: WallpaperPage,
                        profile: ProfilePage,
                      }}
                    />
                  </ProtectedRoute>
                }
              />
            ))}
            {Object.entries({
              admin: "owner/dashboard",
              dashboard: "customer/dashboard",
              workout: "customer/workouts",
              plan: "customer/workouts",
              tracker: "customer/todos",
              todos: "customer/todos",
              profile: "customer/profile",
              diet: "customer/diet",
              wallpaper: "customer/wallpaper",
              goals: "customer/goals",
            }).map(([path, to]) => (
              <Route key={path} path={"/" + path} element={<Navigate replace to={"/" + to} />} />
            ))}
            <Route path="/workout/:week/:day" element={<Navigate replace to="/customer/workouts" />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </PageTransition>
    </ErrorBoundary>
  );
};

export default App;
