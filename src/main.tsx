import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/ibm-plex-mono/latin-600.css";
import "@fontsource/newsreader/latin-500.css";
import "./styles.css";

import { StrictMode, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Join } from "./student/Join";
import { Session } from "./student/Session";

const Login = lazy(() => import("./admin/Login"));
const Sessions = lazy(() => import("./admin/Sessions"));
const Control = lazy(() => import("./admin/Control"));
const Projector = lazy(() => import("./admin/Projector"));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Suspense fallback={<div className="page-loading" aria-busy="true" />}>
        <Routes>
          <Route path="/" element={<Join />} />
          <Route path="/j/:code" element={<Join />} />
          <Route path="/session" element={<Session />} />
          <Route path="/admin/login" element={<Login />} />
          <Route path="/admin" element={<Sessions />} />
          <Route path="/admin/s/:id" element={<Control />} />
          <Route path="/admin/s/:id/screen" element={<Projector />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </StrictMode>,
);
