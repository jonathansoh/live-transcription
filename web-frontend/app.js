// WebSocket connection
const WS_URL = 'ws://localhost:3000/ws';
let ws = null;

// State
let isConnected = false;
let transcriptions = {
  mic: [],
  speaker: []
};
let recordingStartTime = null;
let recordingTimer = null;

// DOM elements
const statusText = document.getElementById('statusText');
const connectionStatus = document.getElementById('connectionStatus');
const micTranscription = document.getElementById('micTranscription');
const speakerTranscription = document.getElementById('speakerTranscription');
const totalCount = document.getElementById('totalCount');
const recordingTime = document.getElementById('recordingTime');
const btnExport = document.getElementById('btnExport');
const btnClear = document.getElementById('btnClear');
const btnHistory = document.getElementById('btnHistory');

// Initialize
function init() {
  connectWebSocket();
  setupEventListeners();
  updateStats();
}

// WebSocket connection
function connectWebSocket() {
  ws = new WebSocket(WS_URL);

  ws.onopen = () => {
    isConnected = true;
    updateConnectionStatus('Connected');
    console.log('WebSocket connected');
  };

  ws.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      handleTranscription(data);
    } catch (error) {
      console.error('Error parsing message:', error);
    }
  };

  ws.onclose = () => {
    isConnected = false;
    updateConnectionStatus('Disconnected');
    console.log('WebSocket disconnected');

    // Reconnect after 3 seconds
    setTimeout(connectWebSocket, 3000);
  };

  ws.onerror = (error) => {
    console.error('WebSocket error:', error);
    updateConnectionStatus('Error');
  };
}

// Handle incoming transcription
function handleTranscription(data) {
  const { channel, transcript, isFinal, timestamp } = data;

  if (channel === 'mic' || channel === 'speaker') {
    transcriptions[channel].push({
      transcript,
      isFinal,
      timestamp
    });

    // Update UI
    updateTranscriptionUI(channel);

    // Update stats
    updateStats();

    // Start recording timer if first transcript
    if (!recordingStartTime && isFinal) {
      startRecordingTimer();
    }
  }
}

// Update transcription UI
function updateTranscriptionUI(channel) {
  const container = channel === 'mic' ? micTranscription : speakerTranscription;
  const transcripts = transcriptions[channel];

  // Clear placeholder if exists
  const placeholder = container.querySelector('.placeholder');
  if (placeholder && transcripts.length > 0) {
    placeholder.remove();
  }

  // Get latest transcripts (last 10)
  const recent = transcripts.slice(-10);
  const html = recent.map(t => {
    const className = t.isFinal ? 'final' : 'interim';
    return `<span class="${className}">${t.transcript}</span>`;
  }).join(' ');

  container.innerHTML = html;

  // Scroll to bottom
  container.scrollTop = container.scrollHeight;
}

// Update connection status
function updateConnectionStatus(status) {
  statusText.textContent = status;
  connectionStatus.classList.remove('connected', 'disconnected', 'error');

  switch (status) {
    case 'Connected':
      connectionStatus.classList.add('connected');
      break;
    case 'Disconnected':
      connectionStatus.classList.add('disconnected');
      break;
    case 'Error':
      connectionStatus.classList.add('error');
      break;
  }
}

// Update statistics
function updateStats() {
  const total = transcriptions.mic.length + transcriptions.speaker.length;
  totalCount.textContent = total;
}

// Start recording timer
function startRecordingTimer() {
  recordingStartTime = Date.now();

  recordingTimer = setInterval(() => {
    const elapsed = Math.floor((Date.now() - recordingStartTime) / 1000);
    const minutes = Math.floor(elapsed / 60);
    const seconds = elapsed % 60;
    recordingTime.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }, 1000);
}

// Setup event listeners
function setupEventListeners() {
  btnExport.addEventListener('click', exportTranscripts);
  btnClear.addEventListener('click', clearTranscripts);
  btnHistory.addEventListener('click', viewHistory);
}

// Export transcripts
function exportTranscripts() {
  const allTranscriptions = [];

  // Combine both channels with timestamps
  transcriptions.mic.forEach(t => {
    allTranscriptions.push({
      ...t,
      channel: 'Mic (Sales Agent)'
    });
  });

  transcriptions.speaker.forEach(t => {
    allTranscriptions.push({
      ...t,
      channel: 'Speaker (Customer)'
    });
  });

  // Sort by timestamp
  allTranscriptions.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

  // Generate text content
  const content = allTranscriptions.map(t => {
    return `[${new Date(t.timestamp).toLocaleTimeString()}] ${t.channel}: ${t.transcript}`;
  }).join('\n');

  // Create and download file
  const blob = new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `transcript-${new Date().toISOString().split('T')[0]}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Clear transcripts
function clearTranscripts() {
  if (confirm('Are you sure you want to clear all transcripts?')) {
    transcriptions.mic = [];
    transcriptions.speaker = [];

    micTranscription.innerHTML = '<p class="placeholder">Waiting for audio...</p>';
    speakerTranscription.innerHTML = '<p class="placeholder">Waiting for audio...</p>';

    updateStats();

    if (recordingTimer) {
      clearInterval(recordingTimer);
      recordingStartTime = null;
      recordingTime.textContent = '0:00';
    }
  }
}

// View history
async function viewHistory() {
  try {
    const response = await fetch('http://localhost:3000/api/transcriptions?limit=50');
    const result = await response.json();

    if (result.success) {
      const historyWindow = window.open('', '_blank', 'width=800,height=600');
      historyWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Transcription History</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 10px; text-align: left; }
            th { background-color: #4CAF50; color: white; }
            .mic { color: #2196F3; }
            .speaker { color: #FF9800; }
          </style>
        </head>
        <body>
          <h1>Transcription History</h1>
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Channel</th>
                <th>Transcript</th>
              </tr>
            </thead>
            <tbody>
              ${result.data.map(row => `
                <tr>
                  <td>${new Date(row.timestamp).toLocaleString()}</td>
                  <td class="${row.channel}">${row.channel.toUpperCase()}</td>
                  <td>${row.transcript}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </body>
        </html>
      `);
      historyWindow.document.close();
    }
  } catch (error) {
    console.error('Error fetching history:', error);
    alert('Failed to fetch history. Make sure the server is running.');
  }
}

// Initialize on load
document.addEventListener('DOMContentLoaded', init);
