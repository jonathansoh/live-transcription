# Quick Setup Guide

## 1. Prerequisites

- **Android Studio** (latest version)
- **Node.js** v18+ and npm
- **Google Cloud Account** with Speech-to-Text API enabled

## 2. Google Cloud Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing
3. Navigate to **APIs & Services** → **Library**
4. Search for "Speech-to-Text API" and enable it
5. Go to **APIs & Services** → **Credentials**
6. Create credentials:
   - Option A: Service Account JSON (recommended for production)
   - Option B: API Key (easier for testing)

### Option A: Service Account JSON (Recommended)
1. Click "Create Credentials" → "Service Account"
2. Give it a name (e.g., "live-transcription")
3. Grant role: "Cloud Speech-to-Text API User"
4. Create key and download JSON file
5. Save to `web-server/credentials.json`
6. Update `web-server/server.js`:
   ```javascript
   const speechClient = new SpeechClient({
     keyFilename: './credentials.json'
   });
   ```

### Option B: API Key (For Testing)
1. Click "Create Credentials" → "API Key"
2. Copy the API key
3. Create `web-server/.env`:
   ```
   GOOGLE_CLOUD_API_KEY=your_api_key_here
   ```
4. Update `web-server/server.js`:
   ```javascript
   const speechClient = new SpeechClient({
     apiKey: process.env.GOOGLE_CLOUD_API_KEY
   });
   ```

## 3. Web Server Setup

```bash
cd web-server
npm install
cp .env.example .env
# Edit .env with your Google API key
npm start
```

Server should start on `http://localhost:3000`

## 4. Android App Setup

1. **Open in Android Studio:**
   ```bash
   cd android-app
   # Open in Android Studio
   ```

2. **Sync Gradle:**
   - Click "Sync Now" when prompted
   - Wait for Gradle sync to complete

3. **Connect Device:**
   - Enable USB debugging on Android device
   - Connect via USB
   - Select device in Android Studio

4. **Run App:**
   - Click the green "Run" button (▶️)
   - Or press `Shift + F10`

5. **Configure Server URL:**
   - In the app, enter your server URL
   - Default: `ws://192.168.1.100:3000` (replace with your PC's IP)
   - To find your PC's IP:
     - Windows: Run `ipconfig` in cmd
     - Mac/Linux: Run `ifconfig` in terminal

6. **Grant Permissions:**
   - App will request audio recording permission
   - Click "Allow"
   - App will request screen capture permission (for speaker audio)
   - Click "Start Now" and "Allow"

## 5. Web Frontend Setup

```bash
cd web-frontend
# Serve with any HTTP server:
python3 -m http.server 8000
# OR
npx serve .
```

Open `http://localhost:8000` in browser

## 6. Testing

1. Start web server: `cd web-server && npm start`
2. Start web frontend: Open `http://localhost:8000`
3. Run Android app on device
4. Click "Start Recording" in app
5. Grant all permissions
6. Make a call (phone or WhatsApp)
7. Watch live transcriptions on web dashboard

## Troubleshooting

### "WebSocket connection failed"
- Ensure web server is running
- Check IP address in Android app matches your PC
- Verify firewall allows port 3000
- Try: `curl http://localhost:3000/health` to test server

### "Speaker audio not capturing"
- Ensure you granted MediaProjection permission
- On Android 10+, check "Media Projection" in app settings
- Some devices may block system audio capture

### "Transcription delayed or not working"
- Check Google Cloud API quota
- Verify API key is valid
- Check server logs for errors
- Test with Google Cloud Speech-to-Text samples

### "Android app crashes"
- Check Logcat in Android Studio for errors
- Verify Android 10+ (API 29+)
- Ensure all permissions granted

## Architecture Diagram

```
┌─────────────────┐
│  Android App    │
│  (Mic + Speaker)│
└────────┬────────┘
         │ WebSocket
         │
┌────────▼────────┐
│  Node.js Server │
│  - WebSocket    │
│  - Google STT   │
│  - SQLite DB    │
└────────┬────────┘
         │ WebSocket
         │
┌────────▼────────┐
│  Web Frontend   │
│  (Live Display) │
└─────────────────┘
```

## Next Steps

1. Test with phone calls
2. Test with WhatsApp calls
3. Check transcriptions in database
4. Export transcripts
5. Deploy web server to cloud (e.g., Heroku, AWS)
6. Build APK for distribution

## Support

For issues or questions, check:
- [Google Cloud Speech-to-Text Docs](https://cloud.google.com/speech-to-text/docs)
- [WebSocket API](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket)
- [Android AudioRecord](https://developer.android.com/reference/android/media/AudioRecord)
