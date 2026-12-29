import { useQueryClient } from "@tanstack/react-query";
import { createContext, useRef, useEffect, useMemo, useState } from "react";
import api, { registerUnauthorizedHandler } from "../api/api";
const firebase = () => import("../lib/firebase");

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [unavailable, setUnavailable] = useState(false);
  const [user, updateUser] = useState(null);
  const queryClient = useQueryClient();
  const setUser = (next) => {
    if (typeof next === "function") return updateUser(next);
    if (next?.id) api.defaults.headers.common["X-GymForge-User"] = next.id;
    else delete api.defaults.headers.common["X-GymForge-User"];
    if (!next || user?.id !== next?.id) {
      if(user?.id && !next)sessionStorage.removeItem("plan-job:"+user.id);
      queryClient.clear();
      if (window.caches)
        for (const key of ["auth-cache", "workout-cache", "todos-cache"])
          caches.delete(key).catch(() => {});
    }
    updateUser(next);
  };
  const [deadline, setDeadline] = useState(null);
  useEffect(() => {
    if (!user || !deadline) return;
    const timer = setTimeout(
      () => {
        setUser(null);
        window.location.replace("/login");
      },
      Math.max(0, Date.parse(deadline) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [user, deadline]);
  const completeLogin = (data) => {
    setDeadline(data.expiresAt);
    setUser(data.user);
    broadcast();
  };
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    const { data } = await queryClient.fetchQuery({queryKey:["auth","me"],staleTime:0,gcTime:0,retry:false,queryFn:({signal})=>api.get("/auth/me",{skipAuthRedirect:true,signal})});
    setDeadline(data.expiresAt);
    setUser(data.user);
    return data.user;
  };

  const exchangeFirebaseSession = async (firebaseUser, requestedRole) => {
    const idToken = await firebaseUser.getIdToken();
    const { data } = await api.post("/auth/firebase", {
      idToken,
      requestedRole,
    });
    return data;
  };

  const register = async ({
    name,
    email,
    password,
    mobile,
  }) => {
    const { data } = await api.post("/auth/register", {
      name,
      email,
      password,
      mobile,
    });
    return data;
  };

  const login = async ({ email, password, requestedRole }) => {
    const { data } = await api.post("/auth/login", {
      email,
      password,
      requestedRole,
    });
    return data;
  };

  const loginDemo = async () => {
    const { data } = await api.post("/auth/demo");
    return data;
  };

  const loginWithGoogle = async (requestedRole) => {
    const { auth, googleProvider, signInWithPopup, updateProfile } =
      await firebase();
    if (!auth) throw Error("Google sign-in is not configured");
    const credential = await signInWithPopup(auth, googleProvider);
    if (credential.user?.displayName) {
      try {
        await updateProfile(credential.user, {
          displayName: credential.user.displayName,
        });
      } catch {
        // Ignore profile sync failure because backend session exchange is the source of truth.
      }
    }
    return exchangeFirebaseSession(credential.user, requestedRole);
  };

  const channel = useRef(null);
  const broadcast = () => channel.current?.postMessage("session changed");
  useEffect(() => {
    if (!window.BroadcastChannel) return;
    const bus = new BroadcastChannel("gymforge-auth");
    channel.current = bus;
    bus.onmessage = () => {
      queryClient.clear();
      window.location.replace("/login");
    };
    return () => {
      channel.current = null;
      bus.close();
    };
  }, [queryClient]);
  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // Local session cleanup still has to happen if the API is unavailable.
    }

    try {
      const { auth, signOut } = await firebase();
      if (auth) await signOut(auth);
    } catch {
      // Firebase may already be signed out; server cookies are the primary session.
    } finally {
      localStorage.removeItem("token");
      broadcast();
      setUser(null);
    }
  };

  useEffect(() => {
    registerUnauthorizedHandler(async () => {
      try {
        const { auth, signOut } = await firebase();
        if (auth) await signOut(auth);
      } catch {
        // Ignore because server-side session handling is primary.
      }
      setUser(null);
    });

    return () => {
      registerUnauthorizedHandler(null);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const publicPaths = new Set([
      "/",
      "/login",
      "/register",
      "/verify",
      "/setup",
      "/forgot-password",
      "/reset-password",
    ]);

    const bootstrap = async () => {
      if (publicPaths.has(window.location.pathname)) {
        setUser(null);
        setLoading(false);
        return;
      }

      try {
        await refreshUser();
      } catch (err) {
        if (err.response?.status === 503 || !err.response) {
          setUnavailable(true);
          return;
        }
        try {
          await api.post("/auth/refresh", null, { skipAuthRedirect: true });
          await refreshUser();
        } catch (err) {
          if (err.response?.status === 503 || !err.response)
            setUnavailable(true);
          setUser(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    bootstrap();

    return () => {
      active = false;
    };
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      completeLogin,
      register,
      login,
      loginDemo,
      loginWithGoogle,
      logout,
      refreshUser,
      setUser,
    }),
    [user, loading],
  );

  if (unavailable)
    return (
      <main className="p-10" role="alert">
        Database unavailable.{" "}
        <button onClick={() => window.location.reload()}>Retry</button>
      </main>
    );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
