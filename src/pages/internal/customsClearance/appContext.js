import { createContext, useContext } from "react";

// Customs Clearance store context and shared helpers. Kept out of AppState.jsx so that file exports only the
// AppProvider component: Vite Fast Refresh can then hot-update it without remounting the provider and leaving
// useApp() returning null in mounted children (e.g. Shell in CustomsClearance.jsx).
export const Ctx = createContext(null);

/** The Customs Clearance store (provided by AppProvider in AppState.jsx). */
export const useApp = () => useContext(Ctx);

/** Turns an API error (Result error string, validation errors or network failure) into one readable message. */
export function apiError(err, fallback = "Request failed.") {
  const data = err?.response?.data;
  if (typeof data === "string" && data.trim()) return data;
  if (data?.errors && typeof data.errors === "object")
    return Object.values(data.errors).flat().filter(Boolean).join("\n") || data.title || fallback;
  if (data?.title) return data.title;
  if (data?.detail) return data.detail;
  return err?.message || fallback;
}
