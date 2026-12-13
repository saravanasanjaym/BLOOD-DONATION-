import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { io } from "socket.io-client";
import { toast } from "react-toastify";
import api from "../api/api";

const SocketContext = createContext({
  connected: false,
  notifications: [],
  unreadCount: 0,
  lastRequestEvent: null,
  lastDonorEvent: null,
  refreshNotifications: async () => {},
  markRead: async () => {},
  markAllRead: async () => {},
  reconnectSocket: () => {}
});

export function SocketProvider({ children }) {
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [lastRequestEvent, setLastRequestEvent] = useState(null);
  const [lastDonorEvent, setLastDonorEvent] = useState(null);
  const [authTick, setAuthTick] = useState(0);

  const reconnectSocket = useCallback(() => {
    setAuthTick((t) => t + 1);
  }, []);

  const refreshNotifications = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const { data } = await api.get("/api/notifications", {
        headers: { Authorization: `Bearer ${token}` }
      });
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // Ignore if unauthenticated
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("token");
    const serverUrl = (
      process.env.REACT_APP_API_URL ||
      (process.env.NODE_ENV === "development" ? "http://localhost:5000" : "")
    ).replace(/\/+$/, "");

    if (!serverUrl) return;

    const s = io(serverUrl, {
      auth: { token: token || "" },
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
      transports: ["websocket", "polling"]
    });

    s.on("connect", () => {
      setConnected(true);
      refreshNotifications();
    });

    s.on("disconnect", () => {
      setConnected(false);
    });

    s.on("notification:new", (notif) => {
      setNotifications((prev) => [notif, ...prev.filter((n) => n._id !== notif._id)].slice(0, 30));
      setUnreadCount((c) => c + 1);
      toast.info(`${notif.title}: ${notif.message}`, { toastId: `notif-${notif._id}` });
    });

    s.on("request:created", (reqDoc) => {
      setLastRequestEvent({ type: "created", request: reqDoc, at: Date.now() });
    });

    s.on("request:updated", (reqDoc) => {
      setLastRequestEvent({ type: "updated", request: reqDoc, at: Date.now() });
    });

    s.on("donor:availability", (payload) => {
      setLastDonorEvent({ ...payload, at: Date.now() });
    });

    setSocket(s);

    return () => {
      s.disconnect();
    };
  }, [authTick, refreshNotifications]);

  const markRead = useCallback(async (id) => {
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      await api.patch(`/api/notifications/${id}/read`, {}, { headers: { Authorization: `Bearer ${token}` } });
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, read: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {}
  }, []);

  const markAllRead = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      await api.patch("/api/notifications/read-all", {}, { headers: { Authorization: `Bearer ${token}` } });
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch {}
  }, []);

  return (
    <SocketContext.Provider
      value={{
        socket,
        connected,
        notifications,
        unreadCount,
        lastRequestEvent,
        lastDonorEvent,
        refreshNotifications,
        markRead,
        markAllRead,
        reconnectSocket
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
