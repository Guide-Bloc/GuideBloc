export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: "success" | "info" | "warning" | "error";
  createdAt: string;
  read: boolean;
  href?: string;
}

const STORAGE_KEY = "guidebloc_notifications_v1";
const EVENT_NAME = "guidebloc:notifications-updated";
const MAX_ITEMS = 30;

export function getNotifications(): AppNotification[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function pushNotification(input: {
  title: string;
  message: string;
  type?: "success" | "info" | "warning" | "error";
  href?: string;
}): void {
  if (typeof window === "undefined") return;
  try {
    const existing = getNotifications();
    const item: AppNotification = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title: input.title,
      message: input.message,
      type: input.type || "info",
      createdAt: new Date().toISOString(),
      read: false,
      href: input.href,
    };
    const next = [item, ...existing].slice(0, MAX_ITEMS);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(EVENT_NAME));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function markAllNotificationsRead(): void {
  if (typeof window === "undefined") return;
  try {
    const next = getNotifications().map((n) => ({ ...n, read: true }));
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(EVENT_NAME));
  } catch {}
}

export function clearNotifications(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(EVENT_NAME));
  } catch {}
}

export const NOTIFICATIONS_EVENT = EVENT_NAME;
