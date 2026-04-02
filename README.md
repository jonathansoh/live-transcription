# Live Transcription - Dual Channel Audio

Real-time dual-channel transcription system for Android apps (phone + WhatsApp calls) with web dashboard.

## Architecture

```
Android App → WebSocket → Node.js Server → Google Speech-to-Text → Database → Web UI
   (Mic + Speaker)                              (Streaming API)          (Live Display)
```

## Features

✅ **Dual Audio Capture**
- Mic: Sales agent voice
- Speaker: Customer voice (WhatsApp, phone calls)

✅ **Real-time Transcription**
- Google Cloud Speech-to-Text Streaming API
- Low latency (1-2 seconds)

✅ **Database Storage**
- Save transcriptions with timestamps
- Searchable history

✅ **Web Dashboard**
- Live transcription display
- Dual-panel view (Agent | Customer)
- Export options

## Requirements

- **Android:** API 29+ (Android 10+)
- **Node.js:** v18+ (for web server)
- **Google Cloud:** Speech-to-Text API key

## Setup Instructions

### 1. Web Server

```bash
cd web-server
npm install
cp .env.example .env
# Edit .env with your Google API key
npm start
```

Server runs on: `http://localhost:3000`

### 2. Android App

```bash
cd android-app
# Open in Android Studio
# Sync Gradle
# Run on device (API 29+)
```

### 3. Web Frontend

```bash
cd web-frontend
# Serve with any HTTP server (e.g., python -m http.server 8000)
# Open http://localhost:8000 in browser
```

## Permissions (Android)

The app requires these permissions (granted via runtime dialogs):
- `RECORD_AUDIO` - Capture mic
- `FOREGROUND_SERVICE` - Run in background
- `MediaProjection` - Capture speaker audio (system permission)

## API Configuration

### Google Cloud Speech-to-Text

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Enable Speech-to-Text API
3. Create service account
4. Generate API key
5. Add to `web-server/.env`:
   ```
   GOOGLE_CLOUD_API_KEY=your_api_key_here
   ```

## Database

Transcriptions stored in SQLite (`web-server/transcriptions.db`):

```sql
CREATE TABLE transcriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    channel TEXT NOT NULL,  -- 'mic' or 'speaker'
    transcript TEXT NOT NULL,
    confidence REAL,
    duration INTEGER  -- milliseconds
);
```

## Testing

1. Start web server: `cd web-server && npm start`
2. Start web frontend: Open `web-frontend/index.html` in browser
3. Run Android app on device
4. Start recording in app
5. Make a call (phone or WhatsApp)
6. View live transcriptions on web dashboard

## Troubleshooting

**"Speaker audio not capturing":**
- Ensure you granted MediaProjection permission
- On Android 10+, check "Media Projection" in app permissions
- Some devices may block system audio capture

**"Transcription delayed":**
- Check Google Cloud quota
- Network latency between device and server
- Google API rate limits

**"WebSocket connection failed":**
- Ensure web server is running
- Check firewall settings
- Verify IP address in Android app code

## License

MIT License - Feel free to fork and modify!

## Credits

Built by Jonathan Soh for live sales call transcription.
