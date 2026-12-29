import { CameraIcon, CheckIcon, LoaderIcon, SearchIcon, XIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useChatStore } from "../store/useChatStore";

const MAX_NAME = 40;
const MAX_DESC = 200;

function CreateGroupPopup({ onClose, onParentClose }) {
    const [isLoading, setIsLoading] = useState(false);
    const [selectedImg, setSelectedImg] = useState(null);
    const [groupName, setGroupName] = useState("");
    const [description, setDescription] = useState("");
    const [selectedMembers, setSelectedMembers] = useState([]);
    const [query, setQuery] = useState("");
    const fileInputRef = useRef(null);

    const { chats, createGroup, setSelectedGroup } = useChatStore();

    // close with Escape
    useEffect(() => {
        const onKey = (e) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    const filteredChats = useMemo(() => {
        const q = query.trim().toLowerCase();
        return (chats || []).filter((u) => !q || u.fullName?.toLowerCase().includes(q));
    }, [chats, query]);

    // full user objects for the chips above the list
    const selectedUsers = useMemo(
        () => (chats || []).filter((u) => selectedMembers.includes(u._id)),
        [chats, selectedMembers]
    );

    const toggleMember = (userId) => {
        setSelectedMembers((prev) =>
            prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
        );
    };

    const handleImageUpload = (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;

        if (!file.type.startsWith("image/")) return toast.error("Please choose an image file");
        if (file.size > 5 * 1024 * 1024) return toast.error("Image must be under 5 MB");

        const reader = new FileReader();
        reader.onloadend = () => setSelectedImg(reader.result);
        reader.readAsDataURL(file);
    };

    const canCreate = groupName.trim() && selectedMembers.length >= 1 && !isLoading;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!canCreate) return;

        setIsLoading(true);
                const created = await createGroup({
            name: groupName.trim(),
            description: description.trim(),
            members: selectedMembers,
            groupImage: selectedImg,
        });
        setIsLoading(false);

        if (created) {
            onClose();
            onParentClose?.();
            setSelectedGroup(created);
        }
    };

    return (
        <>
            {/* Backdrop */}
            <div className="fixed inset-0 z-9999 bg-black/50 backdrop-blur-sm" onClick={onClose} />

            {/* Popup */}
            <div className="fixed z-9999 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex max-h-[90vh] w-[92vw] max-w-lg flex-col rounded-2xl bg-[#0F141D] border border-white/10 shadow-2xl">

                {/* Header */}
                <div className="flex items-center justify-between px-6 pt-6 pb-4">
                    <h2 className="text-white font-semibold text-base">Create Group</h2>
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-[#141C2E] text-gray-400 hover:text-white hover:bg-[#1A2440] transition"
                    >
                        <XIcon size={16} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">

                    {/* Top section: icon + name */}
                    <div className="flex items-center gap-4 px-6 pb-4">
                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="relative h-20 w-20 shrink-0 rounded-full"
                            title="Choose group icon"
                        >
                            <img
                                src={selectedImg || "/avatar.png"}
                                alt="group icon"
                                className="h-20 w-20 rounded-full object-cover border-2 border-[#1A2440]"
                            />
                            <span className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg">
                                <CameraIcon size={14} />
                            </span>
                        </button>
                        <input type="file" accept="image/*" ref={fileInputRef} onChange={handleImageUpload} className="hidden" />

                        <div className="min-w-0 flex-1">
                            <div className="flex items-center rounded-xl bg-[#141C2E] border border-white/5 px-4 py-3 focus-within:border-blue-500 transition">
                                <input
                                    id="name"
                                    type="text"
                                    value={groupName}
                                    maxLength={MAX_NAME}
                                    onChange={(e) => setGroupName(e.target.value)}
                                    placeholder="Group name"
                                    className="flex-1 min-w-0 bg-transparent text-sm text-white outline-none placeholder:text-gray-500"
                                />
                                <span className="ml-2 text-[11px] text-gray-500">{groupName.length}/{MAX_NAME}</span>
                            </div>
                        </div>
                    </div>

                    {/* Description */}
                    <div className="px-6 pb-4">
                        <div className="rounded-xl bg-[#141C2E] border border-white/5 px-4 py-3 focus-within:border-blue-500 transition">
                            <textarea
                                value={description}
                                maxLength={MAX_DESC}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Group description (optional)"
                                rows={2}
                                className="w-full resize-none bg-transparent text-sm text-white outline-none placeholder:text-gray-500"
                            />
                            <p className="text-right text-[11px] text-gray-500">{description.length}/{MAX_DESC}</p>
                        </div>
                    </div>

                    {/* Selected members as removable chips */}
                    {selectedUsers.length > 0 && (
                        <div className="flex max-h-24 flex-wrap gap-2 overflow-y-auto px-6 pb-3">
                            {selectedUsers.map((user) => (
                                <span
                                    key={user._id}
                                    className="flex items-center gap-1.5 rounded-full bg-blue-600/15 border border-blue-500/30 py-1 pl-1 pr-2 text-xs text-blue-200"
                                >
                                    <img src={user.profilePic || "/avatar.png"} alt="" className="h-5 w-5 rounded-full object-cover" />
                                    <span className="max-w-28 truncate">{user.fullName}</span>
                                    <button
                                        type="button"
                                        onClick={() => toggleMember(user._id)}
                                        className="text-blue-300 hover:text-white"
                                        title="Remove"
                                    >
                                        <XIcon size={12} />
                                    </button>
                                </span>
                            ))}
                        </div>
                    )}

                    {/* Search */}
                    <div className="px-6 pb-2">
                        <div className="flex items-center gap-2 rounded-xl bg-[#141C2E] border border-white/5 px-4 py-2.5 focus-within:border-blue-500 transition">
                            <SearchIcon size={16} className="text-gray-500" />
                            <input
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="Search contacts"
                                className="w-full bg-transparent text-sm text-white placeholder-gray-500 outline-none"
                            />
                        </div>
                        <p className="mt-2 text-xs text-gray-500">
                            {selectedMembers.length === 0
                                ? "Select at least 1 member"
                                : `${selectedMembers.length} selected`}
                        </p>
                    </div>

                    {/* Member list */}
                    <div className="min-h-0 flex-1 overflow-y-auto px-3 scrollbar-thin scrollbar-thumb-[#1A2440] scrollbar-track-transparent">
                        {filteredChats.length === 0 ? (
                            <p className="py-8 text-center text-sm text-gray-500">
                                {query ? "No contacts match your search" : "No contacts yet"}
                            </p>
                        ) : (
                            filteredChats.map((user) => {
                                const isSelected = selectedMembers.includes(user._id);
                                return (
                                    <button
                                        type="button"
                                        key={user._id}
                                        onClick={() => toggleMember(user._id)}
                                        className={`flex w-full items-center gap-3 rounded-lg p-2 text-left transition ${isSelected ? "bg-[#141C2E]" : "hover:bg-[#141C2E]"}`}
                                    >
                                        <img
                                            src={user.profilePic || "/avatar.png"}
                                            alt={user.fullName}
                                            className="h-10 w-10 rounded-full object-cover"
                                        />
                                        <span className="min-w-0 flex-1 truncate text-sm text-white">{user.fullName}</span>
                                        <span
                                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${isSelected
                                                ? "border-blue-600 bg-blue-600 text-white"
                                                : "border-gray-600"
                                                }`}
                                        >
                                            {isSelected && <CheckIcon size={12} />}
                                        </span>
                                    </button>
                                );
                            })
                        )}
                    </div>

                    {/* Footer */}
                    <div className="px-6 py-4 border-t border-white/5">
                        <button
                            type="submit"
                            disabled={!canCreate}
                            className="flex w-full justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-base font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            {isLoading ? <LoaderIcon className="animate-spin" /> : "Create"}
                        </button>
                    </div>
                </form>
            </div>
        </>
    );
}

export default CreateGroupPopup;