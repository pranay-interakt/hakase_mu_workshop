import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "../api/client";
import type { Admin } from "../api/types";

/** The signed-in instructor, or a trip to the sign-in page. */
export function useAdmin(): Admin | null {
  const navigate = useNavigate();
  const [admin, setAdmin] = useState<Admin | null>(null);
  useEffect(() => {
    api<Admin>("/api/admin/me")
      .then(setAdmin)
      .catch((error) => {
        if (error instanceof ApiError && error.status === 401) {
          navigate(`/admin/login?next=${encodeURIComponent(window.location.pathname)}`, { replace: true });
        }
      });
  }, [navigate]);
  return admin;
}

/** Where students join, as shown on the projector: this site's address. */
export const joinHost = (): string => window.location.host;
export const joinUrl = (code: string): string => `${window.location.origin}/j/${code}`;

export const PART_NAMES = ["Lobby and warm-up", "Part 1", "Part 2", "Part 3", "Part 4", "Wrap-up"];
