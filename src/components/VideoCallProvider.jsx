import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  CallControls,
  CallingState,
  SpeakerLayout,
  StreamCall,
  StreamVideo,
  StreamVideoClient,
  useCallStateHooks,
  useCalls,
} from "@stream-io/video-react-sdk";
import toast from "react-hot-toast";
import { axiosInstance } from "../lib/axios";
import { useAuthStore } from "../store/useAuthStore";
import { VideoCallContext } from "../store/useVideoCall";

function ActiveCall({ call, onClose }) {
  const { useCallCallingState } = useCallStateHooks();
  const callingState = useCallCallingState();

  useEffect(() => {
    if (
      callingState === CallingState.LEFT ||
      callingState === CallingState.RECONNECTING_FAILED
    ) {
      onClose();
    }
  }, [callingState, onClose]);

  return (
    <StreamCall call={call}>
      <div className="fixed inset-0 z-[200] flex flex-col bg-slate-950 p-3 text-white sm:p-6">
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <SpeakerLayout />
        </div>
        <div className="flex justify-center py-3">
          <CallControls onLeave={onClose} />
        </div>
      </div>
    </StreamCall>
  );
}

function IncomingCall({ call, onAccept, onDecline, busy }) {
  const callerName = call.state.createdBy?.name || "Someone";

  return (
    <div className="fixed inset-0 z-[190] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl">
        <h2 className="text-xl font-semibold">{callerName} is calling</h2>
        <p className="mt-2 text-sm text-slate-500">Incoming video call</p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            className="btn btn-success"
            onClick={() => onAccept(call)}
            disabled={busy}
          >
            Accept
          </button>
          <button
            type="button"
            className="btn btn-error"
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
  const incomingCall = calls.find(
    (call) =>
      call.ringing &&
      String(call.state.createdBy?.id || "") !== String(currentUserId),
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
  const currentUserId = authUser?._id || authUser?.id;
  const [client, setClient] = useState(null);
  const [activeCall, setActiveCall] = useState(null);
  const [busy, setBusy] = useState(false);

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
        toast.error("Video calling could not connect.");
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

      setBusy(true);
      let call;
      try {
        call = client.call("default", crypto.randomUUID());
        await call.getOrCreate({
          ring: true,
          data: {
            members: [
              { user_id: String(currentUserId) },
              { user_id: String(otherUserId) },
            ],
          },
        });
        await call.join();
        setActiveCall(call);
      } catch (error) {
        console.error("Failed to start video call", error);
        toast.error("Could not start the video call. Please try again.");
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
    [activeCall, busy, client, currentUserId],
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
