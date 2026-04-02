# Quick Reference Commands

## Web Server

```bash
cd web-server

# Install dependencies
npm install

# Start server
npm start

# Start with auto-reload (development)
npm run dev

# Check server health
curl http://localhost:3000/health

# Get all transcriptions
curl http://localhost:3000/api/transcriptions

# Get mic transcriptions only
curl http://localhost:3000/api/transcriptions?channel=mic

# Get speaker transcriptions only
curl http://localhost:3000/api/transcriptions?channel=speaker
```

## Web Frontend

```bash
cd web-frontend

# Python server
python3 -m http.server 8000

# Node.js server (install first: npm install -g serve)
npx serve .

# Then open: http://localhost:8000
```

## Android App

```bash
cd android-app

# Clean build
./gradlew clean

# Build debug APK
./gradlew assembleDebug

# Install on connected device
./gradlew installDebug

# Run tests
./gradlew test

# Check Gradle version
./gradlew --version
```

## Database

```bash
cd web-server

# Open SQLite database
sqlite3 transcriptions.db

# Query all transcriptions
SELECT * FROM transcriptions ORDER BY timestamp DESC;

# Query by channel
SELECT * FROM transcriptions WHERE channel = 'mic';

# Query by date range
SELECT * FROM transcriptions
WHERE timestamp BETWEEN datetime('now', '-1 day') AND datetime('now');

# Count transcriptions
SELECT COUNT(*) FROM transcriptions;

# Search transcripts
SELECT * FROM transcriptions WHERE transcript LIKE '%keyword%';
```

## Testing

### WebSocket Connection Test

```javascript
// Connect to mic channel
const ws = new WebSocket('ws://localhost:3000/mic');

ws.onopen = () => console.log('Connected to mic channel');
ws.onmessage = (e) => console.log('Message:', e.data);
```

### Android Device IP

```bash
# Find your PC's IP address (for Android app)

# Windows
ipconfig

# Mac/Linux
ifconfig

# Look for IPv4 address, e.g., 192.168.1.100
# Enter in Android app: ws://192.168.1.100:3000
```

## Troubleshooting

### Check if server is running
```bash
curl http://localhost:3000/health
# Should return: {"status":"ok","timestamp":"..."}
```

### Check WebSocket connection
```bash
# Using wscat
npm install -g wscat
wscat -c ws://localhost:3000/mic
```

### Check Android logs
```bash
# In Android Studio: View → Tool Windows → Logcat
# Or via adb:
adb logcat -s "RecordingService"
adb logcat -s "MainActivity"
```

### Check Google Cloud API
```bash
# Test API key (replace YOUR_KEY)
curl "https://speech.googleapis.com/v1p1beta1/speech:recognize?key=YOUR_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "config": {
      "encoding": "LINEAR16",
      "sampleRateHertz": 16000,
      "languageCode": "en-US"
    },
    "audio": {
      "uri": "gs://cloud-samples-tests/speech/brooklyn_bridge.raw"
    }
  }'
```

## Port Usage

| Port | Service | Description |
|------|---------|-------------|
| 3000 | Web Server | HTTP + WebSocket |
| 8000 | Web Frontend | Static file server (optional) |

## File Locations

| Component | Path |
|-----------|------|
| Server logs | Console output |
| Database | `web-server/transcriptions.db` |
| Android APK | `android-app/app/build/outputs/apk/` |
| Google credentials | `web-server/credentials.json` (add manually) |

## Environment Variables

Create `web-server/.env`:

```env
GOOGLE_CLOUD_API_KEY=your_api_key_here
PORT=3000
NODE_ENV=development
DB_PATH=./transcriptions.db
```

## Common Issues

### "WebSocket connection failed"
- Check server is running: `curl http://localhost:3000/health`
- Verify IP address in Android app
- Check firewall settings
- Try connecting from same device as server

### "Speaker audio not capturing"
- Ensure MediaProjection permission granted
- Check Android 10+ compatibility
- Verify system audio capture is allowed

### "Transcription delayed"
- Check Google Cloud API quota
- Verify network latency
- Test with shorter audio segments

### "Android app crashes"
- Check Logcat for errors
- Verify Android 10+ (API 29+)
- Ensure all permissions granted
- Check device storage space
