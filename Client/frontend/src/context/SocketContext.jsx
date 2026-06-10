import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext();
const PythonSocketContext = createContext();

export const useSocket = () => {
    return useContext(SocketContext);
};

export const usePythonSocket = () => {
    return useContext(PythonSocketContext);
};

export const SocketProvider = ({ children }) => {
    const [socket, setSocket] = useState(null);
    const [pythonSocket, setPythonSocket] = useState(null);
    const { user, updateUserPhoto } = useAuth();

    // Use refs or stable checks to avoid re-connecting on every user update (like photo change)
    // We only want to connect if user ID/Role changes (login/logout)
    const userId = user?.id;
    const userRole = user?.role;
    const userEmail = user?.email;

    useEffect(() => {
        if (userId) {
            const newSocket = io(import.meta.env.VITE_CRM_BACKEND_URL, {
                query: {
                    id: userId,
                    role: userRole,
                    email: userEmail,
                    company_name: user?.company_name,
                },
            });

            newSocket.on('dashboard-update', (data) => {
                if (data.type === 'user_profile_updated' && String(data.userId) === String(userId)) {
                    // Update AuthContext user state instantly
                    // We must use the function from context
                    console.log("Socket: Received PHOTO UPDATE", data.photo);
                    updateUserPhoto(data.photo);
                }
            });

            setSocket(newSocket);

            // Connect to Python Server (if URL exists)
            const pythonUrl = import.meta.env.VITE_PYTHON_BACKEND_URL || "http://localhost:5002";
            const pySocket = io(pythonUrl, {
                transports: ["websocket", "polling"],
                reconnection: true
            });
            setPythonSocket(pySocket);

            return () => {
                newSocket.off('dashboard-update');
                newSocket.close();
                pySocket.close();
            };
        } else {
            if (socket) {
                socket.close();
                setSocket(null);
            }
            if (pythonSocket) {
                pythonSocket.close();
                setPythonSocket(null);
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [userId]); // Only re-connect if ID changes (login/logout)

    return (
        <SocketContext.Provider value={socket}>
            <PythonSocketContext.Provider value={pythonSocket}>
                {children}
            </PythonSocketContext.Provider>
        </SocketContext.Provider>
    );
};
