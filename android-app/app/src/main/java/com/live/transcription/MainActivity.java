package com.live.transcription;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.widget.Button;
import android.widget.EditText;
import android.widget.TextView;
import android.widget.Toast;

import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;

import pub.devrel.easypermissions.EasyPermissions;

public class MainActivity extends AppCompatActivity {

    private static final int PERMISSIONS_REQUEST = 1001;
    private static final int MEDIA_PROJECTION_REQUEST = 1002;
    private static final int OVERLAY_PERMISSION_REQUEST = 1003;

    private Button btnStartRecording;
    private Button btnStopRecording;
    private EditText etServerUrl;
    private TextView tvStatus;

    private MediaProjectionManager projectionManager;
    private boolean isRecording = false;
    private int resultCode;
    private Intent data;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        initViews();
        setupProjectionManager();
        requestPermissions();

        btnStartRecording.setOnClickListener(v -> {
            if (!isRecording) {
                startRecording();
            }
        });

        btnStopRecording.setOnClickListener(v -> {
            if (isRecording) {
                stopRecording();
            }
        });
    }

    private void initViews() {
        btnStartRecording = findViewById(R.id.btnStartRecording);
        btnStopRecording = findViewById(R.id.btnStopRecording);
        etServerUrl = findViewById(R.id.etServerUrl);
        tvStatus = findViewById(R.id.tvStatus);

        // Default server URL
        etServerUrl.setText("ws://192.168.1.100:3000");
        btnStopRecording.setEnabled(false);
    }

    private void setupProjectionManager() {
        projectionManager = (MediaProjectionManager) getSystemService(Context.MEDIA_PROJECTION_SERVICE);
    }

    private void requestPermissions() {
        String[] perms = {
            Manifest.permission.RECORD_AUDIO,
            Manifest.permission.POST_NOTIFICATIONS
        };

        if (!EasyPermissions.hasPermissions(this, perms)) {
            EasyPermissions.requestPermissions(
                this,
                "Audio recording permission is required",
                PERMISSIONS_REQUEST,
                perms
            );
        }

        // Check overlay permission
        if (!Settings.canDrawOverlays(this)) {
            Intent intent = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:" + getPackageName()));
            startActivityForResult(intent, OVERLAY_PERMISSION_REQUEST);
        }
    }

    private void startRecording() {
        // Request MediaProjection permission
        Intent projectionIntent = projectionManager.createScreenCaptureIntent();
        startActivityForResult(projectionIntent, MEDIA_PROJECTION_REQUEST);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);

        if (requestCode == MEDIA_PROJECTION_REQUEST) {
            if (resultCode == Activity.RESULT_OK && data != null) {
                this.resultCode = resultCode;
                this.data = data;
                startRecordingService();
            } else {
                Toast.makeText(this, "MediaProjection permission denied", Toast.LENGTH_LONG).show();
                tvStatus.setText("Status: Permission denied");
            }
        }
    }

    private void startRecordingService() {
        String serverUrl = etServerUrl.getText().toString();

        if (serverUrl.isEmpty()) {
            Toast.makeText(this, "Please enter server URL", Toast.LENGTH_LONG).show();
            return;
        }

        Intent serviceIntent = new Intent(this, RecordingService.class);
        serviceIntent.putExtra("serverUrl", serverUrl);
        serviceIntent.putExtra("resultCode", resultCode);
        serviceIntent.putExtra("data", data);

        startForegroundService(serviceIntent);

        isRecording = true;
        btnStartRecording.setEnabled(false);
        btnStopRecording.setEnabled(true);
        tvStatus.setText("Status: Recording...");

        Toast.makeText(this, "Recording started", Toast.LENGTH_SHORT).show();
    }

    private void stopRecording() {
        Intent serviceIntent = new Intent(this, RecordingService.class);
        stopService(serviceIntent);

        isRecording = false;
        btnStartRecording.setEnabled(true);
        btnStopRecording.setEnabled(false);
        tvStatus.setText("Status: Stopped");

        Toast.makeText(this, "Recording stopped", Toast.LENGTH_SHORT).show();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        EasyPermissions.onRequestPermissionsResult(requestCode, permissions, grantResults, this);
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (isRecording) {
            stopRecording();
        }
    }
}
