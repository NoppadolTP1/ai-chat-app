const express = require('express');
const { Configuration, OpenAIApi } = require('openai');
const Chat = require('../models/Chat');
const auth = require('../middleware/auth');

const router = express.Router();

const configuration = new Configuration({
  apiKey: process.env.OPENAI_API_KEY,
});
const openai = new OpenAIApi(configuration);

// Get all chats for user
router.get('/', auth, async (req, res) => {
  try {
    const chats = await Chat.find({ userId: req.userId }).sort({ updatedAt: -1 });
    res.json(chats);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Create new chat
router.post('/', auth, async (req, res) => {
  try {
    const { title } = req.body;
    const chat = new Chat({
      userId: req.userId,
      title: title || 'New Chat',
      messages: [],
    });
    await chat.save();
    res.status(201).json(chat);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get specific chat
router.get('/:id', auth, async (req, res) => {
  try {
    const chat = await Chat.findById(req.params.id);
    if (!chat) {
      return res.status(404).json({ message: 'Chat not found' });
    }
    res.json(chat);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Send message and get AI response
router.post('/:id/messages', auth, async (req, res) => {
  try {
    const { content } = req.body;
    const chat = await Chat.findById(req.params.id);

    if (!chat) {
      return res.status(404).json({ message: 'Chat not found' });
    }

    // Add user message
    chat.messages.push({
      sender: 'user',
      content,
      timestamp: new Date(),
    });

    // Get AI response
    try {
      const response = await openai.createChatCompletion({
        model: 'gpt-3.5-turbo',
        messages: chat.messages.map(msg => ({
          role: msg.sender === 'user' ? 'user' : 'assistant',
          content: msg.content,
        })),
        temperature: 0.7,
        max_tokens: 1000,
      });

      const aiMessage = response.data.choices[0].message.content;
      chat.messages.push({
        sender: 'ai',
        content: aiMessage,
        timestamp: new Date(),
      });
    } catch (aiError) {
      console.error('OpenAI error:', aiError);
      chat.messages.push({
        sender: 'ai',
        content: 'Sorry, I encountered an error. Please try again.',
        timestamp: new Date(),
      });
    }

    chat.updatedAt = new Date();
    await chat.save();
    res.json(chat);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Delete chat
router.delete('/:id', auth, async (req, res) => {
  try {
    const chat = await Chat.findByIdAndDelete(req.params.id);
    if (!chat) {
      return res.status(404).json({ message: 'Chat not found' });
    }
    res.json({ message: 'Chat deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;
