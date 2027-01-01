import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  CallingState,
  PaginatedGridLayout,
  StreamCall,
  StreamVideo,
  StreamVideoClient,
  useCallStateHooks,
  useCalls,
} from "@stream-io/video-react-sdk";
import {
  BellRing,
  Mic,
  MicOff,
  PhoneOff,
  Video,
  VideoOff,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { axiosInstance } from "../lib/axios";
import { useAuthStore } from "../store/useAuthStore";
import { VideoCallContext } from "../store/useVideoCall";
import {
  areBrowserNotificationsEnabled,
  subscribeToBrowserNotificationPreference,
} from "../lib/browserNotifications";

function CallAction({ label, onClick, disabled, children, danger = false }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={`flex min-w-20 flex-col items-center gap-1 rounded-xl px-4 py-2 text-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${
        danger
          ? "bg-red-600 text-white hover:bg-red-700"
          : "bg-white/10 text-white hover:bg-white/20"
      }`}
    >
      {children}
      <span>{label}</span>
    </button>
  );
}

function ActiveCallPanel({ call, onClose }) {
  const { useCallCallingState, useMicrophoneState, useCameraState } =
    useCallStateHooks();
  const callingState = useCallCallingState();
  const microphone = useMicrophoneState({ optimisticUpdates: true });
  const camera = useCameraState({ optimisticUpdates: true });
  const [isEnding, setIsEnding] = useState(false);

  useEffect(() => {
    if (
      callingState === CallingState.LEFT ||
      callingState === CallingState.RECONNECTING_FAILED
    ) {
      onClose();
    }
  }, [callingState, onClose]);

  const endCall = async () => {
    if (isEnding) return;
    setIsEnding(true);
    try {
      await call.leave();
      onClose();
    } catch (error) {
      console.error("Failed to end video call", error);
      toast.error("Could not end the call. Please try again.");
      setIsEnding(false);
    }
  };

  const toggleMicrophone = async () => {
    try {
      await microphone.microphone.toggle();
    } catch (error) {
      console.error("Failed to toggle microphone", error);
      toast.error("Could not change microphone state.");
    }
  };

  const toggleCamera = async () => {
    try {
      await camera.camera.toggle();
    } catch (error) {
      console.error("Failed to toggle camera", error);
      toast.error("Could not change camera state.");
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex flex-col bg-slate-950 p-3 text-white sm:p-6">
      <header className="flex items-center justify-between border-b border-white/10 pb-3">
        <div>
          <h2 className="font-semibold">Video call</h2>
          <p className="text-sm text-white/60">
            {callingState === CallingState.JOINED ? "Connected" : "Connecting..."}
          </p>
        </div>
        <button
          type="button"
          aria-label="Close and end call"
          title="Close and end call"
          onClick={endCall}
          disabled={isEnding}
          className="rounded-full p-2 text-white/80 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
        >
          <X size={22} />
        </button>
      </header>
      <div className="video-call-stage flex min-h-0 flex-1 items-center justify-center py-2 sm:py-4">
        <div className="h-full w-full overflow-hidden rounded-xl sm:rounded-2xl">
          <PaginatedGridLayout
            groupSize={16}
            pageArrowsVisible={false}
            mirrorLocalParticipantVideo
          />
        </div>
      </div>
      <footer className="flex justify-center gap-3 border-t border-white/10 pt-4">
        <CallAction
          label={microphone.optionsAwareIsMute ? "Unmute" : "Mute"}
          onClick={toggleMicrophone}
          disabled={microphone.isTogglePending || isEnding}
        >
          {microphone.optionsAwareIsMute ? (
            <MicOff size={20} />
          ) : (
            <Mic size={20} />
          )}
        </CallAction>
        <CallAction
          label={camera.optionsAwareIsMute ? "Turn camera on" : "Turn camera off"}
          onClick={toggleCamera}
          disabled={camera.isTogglePending || isEnding}
        >
          {camera.optionsAwareIsMute ? (
            <VideoOff size={20} />
          ) : (
            <Video size={20} />
          )}
        </CallAction>
        <CallAction
          label="End call"
          onClick={endCall}
          disabled={isEnding}
          danger
        >
          <PhoneOff size={20} />
        </CallAction>
      </footer>
    </div>
  );
}

function ActiveCall({ call, onClose }) {
  return (
    <StreamCall call={call}>
      <ActiveCallPanel call={call} onClose={onClose} />
    </StreamCall>
  );
}

function IncomingCall({ call, onAccept, onDecline, busy }) {
  const callerName = call.state.createdBy?.name || "Someone";

  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[2000] flex justify-center px-3">
      <div
        role="alert"
        className="pointer-events-auto flex w-full max-w-lg items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl sm:p-4"
      >
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700">
          <BellRing size={21} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold text-slate-900">
            {callerName} is calling
          </h2>
          <p className="text-sm text-slate-500">Incoming video call</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            onClick={() => onAccept(call)}
            disabled={busy}
          >
            Accept
          </button>
          <button
            type="button"
            className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
            onClick={() => onDecline(call)}
            disabled={busy}
          >
            Decline
          </button>
        </div>
      </div>
    </div>
  );
}

