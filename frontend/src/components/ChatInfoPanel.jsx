import { useMemo, useState, useEffect, useRef } from "react";
import { XIcon, MailIcon, InfoIcon, CalendarIcon, ImageIcon, UsersIcon, CameraIcon, Loader2Icon } from "lucide-react";
import toast from "react-hot-toast";
import { useChatStore } from "../store/useChatStore";
import { useAuthStore } from "../store/useAuthStore";


const groupName = (g) => g.name;
const groupPic = (g) => g.groupImage || "/avatar.png";
const isGroupAdmin = (g, id) => [].concat(g.admin || g.admins || []).some((a) => (a._id || a) === id);
const messageImage = (m) => m.image;

function formatDate(date) {
  if (!date) return "";
  return new Date(date).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function InfoRow({ icon: Icon, label, value }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-4 px-5 py-3">
      <Icon size={18} className="mt-0.5 shrink-0 text-blue-400" />
      <div className="min-w-0">
        <p className="text-xs text-gray-500">{label}</p>
        <p className="text-sm text-gray-200 wrap-break-word">{value}</p>
      </div>
    </div>
  );
}

function ChatInfoPanel() {
  const { selectedUser, selectedGroup, messages, users, isInfoOpen, setIsInfoOpen, updateGroupImage } = useChatStore();
  const { authUser, onlineUsers } = useAuthStore();
  const [showAllMedia, setShowAllMedia] = useState(false);

  const isGroup = !!selectedGroup;
  const chat = selectedGroup || selectedUser;

  // collapse the media grid when switching to another chat
  useEffect(() => setShowAllMedia(false), [chat?._id]);

  // newest images first
  const media = useMemo(
    () => (messages || []).filter((m) => messageImage(m)).reverse(),
    [messages]
  );

  const members = useMemo(() => {
    if (!isGroup) return [];
    const lookup = new Map([...(users || []), authUser].filter(Boolean).map((u) => [u._id, u]));

    return (selectedGroup.members || [])
      .map((m) => (typeof m === "object" ? m : lookup.get(m)))
      .filter(Boolean)
      .sort((a, b) => Number(isGroupAdmin(selectedGroup, b._id)) - Number(isGroupAdmin(selectedGroup, a._id)));
  }, [isGroup, selectedGroup, users, authUser]);

  const fileInputRef = useRef(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) return toast.error("Please choose an image file");
    if (file.size > 5 * 1024 * 1024) return toast.error("Image must be under 5 MB");

    const reader = new FileReader();
    reader.onload = async () => {
      setIsUploading(true);
      await updateGroupImage(selectedGroup._id, reader.result);
      setIsUploading(false);
    };
    reader.readAsDataURL(file);
  };

  const canEditImage = isGroup && members.some((m) => m._id === authUser._id);

  // const canEditImage = isGroup && isGroupAdmin(selectedGroup, authUser._id); // Only admins can edit group image

  if (!isInfoOpen || !chat) return null;

  const name = isGroup ? groupName(chat) : chat.fullName;
  const pic = (isGroup ? groupPic(chat) : chat.profilePic) || "/avatar.png";
  const isOnline = !isGroup && onlineUsers?.includes(chat._id);
  const visibleMedia = showAllMedia ? media : media.slice(0, 6);

  return (
    <aside
      className="fixed inset-0 z-9998 flex flex-col bg-[#0C1120]
                 lg:static lg:inset-auto lg:z-auto lg:w-96 lg:shrink-0 lg:border-l lg:border-white/5"
    >
      {/* Header */}
      <div className="flex items-center gap-4 px-4 py-4 border-b border-white/5 bg-[#0F1728]">
        <button
          onClick={() => setIsInfoOpen(false)}
          className="flex h-9 w-9 items-center justify-center rounded-full text-gray-300 hover:bg-white/10 transition"
          title="Close"
        >
          <XIcon size={20} />
        </button>
        <p className="font-semibold text-white">{isGroup ? "Group info" : "Contact info"}</p>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin scrollbar-thumb-[#1A2440] scrollbar-track-transparent">

        {/* Profile */}
        <div className="flex flex-col items-center gap-3 px-6 py-8 bg-[#0F1728]">
          <div className="relative">
            <img
              src={pic}
              alt={name}
              className={`h-32 w-32 rounded-full object-cover border-4 border-[#1A2440] ${isUploading ? "opacity-50" : ""}`}
            />

            {isUploading && (
              <div className="absolute inset-0 flex items-center justify-center">
                <Loader2Icon size={28} className="animate-spin text-white" />
              </div>
            )}

            {canEditImage && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  title="Change group icon"
                  className="absolute bottom-1 right-1 flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg transition hover:bg-blue-700 disabled:opacity-50"
                >
                  <CameraIcon size={16} />
                </button>
              </>
            )}
          </div>
          <div className="text-center">
            <p className="text-xl font-semibold text-white wrap-break-word">{name}</p>
            {isGroup ? (
              <p className="mt-1 text-sm text-gray-400">Group · {members.length} members</p>
            ) : (
              <p className={`mt-1 text-sm ${isOnline ? "text-green-400" : "text-gray-500"}`}>
                {isOnline ? "Online" : "Offline"}
              </p>
            )}
          </div>
        </div>

        {/* Details */}
        <div className="mt-2 bg-[#0F1728] py-2">
          {isGroup ? (
            <>
              <InfoRow icon={InfoIcon} label="Description" value={chat.description} />
              <InfoRow icon={CalendarIcon} label="Created" value={formatDate(chat.createdAt)} />
            </>
          ) : (
            <>
              <InfoRow icon={MailIcon} label="Email" value={chat.email} />
              <InfoRow icon={InfoIcon} label="About" value={chat.bio || chat.about} />
              <InfoRow icon={CalendarIcon} label="Joined" value={formatDate(chat.createdAt)} />
            </>
          )}
        </div>

        {/* Shared media */}
        <div className="mt-2 bg-[#0F1728] px-5 py-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-sm text-gray-300">
              <ImageIcon size={16} className="text-blue-400" />
              Media shared
              <span className="text-gray-500">({media.length})</span>
            </div>
            {media.length > 6 && (
              <button
                onClick={() => setShowAllMedia((v) => !v)}
                className="text-xs text-blue-400 hover:text-blue-300"
              >
                {showAllMedia ? "Show less" : "View all"}
              </button>
            )}
          </div>

          {media.length === 0 ? (
            <p className="text-sm text-gray-500">No media shared yet</p>
          ) : (
            <div className="grid grid-cols-3 gap-1.5">
              {visibleMedia.map((m) => (
                <a
                  key={m._id}
                  href={messageImage(m)}
                  target="_blank"
                  rel="noreferrer"
                  className="aspect-square overflow-hidden rounded-lg bg-[#141C2E]"
                >
                  <img
                    src={messageImage(m)}
                    alt="shared"
                    loading="lazy"
                    className="h-full w-full object-cover hover:scale-105 transition"
                  />
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Members (groups only) */}
        {isGroup && (
          <div className="mt-2 mb-4 bg-[#0F1728] py-4">
            <div className="flex items-center gap-2 px-5 pb-2 text-sm text-gray-300">
              <UsersIcon size={16} className="text-blue-400" />
              {members.length} members
            </div>
            {members.map((member) => (
              <div key={member._id} className="flex items-center gap-3 px-5 py-2.5 hover:bg-white/5">
                <img
                  src={member.profilePic || "/avatar.png"}
                  alt={member.fullName}
                  className="h-10 w-10 rounded-full object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-white">
                    {member.fullName}
                    {member._id === authUser._id && <span className="text-gray-500"> (You)</span>}
                  </p>
                  <p className="truncate text-xs text-gray-500">{member.email}</p>
                </div>
                {isGroupAdmin(selectedGroup, member._id) && (
                  <span className="shrink-0 rounded-full border border-green-500/30 bg-green-500/10 px-2 py-0.5 text-[11px] font-medium text-green-400">
                    Admin
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}

export default ChatInfoPanel;