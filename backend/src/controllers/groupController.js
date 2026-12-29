import { getSocketIdByUserId, io } from "../lib/socket.js";
import Group from "../models/groupModel.js";
import cloudinary from "../lib/cloudinary.js";
import Message from "../models/messageModel.js";

export const createGroup = async (req, res) => {
    try {
        const { name, description, members, groupImage } = req.body;
        const createdBy = req.user._id;

        if (!name || !members || members.length < 1) {
            return res.status(400).json({ message: "Name and at least 1 member required" });
        }

        let imageUrl = "";
        if (groupImage) {
            const uploadResponse = await cloudinary.uploader.upload(groupImage);
            imageUrl = uploadResponse.secure_url;
        }

        const uniqueMembers = [...new Set([...members, createdBy.toString()])];

        const newGroup = await Group.create({
            name,
            description: description?.trim() || "",
            groupImage: imageUrl,
            members: uniqueMembers,
            admin: [createdBy],
            createdBy,
        });

        const populatedGroup = await newGroup.populate("members admin", "fullName profilePic email");

        res.status(201).json(populatedGroup);
    } catch (error) {
        console.log("Error in createGroup:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const getGroupById = async (req, res) => {
    try {
        const { groupId } = req.params;

        const group = await Group.findById(groupId)
            .populate("members", "fullName profilePic email")
            .populate("admin", "fullName profilePic email")
            .populate("createdBy", "fullName profilePic email");

        if (!group) {
            return res.status(404).json({ message: "Group not found" });
        }

        res.status(200).json(group);
    } catch (error) {
        console.log("Error in getGroupById:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const getUserGroups = async (req, res) => {
    try {
        const userId = req.user._id;

        const groups = await Group.find({ members: userId })
            .populate("members admin", "fullName profilePic email")
            .sort({ "lastMessage.createdAt": -1 });

        const groupsWithUnread = await Promise.all(
            groups.map(async (group) => {
                const unreadCount = await Message.countDocuments({
                    groupId: group._id,
                    senderId: { $ne: userId },
                    seenBy: { $ne: userId },
                });

                return {
                    ...group.toObject(),
                    unreadCount,
                };
            })
        );

        res.status(200).json(groupsWithUnread);
    } catch (error) {
        console.log("Error in getUserGroups:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const addMember = async (req, res) => {
    try {
        const { groupId } = req.params;
        const { userId } = req.body;
        const requesterId = req.user._id;

        const group = await Group.findById(groupId);
        if (!group) return res.status(404).json({ message: "Group not found" });

        if (!group.admin.some(id => id.toString() === requesterId.toString())) {
            return res.status(403).json({ message: "Only admins can add members" });
        }

        if (group.members.some(id => id.toString() === userId)) {
            return res.status(400).json({ message: "User already in group" });
        }

        group.members.push(userId);
        await group.save();

        const populatedGroup = await group.populate("members", "fullName profilePic email");

        const memberSocketId = getSocketIdByUserId(userId);
        if (memberSocketId) {
            const memberSocket = io.sockets.sockets.get(memberSocketId);
            if (memberSocket) {
                memberSocket.join(groupId);
                io.to(memberSocketId).emit("addedToGroup", populatedGroup);
            }
        }

        populatedGroup.members.forEach((m) => {
            if (m._id.toString() === userId) return; 
            const sid = getSocketIdByUserId(m._id.toString());
            if (sid) io.to(sid).emit("groupUpdated", populatedGroup);
        });

        res.status(200).json(populatedGroup);
    } catch (error) {
        console.log("Error in addMember:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const removeMember = async (req, res) => {
    try {
        const { groupId } = req.params;
        const { userId } = req.body;
        const requesterId = req.user._id;

        const group = await Group.findById(groupId);
        if (!group) return res.status(404).json({ message: "Group not found" });

        if (!group.admin.some(id => id.toString() === requesterId.toString())) {
            return res.status(403).json({ message: "Only admins can remove members" });
        }
        if (userId === requesterId.toString()) {
            return res.status(400).json({ message: "Use leave group to remove yourself" });
        }
        if (!group.members.some(id => id.toString() === userId)) {
            return res.status(400).json({ message: "User is not in this group" });
        }

        group.members = group.members.filter(id => id.toString() !== userId);
        group.admin = group.admin.filter(id => id.toString() !== userId);
        await group.save();

        // Tell the removed user and take them out of the socket room
        const removedSocketId = getSocketIdByUserId(userId);
        if (removedSocketId) {
            io.sockets.sockets.get(removedSocketId)?.leave(groupId);
            io.to(removedSocketId).emit("removedFromGroup", { groupId });
        }

        // Tell everyone who is still in the group
        const populatedGroup = await group.populate("members admin", "fullName profilePic email");
        populatedGroup.members.forEach((m) => {
            const sid = getSocketIdByUserId(m._id.toString());
            if (sid) io.to(sid).emit("groupUpdated", populatedGroup);
        });

        res.status(200).json(populatedGroup);
    } catch (error) {
        console.log("Error in removeMember:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const renameGroup = async (req, res) => {
    try {
        const { groupId } = req.params;
        const { name } = req.body;
        const requesterId = req.user._id;

        const group = await Group.findById(groupId);
        if (!group) return res.status(404).json({ message: "Group not found" });

        if (!group.admin.some(id => id.toString() === requesterId.toString())) {
            return res.status(403).json({ message: "Only admins can rename group" });
        }

        group.name = name;
        await group.save();

        res.status(200).json(group);
    } catch (error) {
        console.log("Error in renameGroup:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const updateGroupImage = async (req, res) => {
    try {
        console.log("updateGroupImage called", req.params.groupId);
        const { groupId } = req.params;
        const { image } = req.body;
        const requesterId = req.user._id;

        if (!image) return res.status(400).json({ message: "Image is required" });

        const group = await Group.findById(groupId);
        if (!group) return res.status(404).json({ message: "Group not found" });

        // Any member can change the icon.
        const isMember = group.members.some(id => id.toString() === requesterId.toString());
        if (!isMember) {
            return res.status(403).json({ message: "Only group members can change the icon" });
        }

        const uploadResponse = await cloudinary.uploader.upload(image);

        group.groupImage = uploadResponse.secure_url;
        await group.save();

        const populatedGroup = await group.populate("members admin", "fullName profilePic email");

        // every online member see the new icon without refreshing
        populatedGroup.members.forEach((member) => {
            const socketId = getSocketIdByUserId(member._id.toString());
            if (socketId) io.to(socketId).emit("groupUpdated", populatedGroup);
        });

        res.status(200).json(populatedGroup);
    } catch (error) {
        console.log("Error in updateGroupImage:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};

export const leaveGroup = async (req, res) => {
    try {
        const { groupId } = req.params;
        const userId = req.user._id.toString();

        const group = await Group.findById(groupId);
        if (!group) return res.status(404).json({ message: "Group not found" });

        if (!group.members.some(id => id.toString() === userId)) {
            return res.status(400).json({ message: "You are not in this group" });
        }

        group.members = group.members.filter(id => id.toString() !== userId);
        group.admin = group.admin.filter(id => id.toString() !== userId);

        // Last member left: delete the group and its messages
        if (group.members.length === 0) {
            await Group.findByIdAndDelete(groupId);
            await Message.deleteMany({ groupId });
            return res.status(200).json({ message: "Left group successfully" });
        }

        // No admin left: promote the first remaining member
        if (group.admin.length === 0) {
            group.admin = [group.members[0]];
        }

        await group.save();

        // Take the leaver out of the socket room
        const leaverSocketId = getSocketIdByUserId(userId);
        if (leaverSocketId) io.sockets.sockets.get(leaverSocketId)?.leave(groupId);

        // Tell the remaining members (this also shows the new admin tag)
        const populatedGroup = await group.populate("members admin", "fullName profilePic email");
        populatedGroup.members.forEach((m) => {
            const sid = getSocketIdByUserId(m._id.toString());
            if (sid) io.to(sid).emit("groupUpdated", populatedGroup);
        });

        res.status(200).json({ message: "Left group successfully" });
    } catch (error) {
        console.log("Error in leaveGroup:", error.message);
        res.status(500).json({ message: "Internal server error" });
    }
};