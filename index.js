const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const OpenAI = require('openai');
const admin = require('firebase-admin');
const cors = require('cors');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

app.use(cors());
app.use(express.static('public'));

app.use(express.json());

app.get('/chat-history/:uid', async (req, res) => {
  try {
    const { uid } = req.params;
    const snapshot = await db.collection('chats')
      .where('uid', '==', uid)
      .orderBy('timestamp')
      .get();

    const history = snapshot.docs.map(doc => doc.data());
    res.json(history);
  } catch (error) {
    console.error('Failed to fetch user history:', error.message);
    res.status(500).json({ error: 'Error fetching chat history' });
  }
});


// ✅ Initialize OpenAI (v5+)
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// ✅ Initialize Firebase Admin
admin.initializeApp({
  credential: admin.credential.cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  }),
});

const db = admin.firestore();

app.get('/chat-history', async (req, res) => {
  try {
    const snapshot = await db.collection('chats').orderBy('timestamp').get();
    const history = snapshot.docs.map(doc => doc.data());
    res.json(history);
  } catch (error) {
    console.error('Failed to fetch chat history:', error.message);
    res.status(500).json({ error: 'Failed to load chat history' });
  }
});


// ✅ WebSocket connection
io.on('connection', (socket) => {
  console.log('User connected');

  socket.on('chat message', async ({ msg, uid }) => {
  const timestamp = new Date();

  // Store user message
  await db.collection('chats').add({
    uid,
    user: 'User',
    message: msg,
    timestamp,
  });

  let botReply = '';

  try {
    // Comment out OpenAI call if you have no credits
    /*
    const completion = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [{ role: 'user', content: msg }],
    });
    botReply = completion.choices[0].message.content;
    */

    // Simulated response
    botReply = `This is a simulated response to: "${msg}". Connect billing to get real answers.`;
  } catch (error) {
    console.error('OpenAI error:', error.message);
    botReply = "⚠️ I'm temporarily unavailable. Please try again later.";
  }


  // Store bot reply
  await db.collection('chats').add({
    uid,
    user: 'Bot',
    message: botReply,
    timestamp,
  });

  socket.emit('chat message', botReply);
});
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));