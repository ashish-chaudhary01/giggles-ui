import { useState } from "react";
import { Bell, BellOff } from "lucide-react";
import toast from "react-hot-toast";
import {
  areBrowserNotificationsEnabled,
  setBrowserNotificationsEnabled,
} from "../lib/browserNotifications";

function getPermission() {
  return "Notification" in window ? Notification.permission : "unsupported";
}

export default function NotificationPermissionButton() {
  const [permission, setPermission] = useState(getPermission);
  const [enabled, setEnabled] = useState(areBrowserNotificationsEnabled);

  const enableNotifications = async () => {
    if (!("Notification" in window)) {
      toast.error("This browser does not support notifications.");
      return;
    }

    if (enabled) {
      setBrowserNotificationsEnabled(false);
      setEnabled(false);
      toast.success("Notifications turned off.");
      return;
    }

    if (Notification.permission === "denied") {
      toast.error("Allow notifications for Giggles in your browser settings.");
      return;
    }

    try {
      const nextPermission = await Notification.requestPermission();
      setPermission(nextPermission);
      if (nextPermission === "granted") {
        setBrowserNotificationsEnabled(true);
        setEnabled(true);
        toast.success("Message and call notifications enabled.");
      } else {
        toast.error("Notifications were not enabled.");
      }
    } catch (error) {
      console.error("Could not request notification permission", error);
      toast.error("Could not enable notifications.");
    }
  };

  return (
    <button
      type="button"
      aria-label={enabled ? "Turn notifications off" : "Turn notifications on"}
      title={enabled ? "Turn notifications off" : "Turn notifications on"}
      onClick={enableNotifications}
      disabled={permission === "unsupported"}
      className="rounded-full p-2 duration-200 hover:bg-black/10 disabled:cursor-default disabled:opacity-60"
    >
      {enabled ? <Bell size={20} /> : <BellOff size={20} />}
    </button>
  );
}
