import { useMemo, useState } from "react";
import { XIcon, SearchIcon, Loader2Icon } from "lucide-react";

function AddMemberPopup({ candidates, memberIds, onAdd, onClose }) {
    const [query, setQuery] = useState("");
    const [addingId, setAddingId] = useState(null);

    const list = useMemo(() => {
        const q = query.trim().toLowerCase();
        return (candidates || []).filter(
            (u) => !memberIds.includes(u._id) && (!q || u.fullName?.toLowerCase().includes(q))
        );
    }, [candidates, memberIds, query]);

    const handleAdd = async (userId) => {
        setAddingId(userId);
        await onAdd(userId);
        setAddingId(null);
    };

    return (
        <>
            {/* Backdrop */}
            <div
                className="fixed inset-0 z-9999 bg-black/50 backdrop-blur-sm"
                onClick={onClose}
            />

            {/* Popup */}
            <div className="fixed z-9999 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[92vw] max-w-md rounded-2xl bg-[#0F141D] border border-white/10 shadow-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-white font-semibold text-base">Add member</h2>
                    <button
                        onClick={onClose}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-[#141C2E] text-gray-400 hover:text-white hover:bg-[#1A2440] transition"
                    >
                        <XIcon size={16} />
                    </button>
                </div>

                <div className="mb-3 flex items-center gap-2 rounded-xl bg-[#141C2E] border border-white/5 px-4 py-2.5 focus-within:border-blue-500 transition">
                    <SearchIcon size={16} className="text-gray-500" />
                    <input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search contacts"
                        autoFocus
                        className="w-full bg-transparent text-sm text-white placeholder-gray-500 outline-none"
                    />
                </div>

                <div className="max-h-64 overflow-y-auto scrollbar-thin scrollbar-thumb-[#1A2440] scrollbar-track-transparent">
                    {list.length === 0 ? (
                        <p className="py-6 text-center text-sm text-gray-500">No contacts to add</p>
                    ) : (
                        list.map((user) => (
                            <div key={user._id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-[#141C2E]">
                                <img
                                    src={user.profilePic || "/avatar.png"}
                                    alt={user.fullName}
                                    className="h-10 w-10 rounded-full object-cover"
                                />
                                <p className="min-w-0 flex-1 truncate text-sm text-white">{user.fullName}</p>
                                <button
                                    onClick={() => handleAdd(user._id)}
                                    disabled={addingId === user._id}
                                    className="flex w-16 items-center justify-center rounded-full bg-blue-600 py-1.5 text-xs font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
                                >
                                    {addingId === user._id ? <Loader2Icon size={14} className="animate-spin" /> : "Add"}
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </>
    );
}

export default AddMemberPopup;