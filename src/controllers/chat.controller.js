const Chat = require("../models/chat");
const Thread = require("../models/thread");
const asyncHandler = require("../utils/asyncHandler");
const { getIO, onlineUsers } = require("../socket/socket");

exports.sendMessage = asyncHandler(async (req, res) => {
    const { sender, receiver, message } = req.body;

    if (!sender || !receiver || !message) {
        return res.status(400).json({ message: "All fields are required" });
    }
    let thread = await Thread.findOne({ participants: { $all: [sender, receiver] } });

    if (!thread) {
        thread = await Thread.create({ participants: [sender, receiver] });
    }
    //create chat
    const chat = await Chat.create({
        thread: thread._id,
        sender,
        receiver,
        message,
    });

    //update thread
    thread.lastMessage = message;
    thread.lastMessageTime = new Date();
    await thread.save();

    //realtime emit
    const receiverSocket = onlineUsers.get(receiver);
    if (receiverSocket) {
        getIO().to(receiverSocket).emit("new_message", chat);
    }
    return res.status(201).json({ message: "Message sent successfully", chat });

});

//get messages by thread 
exports.getMessages = asyncHandler(async (req, res) => {
    const { threadId } = req.params;
    const { page = 1, limit = 20 } = req.query;

    const messages = await Chat.find({ thread: threadId }).sort({ createdAt: 1 }).skip((page - 1) * limit).limit(Number(limit));
    res.json(messages);
});

