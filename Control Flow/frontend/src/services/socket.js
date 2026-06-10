import { io } from "socket.io-client";

const SOCKET_URL = import.meta.env.VITE_CONTROL_FLOW_BACKEND_URL;

export const socket = io(SOCKET_URL, {
    autoConnect: false,
    // transporsts: ["websocket"],
});