function CallLayer({ currentUserId, activeCall, setActiveCall, busy, setBusy }) {
  const calls = useCalls();
  const notifiedCallIds = useRef(new Set());
  const [notificationPreferenceVersion, setNotificationPreferenceVersion] =
    useState(0);
  const incomingCall = calls.find(
    (call) =>
      call.ringing &&
      String(call.state.createdBy?.id || "") !== String(currentUserId),
  );

  useEffect(() => {
    if (
      !incomingCall ||
      document.visibilityState === "visible" ||
      !areBrowserNotificationsEnabled()
    ) {
      return;
    }

    const callId = String(incomingCall.cid);
    if (notifiedCallIds.current.has(callId)) return;
    notifiedCallIds.current.add(callId);

    try {
      const notification = new Notification(
        `${incomingCall.state.createdBy?.name || "Someone"} is calling`,
        {
          body: "Open Giggles to accept or decline the video call.",
          icon: "/GigglesLogo.png",
          tag: `giggles-call-${callId}`,
        },
      );
      notification.onclick = () => {
        window.focus();
        notification.close();
      };
    } catch (error) {
      console.error("Could not show incoming call notification", error);
    }
  }, [incomingCall, notificationPreferenceVersion]);

  useEffect(
    () =>
      subscribeToBrowserNotificationPreference(() => {
        setNotificationPreferenceVersion((version) => version + 1);
      }),
    [],
  );

  const acceptCall = async (call) => {
    if (busy || activeCall) return;
    setBusy(true);
    try {
      await call.join();
      setActiveCall(call);
    } catch (error) {
      console.error("Failed to join incoming video call", error);
      toast.error("Could not join the call. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const declineCall = async (call) => {
    setBusy(true);
    try {
      await call.leave({ reject: true });
    } catch (error) {
      console.error("Failed to decline incoming video call", error);
      toast.error("Could not decline the call.");
    } finally {
      setBusy(false);
    }
  };

  const closeCall = useCallback(() => setActiveCall(null), [setActiveCall]);

  return (
    <>
      {incomingCall && !activeCall && (
        <IncomingCall
          call={incomingCall}
          onAccept={acceptCall}
          onDecline={declineCall}
          busy={busy}
        />
      )}
      {activeCall && <ActiveCall call={activeCall} onClose={closeCall} />}
    </>
  );
}

export default function VideoCallProvider({ children }) {
  const authUser = useAuthStore((state) => state.authUser);
  const onlineUsers = useAuthStore((state) => state.onlineUsers);
  const isSocketConnected = useAuthStore((state) => state.isSocketConnected);
  const hasReceivedOnlineUsers = useAuthStore(
    (state) => state.hasReceivedOnlineUsers,
  );
  const currentUserId = authUser?._id || authUser?.id;
  const [client, setClient] = useState(null);
  const [activeCall, setActiveCall] = useState(null);
  const [busy, setBusy] = useState(false);
  const callRejectedListener = useRef(null);

  useEffect(() => {
    if (activeCall || !callRejectedListener.current) return;
    callRejectedListener.current();
    callRejectedListener.current = null;
  }, [activeCall]);

  useEffect(() => {
    if (!currentUserId) {
      return undefined;
    }

    let cancelled = false;
    let videoClient;

    const connect = async () => {
      try {
        const { data } = await axiosInstance.get("/video/token");
        if (cancelled) return;

        const tokenProvider = async () => {
          const response = await axiosInstance.get("/video/token");
          return response.data.token;
        };

        videoClient = new StreamVideoClient({
          apiKey: data.apiKey,
          user: {
            id: String(currentUserId),
            name: authUser.fullName,
            image: authUser.profilePic || undefined,
          },
          token: data.token,
          tokenProvider,
        });
        setClient(videoClient);
      } catch (error) {
        console.error("Failed to initialize Stream Video", error);
      }
    };

    connect();

    return () => {
      cancelled = true;
      setClient(null);
      setActiveCall(null);
      if (videoClient) {
        videoClient.disconnectUser().catch((error) => {
          console.error("Failed to disconnect Stream Video", error);
        });
      }
    };
  }, [authUser, currentUserId]);

  const startCall = useCallback(
    async (otherUser) => {
      const otherUserId = otherUser?._id || otherUser?.id;
      if (!client || !currentUserId || !otherUserId || busy || activeCall) {
        return;
      }
      if (String(currentUserId) === String(otherUserId)) {
        toast.error("You cannot call yourself.");
        return;
      }
      if (!isSocketConnected || !hasReceivedOnlineUsers) {
        toast.error("Online status is still loading. Please try again.");
        return;
      }
      if (!onlineUsers.some((userId) => String(userId) === String(otherUserId))) {
        toast.error(`${otherUser.fullName || "This user"} is offline.`);
        return;
      }

      setBusy(true);
      let call;
      let wasRejected = false;
      let hasJoined = false;
      let rejectionHandled = false;
      let unsubscribeRejected = () => {};

      const handleRejected = async () => {
        wasRejected = true;
        if (!hasJoined || rejectionHandled) return;
        rejectionHandled = true;
        try {
          await call.leave();
        } catch (error) {
          console.error("Failed to leave declined video call", error);
        }
        setActiveCall((currentCall) =>
          currentCall?.cid === call.cid ? null : currentCall,
        );
        setBusy(false);
        toast("The other person declined the call.");
        unsubscribeRejected();
        if (callRejectedListener.current === unsubscribeRejected) {
          callRejectedListener.current = null;
        }
      };

      try {
        call = client.call("default", crypto.randomUUID());
        unsubscribeRejected = call.on("call.rejected", () => {
          void handleRejected();
        });
        callRejectedListener.current = unsubscribeRejected;
        await call.getOrCreate({
          ring: true,
          data: {
            members: [
              { user_id: String(currentUserId) },
              { user_id: String(otherUserId) },
            ],
          },
        });
        if (wasRejected) {
          toast("The other person declined the call.");
          unsubscribeRejected();
          callRejectedListener.current = null;
          return;
        }
        await call.join();
        hasJoined = true;
        if (wasRejected) {
          await call.leave();
          toast("The other person declined the call.");
          unsubscribeRejected();
          callRejectedListener.current = null;
          return;
        }
        setActiveCall(call);
      } catch (error) {
        if (wasRejected) {
          toast("The other person declined the call.");
        } else {
          console.error("Failed to start video call", error);
          toast.error("Could not start the video call. Please try again.");
        }
        unsubscribeRejected();
        callRejectedListener.current = null;
        if (call) {
          try {
            await call.leave();
          } catch (leaveError) {
            console.error("Failed to clean up video call", leaveError);
          }
        }
      } finally {
        setBusy(false);
      }
    },
    [
      activeCall,
      busy,
      client,
      currentUserId,
      hasReceivedOnlineUsers,
      isSocketConnected,
      onlineUsers,
    ],
  );

  const value = useMemo(
    () => ({
      startCall,
      isReady: Boolean(client),
      isBusy: busy,
    }),
    [busy, client, startCall],
  );

  const app = (
    <VideoCallContext.Provider value={value}>{children}</VideoCallContext.Provider>
  );

  if (!client) return app;

  return (
    <StreamVideo client={client}>
      {app}
      <CallLayer
        currentUserId={currentUserId}
        activeCall={activeCall}
        setActiveCall={setActiveCall}
        busy={busy}
        setBusy={setBusy}
      />
    </StreamVideo>
  );
}
