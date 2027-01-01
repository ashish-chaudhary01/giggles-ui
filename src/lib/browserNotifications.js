const NOTIFICATION_PREFERENCE_KEY = "giggles.notifications.enabled";
const NOTIFICATION_PREFERENCE_EVENT = "giggles-notification-preference-change";

export function areBrowserNotificationsEnabled() {
  return (
    typeof Notification !== "undefined" &&
    Notification.permission === "granted" &&
    window.localStorage.getItem(NOTIFICATION_PREFERENCE_KEY) !== "false"
  );
}

export function setBrowserNotificationsEnabled(enabled) {
  window.localStorage.setItem(
    NOTIFICATION_PREFERENCE_KEY,
    enabled ? "true" : "false",
  );
  window.dispatchEvent(new Event(NOTIFICATION_PREFERENCE_EVENT));
}

export function subscribeToBrowserNotificationPreference(callback) {
  window.addEventListener(NOTIFICATION_PREFERENCE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(NOTIFICATION_PREFERENCE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}
