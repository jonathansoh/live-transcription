require('dotenv').config();
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
const { SpeechClient } = require('@google-cloud/speech');
const Database = require('better-sqlite3');

// Initialize Express
const app = express();
app.use(cors());
app.use(express.json());

// Initialize SQLite database
const db = new Database(process.env.DB_PATH || './transcriptions.db');

// Create table if not exists
db.exec(`
  CREATE TABLE IF NOT EXISTS transcriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    channel TEXT NOT NULL,
    transcript TEXT NOT NULL,
    confidence REAL,
    duration INTEGER
  );
`);

// Create HTTP server
const server = http.createServer(app);

// Initialize Google Speech-to-Text client
const speechClient = new SpeechClient({
  keyFilename: process.env.GOOGLE_CLOUD_API_KEY // For service account JSON
  // OR use API key: 'https://speech.googleapis.com/v1p1beta1/speech:recognize?key=' + process.env.GOOGLE_CLOUD_API_KEY
});

// WebSocket server
const wss = new WebSocket.Server({ server, path: '/ws' });

// Map to store WebSocket connections per channel
const channelSockets = {
  mic: null,
  speaker: null
};

// Map to store Google Speech recognition streams
const recognitionStreams = {
  mic: null,
  speaker: null
};

// Map to store connected frontend clients
const frontendClients = new Set();

function createRecognitionStream(channel) {
  const config = {
    encoding: 'LINEAR16',
    sampleRateHertz: 16000,
    languageCode: 'en-US',
    enableAutomaticPunctuation: true,
    enableSpeakerDiarization: false, // We have separate channels
    enableWordTimeOffsets: true,
    streamingLimit: 300000 // 5 minutes max per stream
  };

  const request = {
    config,
    interimResults: true
  };

  const recognizeStream = speechClient
    .streamingRecognize(request)
    .on('error', error => {
      console.error(`[${channel}] Recognition error:`, error);
      restartRecognitionStream(channel);
    })
    .on('data', data => {
      const result = data.results[0];
      const transcript = result.alternatives[0].transcript;
      const confidence = result.alternatives[0].confidence;

      console.log(`[${channel}] Transcript:`, transcript);

      // Save to database
      if (result.isFinal) {
        const stmt = db.prepare(`
          INSERT INTO transcriptions (channel, transcript, confidence)
          VALUES (?, ?, ?)
        `);
        stmt.run(channel, transcript, confidence);
      }

      // Send to all frontend clients
      broadcastTranscription({
        channel,
        transcript,
        confidence,
        isFinal: result.isFinal,
        timestamp: new Date().toISOString()
      });
    });

  return recognizeStream;
}

function restartRecognitionStream(channel) {
  if (recognitionStreams[channel]) {
    recognitionStreams[channel].destroy();
  }
  recognitionStreams[channel] = createRecognitionStream(channel);
}

function broadcastTranscription(data) {
  const message = JSON.stringify(data);
  frontendClients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

// WebSocket connection handler
wss.on('connection', (ws, req) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const channel = url.pathname.replace('/mic', 'mic').replace('/speaker', 'speaker');

  if (channel === 'mic' || channel === 'speaker') {
    // Android app connection (audio stream)
    console.log(`[${channel}] Client connected`);

    if (channelSockets[channel]) {
      channelSockets[channel].close();
    }
    channelSockets[channel] = ws;

    // Start recognition stream
    recognitionStreams[channel] = createRecognitionStream(channel);

    ws.on('message', message => {
      if (Buffer.isBuffer(message)) {
        // Send audio data to recognition stream
        if (recognitionStreams[channel]) {
          recognitionStreams[channel].write({
            audioContent: message
          });
        }
      }
    });

    ws.on('close', () => {
      console.log(`[${channel}] Client disconnected`);
      channelSockets[channel] = null;

      // Stop recognition stream
      if (recognitionStreams[channel]) {
        recognitionStreams[channel].destroy();
        recognitionStreams[channel] = null;
      }
    });

    ws.on('error', error => {
      console.error(`[${channel}] WebSocket error:`, error);
    });
  } else {
    // Frontend client connection (display)
    console.log('Frontend client connected');
    frontendClients.add(ws);

    ws.on('close', () => {
      console.log('Frontend client disconnected');
      frontendClients.delete(ws);
    });

    ws.on('error', error => {
      console.error('Frontend WebSocket error:', error);
    });
  }
});

// API routes

// Get all transcriptions
app.get('/api/transcriptions', (req, res) => {
  const { channel, limit = 100 } = req.query;

  let query = 'SELECT * FROM transcriptions';
  const params = [];

  if (channel && (channel === 'mic' || channel === 'speaker')) {
    query += ' WHERE channel = ?';
    params.push(channel);
  }

  query += ' ORDER BY timestamp DESC LIMIT ?';
  params.push(limit);

  try {
    const stmt = db.prepare(query);
    const transcriptions = stmt.all(...params);
    res.json({ success: true, data: transcriptions });
  } catch (error) {
    console.error('Database error:', error);
    res.status(500).json({ success: false, error: 'Database error' });
  }
});

// Get transcription by ID
app.get('/api/transcriptions/:id', (req, res) => {
  const { id } = req.params;

  try {
    const stmt = db.prepare('SELECT * FROM transcriptions WHERE id = ?');
    const transcription = stmt.get(id);

    if (transcription) {
      res.json({ success: true, data: transcription });
    } else {
      res.status(404).json({ success: false, error: 'Not found' });
    }
  } catch (error) {
    console.error('Database error:', error);
    res.status(500).json({ success: false, error: 'Database error' });
  }
});

// Delete transcription
app.delete('/api/transcriptions/:id', (req, res) => {
  const { id } = req.params;

  try {
    const stmt = db.prepare('DELETE FROM transcriptions WHERE id = ?');
    const result = stmt.run(id);

    if (result.changes > 0) {
      res.json({ success: true, message: 'Deleted' });
    } else {
      res.status(404).json({ success: false, error: 'Not found' });
    }
  } catch (error) {
    console.error('Database error:', error);
    res.status(500).json({ success: false, error: 'Database error' });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`WebSocket endpoint: ws://localhost:${PORT}/ws`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`API: http://localhost:${PORT}/api/transcriptions`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down...');

  // Close all recognition streams
  Object.values(recognitionStreams).forEach(stream => {
    if (stream) stream.destroy();
  });

  // Close WebSocket server
  wss.close();

  // Close HTTP server
  server.close(() => {
    console.log('Server closed');
    db.close();
    process.exit(0);
  });
});
