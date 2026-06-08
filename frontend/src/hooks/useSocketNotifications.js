import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import { API_BASE_URL } from "../api/client";

function useSocketNotifications(token) {
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    if (!token) {
      return undefined;
    }

    if (typeof process !== "undefined" && process.env.NODE_ENV === "test") {
      return undefined;
    }

    const socket = io(API_BASE_URL, {
      auth: { token },
      transports: ["websocket"]
    });

    socket.on("media:interaction", (notification) => {
      setNotifications((currentNotifications) => [notification, ...currentNotifications].slice(0, 5));
    });

    return () => {
      socket.disconnect();
    };
  }, [token]);

  return notifications;
}

export default useSocketNotifications;
