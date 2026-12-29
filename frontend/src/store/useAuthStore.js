import { create } from "zustand";
import { axiosInstance } from "../lib/axios.js";
import toast from "react-hot-toast";
import { io } from "socket.io-client";
import { useChatStore } from "./useChatStore.js";

const BASE_URL = import.meta.env.MODE === "development" ? "http://localhost:4000" : "/";


export const useAuthStore = create((set, get) => ({
    authUser: null,
    isCheckingAuth: true,
    isSigningUp: false,
    isLoggingIn: false,
    socket: null,
    onlineUsers: [],

    checkAuth: async () => {
        try {
            const res = await axiosInstance.get("/auth/check");
            set({ authUser: res.data });
            get().connectSocket();

        } catch (error) {
            console.log("Error in authCheck: ", error);
            set({ authUser: null });

        } finally {
            set({ isCheckingAuth: false });
        }
    },

    signup: async (data) => {
        set({ isSigningUp: true });

        try {
            const res = await axiosInstance.post("/auth/signup", data);
            set({ authUser: res.data })

            toast.success("Account created successfully!")

            get().connectSocket();

        } catch (error) {
            toast.error(error.response.data.message);
        } finally {
            set({ isSigningUp: false });
        }
    },

    login: async (data) => {
        set({ isLoggingIn: true });

        try {
            const res = await axiosInstance.post("/auth/login", data);
            set({ authUser: res.data })

            toast.success("Logged in successfully")

            get().connectSocket();
        } catch (error) {
            toast.error(error.response.data.message);
        } finally {
            set({ isLoggingIn: false });
        }
    },

    logout: async (data) => {
        set({ isLoggingIn: true });

        try {
            const res = await axiosInstance.post("/auth/logout");
            set({ authUser: null });
            toast.success("Logged out successfully")

            get().disconnectSocket()

        } catch (error) {
            toast.error("Error logging out");

            console.log("Logout error: ", error);
        } finally {
            set({ isLoggingIn: false });
        }
    },

    updateProfile: async (data) => {
        try {
            const res = await axiosInstance.put("/auth/update-profile", data);
            set({ authUser: res.data });

            const socket = useAuthStore.getState().socket;
            if (socket) {
                socket.emit("profile:updated", { updatedUser: res.data });
            }

            toast.success("Profile updated successfully");
        } catch (error) {
            console.log("Error in update profile: ", error);
            toast.error(error.response.data);
        }
    },

    connectSocket: () => {
        const { authUser } = get();
        if (!authUser || get().socket?.connected) return

        const socket = io(BASE_URL, { withCredentials: true }); // withCredentials ensures cookies are sent with the connection

        socket.connect();

        set({ socket });

        // listen for online users event
        socket.on("getOnlineUsers", (userIds) => {
            set({ onlineUsers: userIds })
        })

        // updates the chatpartner
        socket.on("chatUpdated", ({ newMessage, chatPartner }) => {
            const chatStore = useChatStore.getState();

            // update chat list
            chatStore.updateChatList(chatPartner, newMessage);

            // if currently chatting with this user, append message
            const selectedUser = chatStore.selectedUser;
            if (selectedUser?._id === newMessage.senderId) {
                chatStore.appendIncomingMessage(newMessage);
            }
        });

        socket.on("newGroupMessage", (message) => {
            const chatStore = useChatStore.getState();
            const senderId = message.senderId._id || message.senderId;
            const isGroupOpen = chatStore.selectedGroup?._id === message.groupId;

            const updatedGroups = chatStore.groups.map((g) => {
                if (g._id !== message.groupId) return g;

                return {
                    ...g,
                    lastMessage: {
                        messageId: message._id,
                        text: message.text,
                        image: message.image,
                        sender: senderId,
                        createdAt: message.createdAt,
                    },
                    unreadCount: isGroupOpen ? 0 : (g.unreadCount || 0) + 1,
                };
            });

            chatStore.setGroups(updatedGroups);

            if (isGroupOpen) {
                chatStore.appendGroupMessage(message);
                chatStore.markGroupMessagesSeen(message.groupId);
            }
        });

        socket.on("groupMessageEdited", (updatedMessage) => {
            const chatStore = useChatStore.getState();

            // update sidebar lastMessage if this edited message is the last message
            const updatedGroups = chatStore.groups.map((g) => {
                if (g.lastMessage?.messageId?.toString() === updatedMessage._id.toString()) {
                    return { ...g, lastMessage: { ...g.lastMessage, text: updatedMessage.text } };
                }

                return g;
            });

            chatStore.setGroups(updatedGroups);

            // update open messages list if this group is currently open
            if (chatStore.selectedGroup?._id === updatedMessage.groupId) {
                chatStore.updateMessageInList(updatedMessage);
            }
        });

        socket.on("groupMessageDeleted", ({ messageId, groupId, newLastMessage }) => {
            const chatStore = useChatStore.getState();

            const updatedGroups = chatStore.groups.map((g) =>
                g._id === groupId ? { ...g, lastMessage: newLastMessage } : g
            );
            chatStore.setGroups(updatedGroups);

            // remove from open messages if this group is currently open
            if (chatStore.selectedGroup?._id === groupId) {
                chatStore.removeMessageFromList(messageId);
            }
        });

        socket.on("groupUpdated", (group) => {
            useChatStore.getState().handleGroupUpdated(group);
        });

        socket.on("addedToGroup", (group) => {
            useChatStore.getState().handleAddedToGroup(group);
        });
        
        socket.on("removedFromGroup", ({ groupId }) => {
            useChatStore.getState().handleRemovedFromGroup({ groupId });
        });
        
    },

    disconnectSocket: () => {
        if (get().socket?.connected) get().socket.disconnect();
    }

}))

