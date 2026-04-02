# Project Structure

```
live-transcription/
├── android-app/                 # Android Application
│   ├── app/
│   │   ├── src/main/
│   │   │   ├── java/com/live/transcription/
│   │   │   │   ├── MainActivity.java          # Main UI activity
│   │   │   │   └── RecordingService.java        # Background recording service
│   │   │   ├── res/
│   │   │   │   ├── layout/
│   │   │   │   │   └── activity_main.xml       # Main screen layout
│   │   │   │   └── values/
│   │   │   │       ├── strings.xml             # String resources
│   │   │   │       ├── colors.xml              # Color definitions
│   │   │   │       └── themes.xml              # Theme definitions
│   │   │   └── AndroidManifest.xml             # App permissions & config
│   │   ├── build.gradle                          # App-level Gradle config
│   │   └── proguard-rules.pro                   # ProGuard rules
│   ├── build.gradle                             # Project-level Gradle config
│   ├── gradle.properties                         # Gradle properties
│   ├── settings.gradle                          # Gradle settings
│   └── .gitignore                               # Git ignore rules
│
├── web-server/                 # Node.js WebSocket Server
│   ├── server.js                               # Main server (WebSocket + Speech-to-Text + Database)
│   ├── package.json                            # Node dependencies
│   ├── .env.example                            # Environment variables template
│   ├── transcriptions.db                       # SQLite database (auto-created)
│   └── credentials.json                        # Google Cloud service account key (add manually)
│
├── web-frontend/                # Web Dashboard
│   ├── index.html                               # Main HTML file
│   ├── app.js                                   # Frontend JavaScript (WebSocket + UI)
│   └── style.css                                # Stylesheet
│
├── README.md                                  # Main documentation
├── SETUP.md                                   # Setup instructions
├── .gitignore                                 # Git ignore rules
└── PROJECT_STRUCTURE.md                       # This file
```

## Component Details

### 1. Android App (`android-app/`)

**Main Components:**
- `MainActivity.java` - UI for starting/stopping recording
- `RecordingService.java` - Background service for audio capture & WebSocket streaming

**Features:**
- Dual audio capture (mic + speaker)
- WebSocket streaming to server
- MediaProjection API for system audio (WhatsApp calls)
- Foreground service for background operation

**Key Technologies:**
- `AudioRecord` - Microphone capture
- `MediaProjection` - Speaker/system audio capture
- `OkHttp` - WebSocket client
- EasyPermissions - Runtime permission handling

---

### 2. Web Server (`web-server/`)

**Main Components:**
- `server.js` - WebSocket server + Speech-to-Text + REST API

**Features:**
- Dual WebSocket channels (`/mic`, `/speaker`)
- Google Cloud Speech-to-Text streaming
- SQLite database for transcriptions
- REST API for transcript history

**API Endpoints:**
- `GET /health` - Health check
- `GET /api/transcriptions` - Get all transcripts
- `GET /api/transcriptions/:id` - Get single transcript
- `DELETE /api/transcriptions/:id` - Delete transcript
- WebSocket `/ws` - Real-time transcription streaming

**Dependencies:**
- `express` - Web server
- `ws` - WebSocket server
- `@google-cloud/speech` - Speech-to-Text API
- `better-sqlite3` - SQLite database

---

### 3. Web Frontend (`web-frontend/`)

**Main Components:**
- `index.html` - Dashboard UI
- `app.js` - WebSocket client + UI logic
- `style.css` - Styling

**Features:**
- Real-time transcription display
- Dual-panel view (Agent | Customer)
- Export transcripts to file
- View transcription history
- Recording statistics

---

## Data Flow

```
┌─────────────────────────────────────────────────────────────┐
│ 1. Android App Captures Audio                                │
│    - Mic: AudioRecord captures agent voice                  │
│    - Speaker: MediaProjection captures customer voice       │
└───────────────────┬─────────────────────────────────────────┘
                    │ WebSocket Stream
                    │ (PCM 16kHz mono)
┌───────────────────▼─────────────────────────────────────────┐
│ 2. Web Server Receives Audio                                │
│    - WebSocket channel: /mic (agent)                       │
│    - WebSocket channel: /speaker (customer)                │
└───────────────────┬─────────────────────────────────────────┘
                    │
┌───────────────────▼─────────────────────────────────────────┐
│ 3. Google Speech-to-Text Transcribes                        │
│    - Streaming API processes audio in real-time             │
│    - Returns transcriptions with confidence scores          │
└───────────────────┬─────────────────────────────────────────┘
                    │
┌───────────────────▼─────────────────────────────────────────┐
│ 4. Server Processes Results                                 │
│    - Save to SQLite database                                │
│    - Broadcast to frontend clients                          │
└───────────────────┬─────────────────────────────────────────┘
                    │ WebSocket
                    │ (JSON transcripts)
┌───────────────────▼─────────────────────────────────────────┐
│ 5. Web Frontend Displays Transcriptions                     │
│    - Real-time updates via WebSocket                        │
│    - Dual-panel display (agent | customer)                  │
│    - Export history to file                                 │
└─────────────────────────────────────────────────────────────┘
```

## Audio Configuration

| Parameter | Value | Description |
|-----------|-------|-------------|
| Sample Rate | 16,000 Hz | Google Speech-to-Text optimum |
| Channels | Mono (1) | Single channel per stream |
| Encoding | PCM 16-bit | Raw audio format |
| Buffer Size | Calculated | `AudioRecord.getMinBufferSize() * 4` |

## Database Schema

```sql
CREATE TABLE transcriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    channel TEXT NOT NULL,        -- 'mic' or 'speaker'
    transcript TEXT NOT NULL,     -- Transcribed text
    confidence REAL,              -- Confidence score (0-1)
    duration INTEGER              -- Duration in milliseconds (optional)
);
```

## Testing Checklist

- [ ] Phone call transcription works
- [ ] WhatsApp call transcription works
- [ ] Both channels (mic + speaker) capture audio
- [ ] Transcriptions display in real-time
- [ ] Transcriptions save to database
- [ ] Export functionality works
- [ ] History view loads correctly
- [ ] App permissions granted successfully
- [ ] WebSocket connection stable
- [ ] Google Speech-to-Text API responding

## Production Considerations

1. **Security:**
   - Use HTTPS for web server
   - Implement authentication for WebSocket
   - Secure Google Cloud credentials
   - Add rate limiting

2. **Performance:**
   - Implement audio compression (Opus codec)
   - Add load balancing for multiple devices
   - Optimize database queries
   - Cache frequent transcripts

3. **Reliability:**
   - Implement reconnection logic
   - Add error handling and logging
   - Monitor WebSocket connections
   - Set up alerts for failures

4. **Deployment:**
   - Deploy web server to cloud (Heroku, AWS, DigitalOcean)
   - Use managed database (PostgreSQL, MongoDB)
   - Set up CI/CD pipeline
   - Configure SSL certificates
