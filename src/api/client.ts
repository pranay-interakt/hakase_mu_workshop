/** Talking to the API: one fetch wrapper, and where a student's sign-in is
 *  kept on this device. The API's address comes from VITE_API_URL; empty
 *  means the same address as these pages (behind Caddy, or the dev proxy). */

export const API_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

export const apiUrl = (path: string): string => `${API_URL}${path}`;

export class ApiError extends Error {
  constructor(readonly status: number, message: string, readonly data: Record<string, unknown> = {}) {
    super(message);
    this.name = "ApiError";
  }
}

const OFFLINE = "Cannot reach the workshop. Check the Wi-Fi, then try again.";

export interface CallOptions {
  method?: string;
  body?: unknown;
  student?: string | null;
  signal?: AbortSignal;
}

async function send(path: string, options: CallOptions): Promise<Response> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.student) headers["x-student"] = options.student;
  try {
    return await fetch(apiUrl(path), {
      method: options.method ?? (options.body === undefined ? "GET" : "POST"),
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      credentials: "include",
      cache: "no-store",
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(0, OFFLINE);
  }
}

async function problem(response: Response): Promise<ApiError> {
  let data: Record<string, unknown> = {};
  try { data = JSON.parse(await response.text()); } catch { /* not JSON: a proxy page */ }
  // The API always answers with a message. No message means it never got
  // there: the pages are up but the API behind them is restarting or down.
  const message = typeof data.message === "string" ? data.message : OFFLINE;
  return new ApiError(response.status, message, data);
}

export async function api<T>(path: string, options: CallOptions = {}): Promise<T> {
  const response = await send(path, options);
  if (!response.ok) throw await problem(response);
  const text = await response.text();
  return (text ? JSON.parse(text) : {}) as T;
}

/** A file from the API (the notebook, a results file), saved by the browser. */
export async function download(path: string, filename: string, options: CallOptions = {}): Promise<void> {
  const response = await send(path, options);
  if (!response.ok) throw await problem(response);
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* -- the student's sign-in on this device --------------------------------------------- */

export interface StudentPass {
  token: string;
  code: string;
  name: string;
  id: number;
}

const PASS = "hw:student";

export function readPass(): StudentPass | null {
  try {
    const value = JSON.parse(localStorage.getItem(PASS) ?? "null");
    if (value && typeof value.token === "string" && typeof value.code === "string") return value as StudentPass;
  } catch { /* storage blocked or damaged */ }
  return null;
}

export function savePass(pass: StudentPass | null): void {
  try {
    if (pass) localStorage.setItem(PASS, JSON.stringify(pass));
    else localStorage.removeItem(PASS);
  } catch { /* private mode: the sign-in lasts until the tab closes */ }
}

/** Typing not yet saved, kept on the device in case the Wi-Fi drops. */
export function readDraft(key: string): string | null {
  try { return localStorage.getItem(`hw:draft:${key}`); } catch { return null; }
}

export function saveDraft(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(`hw:draft:${key}`);
    else localStorage.setItem(`hw:draft:${key}`, value);
  } catch { /* full or blocked */ }
}
