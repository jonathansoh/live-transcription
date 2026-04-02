package com.live.transcription;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.IBinder;
import android.util.Log;

import androidx.core.app.NotificationCompat;

import org.jetbrains.annotations.NotNull;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.WebSocket;
import okhttp3.WebSocketListener;
import okio.ByteString;

public class RecordingService extends Service {

    private static final String TAG = "RecordingService";
    private static final String CHANNEL_ID = "LiveTranscriptionChannel";
    private static final int NOTIFICATION_ID = 1;

    // Audio config
    private static final int SAMPLE_RATE = 16000;  // 16kHz for Google Speech-to-Text
    private static final int CHANNEL_CONFIG = AudioFormat.CHANNEL_IN_MONO;
    private static final int AUDIO_FORMAT = AudioFormat.ENCODING_PCM_16BIT;
    private static final int BUFFER_SIZE = AudioRecord.getMinBufferSize(
        SAMPLE_RATE, CHANNEL_CONFIG, AUDIO_FORMAT) * 4;

    private AudioRecord audioRecord;
    private MediaProjection mediaProjection;
    private WebSocket webSocketMic;
    private WebSocket webSocketSpeaker;

    private boolean isRecording = false;
    private OkHttpClient client;
    private MediaProjectionManager projectionManager;

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();
        client = new OkHttpClient();
        projectionManager = (MediaProjectionManager) getSystemService(Context.MEDIA_PROJECTION_SERVICE);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        startForeground(NOTIFICATION_ID, createNotification());

        String serverUrl = intent.getStringExtra("serverUrl");
        int resultCode = intent.getIntExtra("resultCode", -1);
        Intent data = intent.getParcelableExtra("data");

        if (resultCode != -1 && data != null) {
            mediaProjection = projectionManager.getMediaProjection(resultCode, data);
        }

        startRecording(serverUrl);

        return START_STICKY;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Live Transcription",
                NotificationManager.IMPORTANCE_LOW
            );
            NotificationManager manager = getSystemService(NotificationManager.class);
            manager.createNotificationChannel(channel);
        }
    }

    private Notification createNotification() {
        Intent notificationIntent = new Intent(this, MainActivity.class);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            this, 0, notificationIntent, PendingIntent.FLAG_IMMUTABLE
        );

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Live Transcription")
            .setContentText("Recording audio...")
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentIntent(pendingIntent)
            .setOngoing(true)
            .build();
    }

    private void startRecording(String serverUrl) {
        isRecording = true;

        // Connect WebSocket for mic
        connectWebSocket(serverUrl + "/mic", new WebSocketListener() {
            @NotNull
            @Override
            public void onOpen(@NotNull WebSocket webSocket, @NotNull Response response) {
                Log.d(TAG, "Mic WebSocket connected");
                webSocketMic = webSocket;
            }

            @NotNull
            @Override
            public void onMessage(@NotNull WebSocket webSocket, @NotNull String text) {
                Log.d(TAG, "Mic message: " + text);
            }

            @NotNull
            @Override
            public void onFailure(@NotNull WebSocket webSocket, @NotNull Throwable t, Response response) {
                Log.e(TAG, "Mic WebSocket error", t);
            }

            @NotNull
            @Override
            public void onClosing(@NotNull WebSocket webSocket, int code, @NotNull String reason) {
                Log.d(TAG, "Mic WebSocket closing: " + reason);
            }
        });

        // Connect WebSocket for speaker
        connectWebSocket(serverUrl + "/speaker", new WebSocketListener() {
            @NotNull
            @Override
            public void onOpen(@NotNull WebSocket webSocket, @NotNull Response response) {
                Log.d(TAG, "Speaker WebSocket connected");
                webSocketSpeaker = webSocket;
            }

            @NotNull
            @Override
            public void onMessage(@NotNull WebSocket webSocket, @NotNull String text) {
                Log.d(TAG, "Speaker message: " + text);
            }

            @NotNull
            @Override
            public void onFailure(@NotNull WebSocket webSocket, @NotNull Throwable t, Response response) {
                Log.e(TAG, "Speaker WebSocket error", t);
            }

            @NotNull
            @Override
            public void onClosing(@NotNull WebSocket webSocket, int code, @NotNull String reason) {
                Log.d(TAG, "Speaker WebSocket closing: " + reason);
            }
        });

        // Start audio recording
        new Thread(() -> {
            audioRecord = new AudioRecord(
                MediaRecorder.AudioSource.MIC,
                SAMPLE_RATE,
                CHANNEL_CONFIG,
                AUDIO_FORMAT,
                BUFFER_SIZE
            );

            audioRecord.startRecording();

            short[] audioBuffer = new short[BUFFER_SIZE / 2];
            ByteArrayOutputStream baos = new ByteArrayOutputStream();

            while (isRecording) {
                int read = audioRecord.read(audioBuffer, 0, audioBuffer.length);
                if (read > 0) {
                    // Send mic audio via WebSocket
                    if (webSocketMic != null) {
                        byte[] pcmData = shortToByte(audioBuffer, read);
                        webSocketMic.send(new ByteString(pcmData));
                    }

                    // Resample and send as speaker audio (simulated)
                    // Note: Real speaker audio capture requires MediaRecorder with screen capture
                    if (webSocketSpeaker != null) {
                        // For now, send same audio as speaker (will be replaced with actual capture)
                        byte[] pcmData = shortToByte(audioBuffer, read);
                        webSocketSpeaker.send(new ByteString(pcmData));
                    }
                }
            }

            audioRecord.stop();
            audioRecord.release();
        }).start();
    }

    private void connectWebSocket(String url, WebSocketListener listener) {
        Request request = new Request.Builder()
            .url(url)
            .build();
        WebSocket ws = client.newWebSocket(request, listener);
    }

    private byte[] shortToByte(short[] shorts, int length) {
        ByteBuffer buffer = ByteBuffer.allocate(length * 2);
        buffer.order(ByteOrder.LITTLE_ENDIAN);
        for (int i = 0; i < length; i++) {
            buffer.putShort(shorts[i]);
        }
        return buffer.array();
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        isRecording = false;

        if (audioRecord != null) {
            audioRecord.stop();
            audioRecord.release();
        }

        if (webSocketMic != null) {
            webSocketMic.close(1000, "Service stopping");
        }
        if (webSocketSpeaker != null) {
            webSocketSpeaker.close(1000, "Service stopping");
        }

        if (mediaProjection != null) {
            mediaProjection.stop();
        }
    }
}
