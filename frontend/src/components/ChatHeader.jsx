import React, { useEffect, useCallback } from 'react'
import { useChatStore } from '../store/useChatStore';
import { XIcon, PhoneIcon, VideoIcon, MoreVerticalIcon } from 'lucide-react'
import { useAuthStore } from '../store/useAuthStore';
import peer from '../services/peer';

function ChatHeader() {
    const { selectedUser, setSelectedUser, setIsCalling, setCallType, setLocalStream, selectedGroup, setSelectedGroup, setIsInfoOpen } = useChatStore();

    const socket = useAuthStore.getState().socket;
    const { onlineUsers } = useAuthStore();
    const isOnline = selectedUser && onlineUsers.includes(selectedUser._id);

    useEffect(() => {
        const handleEscKey = (event) => {
            if (event.key !== "Escape") return;

            // read the latest value without re-registering the listener
            if (useChatStore.getState().isInfoOpen) {
                setIsInfoOpen(false);          // first Escape closes the panel only
            } else {
                setSelectedUser(null);         // second Escape closes the chat
                setSelectedGroup(null);
            }
        }

        window.addEventListener("keydown", handleEscKey)
        return () => window.removeEventListener("keydown", handleEscKey);

    }, [setSelectedUser, setSelectedGroup, setIsInfoOpen]);

    const handleCallUser = useCallback(async (type) => {
        setIsCalling(true);
        setCallType(type);

        const stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: type === "video",
        });

        setLocalStream(stream);

        for (const track of stream.getTracks()) {
            peer.peer.addTrack(track, stream);
        }

        const offer = await peer.getOffer();

        const { authUser } = useAuthStore.getState();
        socket.emit("user:call", {
            to: selectedUser._id,
            callType: type,
            callerName: authUser.fullName,
            callerPic: authUser.profilePic,
            offer,
        });

    }, [selectedUser, socket]);

    const handleClose = () => {
        setIsInfoOpen(false);
        setSelectedUser(null);
        setSelectedGroup(null);
    }

    return (
        <div className="flex items-center justify-between border-b border-white/5 bg-[#0C1120] px-6 py-4">

            {/* Left: click to open the info panel */}
            <div
                role="button"
                tabIndex={0}
                onClick={() => setIsInfoOpen(true)}
                onKeyDown={(e) => e.key === "Enter" && setIsInfoOpen(true)}
                className="flex min-w-0 flex-1 items-center gap-4 cursor-pointer rounded-lg"
                title={selectedGroup ? "Group info" : "Contact info"}
            >

                <div className="relative shrink-0">
                    <img
                        src={selectedUser?.profilePic || selectedGroup?.groupImage || "/avatar.png"}
                        alt={selectedUser?.fullName || selectedGroup?.name}
                        className="h-12 w-12 rounded-full object-cover"
                    />

                    {isOnline && (
                        <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#0C1120] bg-green-400" />
                    )}
                </div>

                <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold text-white">{selectedUser?.fullName || selectedGroup?.name}</h2>
                    <div className="mt-0.5 flex items-center gap-1.5">
                        {selectedUser ? (
                            <span className={`text-[10px] font-semibold uppercase tracking-widest ${isOnline ? "text-green-400" : "text-gray-500"}`}>
                                {isOnline ? "Online" : "Offline"}
                            </span>
                        ) : (
                            <span className="text-[10px] font-semibold uppercase tracking-widest text-gray-500">
                                Tap for group info
                            </span>
                        )}
                    </div>
                </div>

            </div>

            {/* Right */}
            <div className="flex shrink-0 items-center gap-3">

                {/* Call buttons: users only (group calls aren't built yet) */}
                {selectedUser && (
                    <>
                        {/* Voice */}
                        <button className="flex h-9 w-9 items-center justify-center rounded-full bg-[#141C2E] border border-white/5 text-gray-400 transition hover:bg-blue-600 hover:text-white hover:border-blue-600" onClick={() => { handleCallUser("audio") }}>
                            <PhoneIcon size={18} />
                        </button>

                        {/* Video */}
                        <button className="flex h-9 w-9 items-center justify-center rounded-full bg-[#141C2E] border border-white/5 text-gray-400 transition hover:bg-blue-600 hover:text-white hover:border-blue-600" onClick={() => { handleCallUser("video") }}>
                            <VideoIcon size={18} />
                        </button>
                    </>
                )}

                {/* More: also opens the info panel */}
                <button
                    onClick={() => setIsInfoOpen(true)}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-[#141C2E] border border-white/5 text-gray-400 transition hover:bg-blue-600 hover:text-white hover:border-blue-600"
                >
                    <MoreVerticalIcon size={18} />
                </button>

                {/* Close (mobile) */}
                <button
                    onClick={handleClose}
                    className="ml-2 rounded-full p-2 text-gray-400 transition hover:bg-[#1B2434] hover:text-white lg:hidden"
                >
                    <XIcon size={20} />
                </button>

            </div>

        </div>
    );
}

export default ChatHeader