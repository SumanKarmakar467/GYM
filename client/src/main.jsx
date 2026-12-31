import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";
import "./styles/index.css";
import "./styles/animations.css";
import "./styles/components.css";
import "./styles/tokens.css";
import "./components/mobile/mobile.css";

if (import.meta.env.DEV && "serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    registrations.forEach((registration) => registration.unregister());
  });

  if ("caches" in window) {
    caches.keys().then((keys) => {
      keys.forEach((key) => caches.delete(key));
    });
  }
}

if (!["/","/login","/register"].includes(location.pathname)) document.getElementById("public-preview")?.remove();
if(import.meta.env.VITE_ENABLE_RUM==="true" && !navigator.globalPrivacyControl && navigator.doNotTrack!=="1"){
  addEventListener("load",()=>{
    if(localStorage.getItem("gymforge:performance-consent")==="yes")import("./vitals").catch(()=>{});
  },{once:true});
}
const queryClient = new QueryClient({defaultOptions:{queries:{staleTime:10000, retry:1, refetchOnWindowFocus:false}}});

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
        <AuthProvider>
          <App />
          <Toaster
            position="top-right"
            toastOptions={{
              style: {
                background: "#1a1a1a",
                color: "#fff",
                border: "1px solid rgba(249,115,22,0.3)",
                borderRadius: "10px",
                fontSize: "14px"
              },
              success: { iconTheme: { primary: "#f97316", secondary: "#0a0a0a" } },
              error: { iconTheme: { primary: "#ef4444", secondary: "#0a0a0a" } },
              duration: 3500
            }}
          />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);
