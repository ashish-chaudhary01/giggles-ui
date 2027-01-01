import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/useAuthStore";
import { useChatStore } from "../store/useChatStore";
import { areBrowserNotificationsEnabled } from "../lib/browserNotifications";

export default function BrowserNotificationListener() {
  const socket = useAuthStore((state) => state.socket);
  const navigate = useNavigate();
  const location = useLocation();
  const notifiedMessageIds = useRef(new Set());

  useEffect(() => {
    if (!socket) return undefined;

    const handleNewMessage = (message) => {
      const { authUser } = useAuthStore.getState();
      const currentUserId = authUser?._id || authUser?.id;
      if (
        typeof Notification === "undefined" ||
        !currentUserId ||
        String(message.receiverId) !== String(currentUserId) ||
        !message._id
      ) {
        return;
      }

      const messageId = String(message._id);
      if (notifiedMessageIds.current.has(messageId)) return;
      notifiedMessageIds.current.add(messageId);

      const { selectedUser, chatUsers } = useChatStore.getState();
      const senderId = String(message.senderId);
      const isCurrentChatVisible =
        document.visibilityState === "visible" &&
        location.pathname === "/home" &&
        String(selectedUser?._id || "") === senderId;
      if (isCurrentChatVisible || !areBrowserNotificationsEnabled()) return;

      const sender = chatUsers.find(
        (chat) => String(chat.user._id) === senderId,
      )?.user;
      const body = message.text?.trim() || (message.image ? "Sent a photo" : "New message");

      try {
        const notification = new Notification(
          sender?.fullName || "New message",
          {
            body,
            icon: sender?.profilePic || "/GigglesLogo.png",
            tag: `giggles-message-${senderId}`,
          },
        );
        notification.onclick = () => {
          window.focus();
          if (sender) {
            useChatStore.getState().setSelectedUser(sender);
          }
          navigate("/home");
          notification.close();
        };
      } catch (error) {
        console.error("Could not show message notification", error);
      }
    };

    socket.on("newMessage", handleNewMessage);
    return () => socket.off("newMessage", handleNewMessage);
  }, [location.pathname, navigate, socket]);

  return null;
}
