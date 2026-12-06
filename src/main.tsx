import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "@/i18n";
import "./index.css";
import "@/firebase";
import App from "./App.tsx";
import { AuthProvider } from "@/auth/AuthContext";
import { DeferredPostHog } from "@/components/DeferredPostHog";

import { guardAgainstStuckBody } from "@/lib/unstick-body";

guardAgainstStuckBody();

const queryClient = new QueryClient();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <DeferredPostHog />
          <App />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
