import { create } from "zustand";
import { axiosInstance } from "../lib/axios";
import toast from "react-hot-toast";
import { useAuthStore } from "../store/useAuthStore";


export const useChatStore = create((set, get) => ({
    chats: [],
    messages: [],
    lastMessages: [],
    activeTab: "chats",
    selectedUser: null,
    remoteSocketId: null,
    isCalling: false,
    callType: null,
    incomingCall: null,
    localStream: null,
    isUsersLoading: false,
    isGroupsLoading: false,
    isMessagesLoading: false,
    isTyping: false,
    replyTo: null,
    groups: [],
    selectedGroup: null,
    isGroupMessagesLoading: false,
    isInfoOpen: false,

    setIsInfoOpen: (value) => set({ isInfoOpen: value }),
    setActiveTab: (tab) => set({ activeTab: tab }),
    setSelectedUser: (selectedUser) => set({ selectedUser, selectedGroup: null, messages: [], isTyping: false }),
    setSelectedGroup: (selectedGroup) => {
        set((state) => ({
            selectedGroup,
            selectedUser: null,
            messages: [],
            isTyping: false,
            groups: state.groups.map((g) =>
                g._id === selectedGroup?._id ? { ...g, unreadCount: 0 } : g
            ),
        }));
    },

    setRemoteSocketId: (remoteSocketId) => set({ remoteSocketId }),
    setIsCalling: (isCalling) => set({ isCalling }),
    setCallType: (callType) => set({ callType }),
    setIncomingCall: (incomingCall) => set({ incomingCall }),
    setLocalStream: (stream) => set({ localStream: stream }),
    setIsTyping: (val) => set({ isTyping: val }),
    setReplyTo: (msg) => set({ replyTo: msg }),
    clearReplyTo: () => set({ replyTo: null }),
    setGroups: (groups) => set({ groups }),
    appendGroupMessage: (message) => set((state) => ({ messages: [...state.messages, message] })),
    markGroupMessagesSeen: async (groupId) => {
        try {
            await axiosInstance.put(`/messages/group/${groupId}/seen`);
        } catch (error) {
            console.log("Error marking messages as seen:", error.message);
        }
    },
    updateMessageInList: (updatedMessage) => set((state) => ({
        messages: state.messages.map((m) => m._id === updatedMessage._id ? updatedMessage : m),
    })),

    updateUserInList: (updatedUser) => set((state) => ({
        chats: state.chats?.map((c) =>
            c._id === updatedUser._id ? { ...c, ...updatedUser } : c
        ),
    })),

    getLastMessages: async () => {
        try {
            const res = await axiosInstance.get("/messages/last-messages");
            set({ lastMessages: res.data });
        } catch (error) {
            toast.error(error.response.data.message)
        }
    },

    getMyChatPartners: async () => {
        set({ isUsersLoading: true });
        try {
            const res = await axiosInstance.get("/messages/chats");
            set({ chats: res.data });
        } catch (error) {
            toast.error(error.response.data.message)
        } finally {
            set({ isUsersLoading: false });
        }
    },

    createGroup: async ({ name, members, groupImage, description }) => {
        try {
            const res = await axiosInstance.post("/group/create", { name, members, groupImage, description });
            set((state) => ({ groups: [...state.groups, res.data] }));
            console.log("Group created:", res.data);
            return res.data;
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to create group");
        }
    },

    getMyGroups: async () => {
        set({ isGroupsLoading: true });
        try {
            const res = await axiosInstance.get("/group/user");
            set({ groups: res.data });
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to load groups");
        } finally {
            set({ isGroupsLoading: false });
        }
    },

    getMessagesByUserId: async (userId) => {
        const chats = get().chats;
        const selectedUser = get().selectedUser;
        set({ isMessagesLoading: true });

        try {
            // Update unread count based on whether the selected user is the chat partner or not
            let updatedChats;
            if (selectedUser && selectedUser._id === userId) {
                // If the selected user is the chat partner, reset unread count
                updatedChats = chats.map(chat => {
                    if (chat._id === userId) {
                        // emit user that message is readed
                        const socket = useAuthStore.getState().socket;
                        const { authUser } = useAuthStore.getState()
                        socket.emit("read-message", { to: userId, messagePartnerId: authUser._id });

                        return { ...chat, unreadCount: 0 };
                    }
                    return chat;
                })
            }

            set({ chats: updatedChats });

            const res = await axiosInstance.get(`/messages/${userId}`);
            set({ messages: res.data });

        } catch (error) {
            toast.error(error.response?.data?.message || "Something went wrong")

        } finally {
            set({ isMessagesLoading: false });
        }
    },

    getGroupMessages: async (groupId) => {
        set({ isMessagesLoading: true });
        try {
            const res = await axiosInstance.get(`/messages/group/${groupId}`);
            set({ messages: res.data });
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to load messages");
        } finally {
            set({ isMessagesLoading: false });
        }
    },

    updateGroupImage: async (groupId, image) => {
        try {
            const res = await axiosInstance.put(`/group/${groupId}/image`, { image });
            set((state) => ({
                selectedGroup: state.selectedGroup?._id === groupId ? res.data : state.selectedGroup,
                groups: state.groups?.map((g) => (g._id === groupId ? res.data : g)),
            }));
            toast.success("Group icon updated");
        } catch (error) {
            console.log("updateGroupImage error:", error.response?.status, error.response?.data, error.message);
            toast.error(error.response?.data?.message || "Failed to update group icon");
        }
    },

    handleGroupUpdated: (group) => {
        set((state) => ({
            groups: state.groups.map((g) => (g._id === group._id ? { ...g, ...group } : g)),
            selectedGroup:
                state.selectedGroup?._id === group._id
                    ? { ...state.selectedGroup, ...group }
                    : state.selectedGroup,
        }));
    },

    handleAddedToGroup: (group) => {
        set((state) => {
            // ignore if the group is already in the list
            if (state.groups.some((g) => g._id === group._id)) return {};
            return { groups: [{ ...group, unreadCount: 0 }, ...state.groups] };
        });
        toast.success(`You were added to "${group.name}"`);
    },

    handleRemovedFromGroup: ({ groupId }) => {
        const removedGroup = get().groups.find((g) => g._id === groupId);
        const isOpen = get().selectedGroup?._id === groupId;

        set((state) => ({
            groups: state.groups.filter((g) => g._id !== groupId),
            // close the chat and the info panel if the user is looking at that group
            selectedGroup: isOpen ? null : state.selectedGroup,
            isInfoOpen: isOpen ? false : state.isInfoOpen,
        }));

        toast(`You were removed from "${removedGroup?.name || "a group"}"`);
    },

    addGroupMember: async (groupId, userId) => {
        try {
            const res = await axiosInstance.put(`/group/${groupId}/add`, { userId });
            get().handleGroupUpdated(res.data);
            toast.success("Member added");
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to add member");
        }
    },

    removeGroupMember: async (groupId, userId) => {
        try {
            const res = await axiosInstance.put(`/group/${groupId}/remove`, { userId });
            get().handleGroupUpdated(res.data);
            toast.success("Member removed");
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to remove member");
        }
    },

    leaveGroup: async (groupId) => {
        try {
            await axiosInstance.put(`/group/${groupId}/leave`);
            set((state) => ({
                groups: state.groups.filter((g) => g._id !== groupId),
                selectedGroup: state.selectedGroup?._id === groupId ? null : state.selectedGroup,
                isInfoOpen: false,
            }));
            toast.success("You left the group");
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to leave group");
        }
    },

    updateMessage: async (messageData) => {
        const { messages, lastMessages } = get();
        const { authUser } = useAuthStore.getState();

        const isLastMessage = messages.at(-1)?._id === messageData._id;

        // Optimistic update
        const updatedMessages = messages.map((msg) => {
            if (msg._id === messageData._id) {
                return { ...msg, text: messageData.text, image: messageData.image, isEdited: true };
            }
            return msg;
        });
        set({ messages: updatedMessages });

        if (isLastMessage) {
            const receiverId = messageData.senderId === authUser._id
                ? messageData.receiverId
                : messageData.senderId;

            const updatedLastMessages = lastMessages.map((msg) => {
                if (msg.receiverId === receiverId || msg.senderId === receiverId) {
                    return { ...msg, text: messageData.text, image: messageData.image, isEdited: true };
                }
                return msg;
            });
            set({ lastMessages: updatedLastMessages });
        }

        try {
            await axiosInstance.put(`/messages/edit-message/${messageData._id}`, {
                text: messageData.text,
                image: messageData.image,
            });
        } catch (error) {
            toast.error("Error updating message");
        }
    },

    updateGroupMessage: (messageData) => {
        const { selectedGroup, messages } = get();
        const socket = useAuthStore.getState().socket;

        const updatedMessages = messages.map((msg) =>
            msg._id === messageData._id
                ? { ...msg, text: messageData.text, image: messageData.image, isEdited: true }
                : msg
        );
        set({ messages: updatedMessages });

        socket.emit("editGroupMessage", {
            messageId: messageData._id,
            groupId: selectedGroup._id,
            newText: messageData.text,
        });
    },

    deleteGroupMessage: (messageId) => {
        const { selectedGroup, messages } = get();
        const socket = useAuthStore.getState().socket;

        set({ messages: messages.filter((m) => m._id !== messageId) });

        socket.emit("deleteGroupMessage", { messageId, groupId: selectedGroup._id });
    },

    removeMessageFromList: (messageId) => set((state) => ({
        messages: state.messages.filter((m) => m._id !== messageId),
    })),

    sendMessage: async (messageData) => {
        const { selectedUser, messages } = get();
        const { authUser } = useAuthStore.getState()

        const tempId = `temp-${Date.now()}`;

        const optimisticMessage = {
            _id: tempId,
            senderId: authUser._id,
            receiverId: selectedUser._id,
            text: messageData.text,
            image: messageData.image,
            replyTo: messageData.replyTo || null,
            createdAt: new Date().toISOString(),
            isOptimistic: true,  // flag to identify optimistic messages 
        };

        // immediatly update the ui by adding the message
        set({ messages: [...messages, optimisticMessage] })

        // update lastMessages state
        set((state) => {
            const exist = state.lastMessages.some((msg) => (msg.senderId === authUser._id && msg.receiverId === selectedUser._id) || (msg.senderId === selectedUser._id && msg.receiverId === authUser._id));

            if (exist) {
                return {
                    lastMessages: state.lastMessages.map((msg) => {
                        if ((msg.senderId === authUser._id && msg.receiverId === selectedUser._id) || (msg.senderId === selectedUser._id && msg.receiverId === authUser._id)) {
                            return { ...msg, ...optimisticMessage, updatedAt: new Date().toISOString() };
                        }
                        return msg;
                    })
                };
            } else {
                return {
                    lastMessages: [...state.lastMessages, optimisticMessage]
                };
            }
        });

        try {
            const res = await axiosInstance.post(`/messages/send/${selectedUser._id}`, messageData);
            set({ messages: messages.concat(res.data) });
        } catch (error) {
            // remove optimistic message on failure
            set({ messages: messages })
            toast.error(error.response?.data?.message || "Something went wrong");
        }
    },

    sendGroupMessage: (messageData) => {
        const { selectedGroup } = get();
        const socket = useAuthStore.getState().socket;

        socket.emit("sendGroupMessage", {
            groupId: selectedGroup._id,
            text: messageData.text,
            image: messageData.image,
        });
    },

    subscribeToMessages: () => {
        const { selectedUser } = get();

        if (!selectedUser) return;

        const socket = useAuthStore.getState().socket;

        socket.on("newMessage", (newMessage) => {

            const isMessageSentFromSelectedUser = newMessage.senderId === selectedUser._id;
            if (!isMessageSentFromSelectedUser) return;

            const currentMessages = get().messages;
            set({ messages: [...currentMessages, newMessage] });
        })
    },

    unsubscribeFromMessages: () => {
        const socket = useAuthStore.getState().socket;
        socket.off("newMessage");
    },

    subscribeToGroupMessages: () => {
        const { selectedGroup } = get();
        if (!selectedGroup) return;

        const socket = useAuthStore.getState().socket;


    },

    unsubscribeFromGroupMessages: () => {
        const socket = useAuthStore.getState().socket;
    },

    updateChatList: (chatPartner, message) => {
        const chats = get().chats;
        const selectedUser = get().selectedUser;

        const index = chats.findIndex(c => c._id === chatPartner._id);

        let updatedChats;

        if (index !== -1) {
            updatedChats = [
                {
                    ...chats[index],
                    lastMessage: message,
                    updatedAt: message.createdAt,
                },
                ...chats.filter((_, i) => i !== index),
            ];
        } else {
            updatedChats = [
                {
                    ...chatPartner,
                    lastMessage: message,
                    updatedAt: message.createdAt,
                },
                ...chats,
            ];
        }

        // Update unread count based on whether the selected user is the chat partner or not
        if (selectedUser && selectedUser._id === chatPartner._id) {
            // If the selected user is the chat partner, reset unread count
            updatedChats = updatedChats.map(chat => {
                if (chat._id === chatPartner._id) {
                    return { ...chat, unreadCount: 0 };
                }
                return chat;
            })
        } else {
            // If the selected user is not the chat partner, increment unread count
            updatedChats = updatedChats.map(chat => {
                if (chat._id === chatPartner._id) {
                    return { ...chat, unreadCount: (chat.unreadCount || 0) + 1 };
                }
                return chat;
            })
        }

        set({ chats: updatedChats });

        // Update lastMessages state
        set((state) => {
            const exist = state.lastMessages.some((msg) => (msg.senderId === message.senderId && msg.receiverId === message.receiverId) || (msg.senderId === message.receiverId && msg.receiverId === message.senderId));

            if (exist) {
                return {
                    lastMessages: state.lastMessages.map((msg) => {
                        if ((msg.senderId === message.senderId && msg.receiverId === message.receiverId) || (msg.senderId === message.receiverId && msg.receiverId === message.senderId)) {
                            return { ...msg, ...message, updatedAt: new Date().toISOString() };
                        }
                        return msg;
                    })
                };
            } else {
                return {
                    lastMessages: [...state.lastMessages, message]
                };
            }
        });
    },

    appendIncomingMessage: async (message) => {
        set(state => ({
            messages: [...state.messages, message],
        }));

        await axiosInstance.put(`/messages/read/${message.senderId}`);  // Mark messages as read

        // emit user that message is readed
        const socket = useAuthStore.getState().socket;
        const { authUser } = useAuthStore.getState();
        socket.emit("read-message", { to: message.senderId, messagePartnerId: authUser._id });

        // Update lastMessages state
        set((state) => {
            const exist = state.lastMessages.some((msg) => (msg.senderId === message.senderId && msg.receiverId === message.receiverId) || (msg.senderId === message.receiverId && msg.receiverId === message.senderId));

            if (exist) {
                return {
                    lastMessages: state.lastMessages.map((msg) => {
                        if ((msg.senderId === message.senderId && msg.receiverId === message.receiverId) || (msg.senderId === message.receiverId && msg.receiverId === message.senderId)) {
                            return { ...msg, ...message, updatedAt: new Date().toISOString() };
                        }
                        return msg;
                    })
                };
            } else {
                return {
                    lastMessages: [...state.lastMessages, message]
                };
            }
        });
    },
}))