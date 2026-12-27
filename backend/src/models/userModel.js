import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    email: {
        type: String,
        required: true,
        unique: true,
    },

    fullName: {
        type: String,
        required: true,
    },

    about: {
        type: String,
        trim: true,
        maxlength: 500,
        default: "Hey there! I'm using Chatter.",
    },

    password: {
        type: String,
        required: true,
        minlength: 6,
    },

    profilePic: {
        type: String,
        default: ""
    },

},
    { timestamps: true }  // createdAt && updatedAt
);

const User = mongoose.model("User", userSchema);

export default User;