package com.tj.audioplayer;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.Context;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.os.ParcelFileDescriptor;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Size;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.util.HashMap;
import java.util.Map;

public class TJMediaScanner {

    public static JSArray scanLocalAudio(Context context) {
        JSArray trackList = new JSArray();
        ContentResolver resolver = context.getContentResolver();

        Uri uri = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;
        String selection = "(" + MediaStore.Audio.Media.IS_MUSIC + " != 0 OR "
                + MediaStore.Audio.Media.DURATION + " > 10000) AND ("
                + MediaStore.Audio.Media.MIME_TYPE + " LIKE 'audio/%' OR "
                + MediaStore.Audio.Media.DATA + " LIKE '%.mp3' OR "
                + MediaStore.Audio.Media.DATA + " LIKE '%.m4a' OR "
                + MediaStore.Audio.Media.DATA + " LIKE '%.flac' OR "
                + MediaStore.Audio.Media.DATA + " LIKE '%.wav' OR "
                + MediaStore.Audio.Media.DATA + " LIKE '%.ogg' OR "
                + MediaStore.Audio.Media.DATA + " LIKE '%.opus' OR "
                + MediaStore.Audio.Media.DATA + " LIKE '%.aac')";
        String sortOrder = MediaStore.Audio.Media.TITLE + " ASC";

        String[] projection = {
                MediaStore.Audio.Media._ID,
                MediaStore.Audio.Media.TITLE,
                MediaStore.Audio.Media.ARTIST,
                MediaStore.Audio.Media.ALBUM,
                MediaStore.Audio.Media.DURATION,
                MediaStore.Audio.Media.MIME_TYPE,
                MediaStore.Audio.Media.DATA,
                MediaStore.Audio.Media.TRACK,
                MediaStore.Audio.Media.YEAR,
                MediaStore.Audio.Media.SIZE,
                MediaStore.Audio.Media.ALBUM_ID
        };

        File cacheDir = new File(context.getCacheDir(), "albumart");
        if (!cacheDir.exists()) {
            cacheDir.mkdirs();
        }

        Map<Long, String> albumArtPathCache = new HashMap<>();

        try (Cursor cursor = resolver.query(uri, projection, selection, null, sortOrder)) {
            if (cursor != null && cursor.moveToFirst()) {
                int idCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID);
                int titleCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE);
                int artistCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST);
                int albumCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM);
                int durationCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DURATION);
                int mimeCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.MIME_TYPE);
                int dataCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DATA);
                int trackCol = cursor.getColumnIndex(MediaStore.Audio.Media.TRACK);
                int yearCol = cursor.getColumnIndex(MediaStore.Audio.Media.YEAR);
                int albumIdCol = cursor.getColumnIndex(MediaStore.Audio.Media.ALBUM_ID);

                do {
                    long id = cursor.getLong(idCol);
                    String title = cursor.getString(titleCol);
                    String artist = cursor.getString(artistCol);
                    String album = cursor.getString(albumCol);
                    long durationMs = cursor.getLong(durationCol);
                    String mimeType = cursor.getString(mimeCol);
                    String dataPath = cursor.getString(dataCol);

                    if (durationMs < 5000) {
                        // Skip very short clips / notification tones
                        continue;
                    }

                    Uri contentUri = ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, id);
                    long albumId = albumIdCol >= 0 ? cursor.getLong(albumIdCol) : -1;

                    JSObject track = new JSObject();
                    track.put("id", "native_" + id);
                    track.put("title", (title != null && !title.isEmpty()) ? title : extractFilename(dataPath));
                    track.put("artist", (artist != null && !artist.equals("<unknown>")) ? artist : "Unknown Artist");
                    track.put("album", (album != null && !album.isEmpty()) ? album : "Unknown Album");
                    track.put("duration", durationMs / 1000.0);
                    track.put("uri", contentUri.toString());
                    track.put("dataPath", dataPath);
                    track.put("mimeType", mimeType);
                    track.put("albumId", albumId);

                    // Extract Folder Path
                    String folder = "Music";
                    if (dataPath != null) {
                        File f = new File(dataPath);
                        if (f.getParentFile() != null) {
                            folder = f.getParentFile().getName();
                        }
                    }
                    track.put("folder", folder);

                    int trackNum = trackCol >= 0 ? cursor.getInt(trackCol) : 0;
                    int year = yearCol >= 0 ? cursor.getInt(yearCol) : 0;
                    track.put("trackNumber", trackNum);
                    track.put("year", year);

                    // Codec Detection
                    String codec = "PCM";
                    if (mimeType != null) {
                        if (mimeType.contains("flac")) codec = "FLAC";
                        else if (mimeType.contains("mp3") || mimeType.contains("mpeg")) codec = "MP3";
                        else if (mimeType.contains("wav")) codec = "WAV";
                        else if (mimeType.contains("aac") || mimeType.contains("mp4") || mimeType.contains("m4a")) codec = "M4A";
                        else if (mimeType.contains("ogg") || mimeType.contains("opus")) codec = "OGG";
                        else if (mimeType.contains("alac")) codec = "ALAC";
                    }
                    track.put("codec", codec);

                    // Fast Lightweight Album Art Caching to Disk (Per-Track Primary)
                    String artPath = null;
                    File trkArtFile = new File(cacheDir, "trk_" + id + ".jpg");
                    if (trkArtFile.exists() && trkArtFile.length() > 0) {
                        artPath = trkArtFile.getAbsolutePath();
                    } else if (trackList.length() < 50) {
                        // Extract eagerly for first 50 tracks so they have covers immediately!
                        String extracted = extractArtworkToFile(context, contentUri, dataPath, albumId, trkArtFile);
                        if (extracted != null) {
                            artPath = extracted;
                        }
                    }

                    if (artPath != null) {
                        track.put("artworkPath", artPath);
                        track.put("artworkUri", "file://" + artPath);
                        track.put("hasArtwork", true);
                    } else {
                        track.put("hasArtwork", false);
                    }

                    trackList.put(track);
                } while (cursor.moveToNext());
            }
        } catch (Exception e) {
            e.printStackTrace();
        }

        // Kick off gentle background extraction per track so subsequent views load genuine covers
        startBackgroundArtworkExtraction(context);

        return trackList;
    }

    private static volatile boolean isBackgroundCachingRunning = false;

    private static void startBackgroundArtworkExtraction(Context context) {
        if (isBackgroundCachingRunning) return;
        isBackgroundCachingRunning = true;

        Thread bgThread = new Thread(() -> {
            try {
                File cacheDir = new File(context.getCacheDir(), "albumart");
                ContentResolver resolver = context.getContentResolver();
                String[] proj = {
                    MediaStore.Audio.Media._ID,
                    MediaStore.Audio.Media.ALBUM_ID,
                    MediaStore.Audio.Media.ALBUM,
                    MediaStore.Audio.Media.DATA
                };
                String sel = MediaStore.Audio.Media.IS_MUSIC + " != 0 OR " + MediaStore.Audio.Media.DURATION + " > 10000";

                try (Cursor c = resolver.query(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, proj, sel, null, null)) {
                    if (c != null && c.moveToFirst()) {
                        int idCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media._ID);
                        int albCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM_ID);
                        int albumCol = c.getColumnIndex(MediaStore.Audio.Media.ALBUM);
                        int dataCol = c.getColumnIndexOrThrow(MediaStore.Audio.Media.DATA);

                        do {
                            long id = c.getLong(idCol);
                            long albumId = albCol >= 0 ? c.getLong(albCol) : -1;
                            String album = albumCol >= 0 ? c.getString(albumCol) : null;
                            String dataPath = c.getString(dataCol);

                            File target = new File(cacheDir, "trk_" + id + ".jpg");
                            if (!target.exists() || target.length() == 0) {
                                Uri contentUri = ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, id);
                                extractArtworkToFile(context, contentUri, dataPath, albumId, target);
                                try { Thread.sleep(10); } catch (InterruptedException ignored) {}
                            }
                        } while (c.moveToNext());
                    }
                }
            } catch (Throwable t) {
                t.printStackTrace();
            } finally {
                isBackgroundCachingRunning = false;
            }
        });
        bgThread.setDaemon(true);
        bgThread.setPriority(Thread.MIN_PRIORITY);
        bgThread.start();
    }

    private static String extractFilename(String path) {
        if (path == null) return "Unknown Track";
        int idx = path.lastIndexOf('/');
        if (idx >= 0 && idx < path.length() - 1) {
            String name = path.substring(idx + 1);
            int dotIdx = name.lastIndexOf('.');
            return dotIdx > 0 ? name.substring(0, dotIdx) : name;
        }
        return path;
    }

    public static String extractArtworkToFile(Context context, Uri contentUri, String dataPath, long albumId, File targetFile) {
        // Strategy 1: Direct MediaMetadataRetriever on contentUri (extract genuine embedded ID3 APIC picture)
        if (contentUri != null) {
            try {
                MediaMetadataRetriever retriever = new MediaMetadataRetriever();
                try {
                    retriever.setDataSource(context, contentUri);
                    byte[] picture = retriever.getEmbeddedPicture();
                    if (picture != null && picture.length > 0) {
                        if (savePictureToFile(picture, targetFile)) {
                            return targetFile.getAbsolutePath();
                        }
                    }
                } finally {
                    try { retriever.release(); } catch (Throwable ignored) {}
                }
            } catch (Throwable ignored) {}
        }

        // Strategy 2: Android 10+ MediaStore ContentResolver thumbnail
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && contentUri != null) {
            try {
                Bitmap thumb = context.getContentResolver().loadThumbnail(contentUri, new Size(384, 384), null);
                if (thumb != null) {
                    if (saveBitmapToFile(thumb, targetFile)) {
                        return targetFile.getAbsolutePath();
                    }
                }
            } catch (Throwable ignored) {}
        }

        // Strategy 3: Direct File Path
        if (dataPath != null) {
            try {
                File f = new File(dataPath);
                if (f.exists() && f.canRead()) {
                    MediaMetadataRetriever retriever = new MediaMetadataRetriever();
                    try {
                        retriever.setDataSource(dataPath);
                        byte[] picture = retriever.getEmbeddedPicture();
                        if (picture != null && picture.length > 0) {
                            if (savePictureToFile(picture, targetFile)) {
                                return targetFile.getAbsolutePath();
                            }
                        }
                    } finally {
                        try { retriever.release(); } catch (Throwable ignored) {}
                    }
                }
            } catch (Throwable ignored) {}
        }

        return null;
    }

    public static String extractArtworkAsBase64(Context context, Uri contentUri, String dataPath, long albumId) {
        // Strategy 1: retriever.setDataSource(context, contentUri)
        if (contentUri != null) {
            try {
                MediaMetadataRetriever retriever = new MediaMetadataRetriever();
                try {
                    retriever.setDataSource(context, contentUri);
                    byte[] picture = retriever.getEmbeddedPicture();
                    if (picture != null && picture.length > 0) {
                        String base64 = encodePicture(picture);
                        if (base64 != null) return base64;
                    }
                } finally {
                    try { retriever.release(); } catch (Throwable ignored) {}
                }
            } catch (Throwable ignored) {}
        }

        // Strategy 2: ParcelFileDescriptor
        if (contentUri != null) {
            try (ParcelFileDescriptor pfd = context.getContentResolver().openFileDescriptor(contentUri, "r")) {
                if (pfd != null) {
                    MediaMetadataRetriever retriever = new MediaMetadataRetriever();
                    try {
                        retriever.setDataSource(pfd.getFileDescriptor());
                        byte[] picture = retriever.getEmbeddedPicture();
                        if (picture != null && picture.length > 0) {
                            String base64 = encodePicture(picture);
                            if (base64 != null) return base64;
                        }
                    } finally {
                        try { retriever.release(); } catch (Throwable ignored) {}
                    }
                }
            } catch (Throwable ignored) {}
        }

        // Strategy 3: Direct file path
        if (dataPath != null) {
            try {
                File f = new File(dataPath);
                if (f.exists() && f.canRead()) {
                    MediaMetadataRetriever retriever = new MediaMetadataRetriever();
                    try {
                        retriever.setDataSource(dataPath);
                        byte[] picture = retriever.getEmbeddedPicture();
                        if (picture != null && picture.length > 0) {
                            String base64 = encodePicture(picture);
                            if (base64 != null) return base64;
                        }
                    } finally {
                        try { retriever.release(); } catch (Throwable ignored) {}
                    }
                }
            } catch (Throwable ignored) {}
        }

        // Strategy 4: Android 10+ MediaStore thumbnail
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && contentUri != null) {
            try {
                Bitmap thumb = context.getContentResolver().loadThumbnail(contentUri, new Size(512, 512), null);
                if (thumb != null) {
                    ByteArrayOutputStream baos = new ByteArrayOutputStream();
                    thumb.compress(Bitmap.CompressFormat.JPEG, 85, baos);
                    thumb.recycle();
                    return "data:image/jpeg;base64," + Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
                }
            } catch (Throwable ignored) {}
        }

        return null;
    }

    private static boolean savePictureToFile(byte[] picture, File targetFile) {
        try {
            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(picture, 0, picture.length, opts);
            int sample = 1;
            while ((opts.outWidth / sample) > 384 || (opts.outHeight / sample) > 384) {
                sample *= 2;
            }
            opts.inSampleSize = sample;
            opts.inJustDecodeBounds = false;
            Bitmap bmp = BitmapFactory.decodeByteArray(picture, 0, picture.length, opts);
            if (bmp != null) {
                return saveBitmapToFile(bmp, targetFile);
            }
        } catch (Throwable ignored) {}
        return false;
    }

    private static boolean saveBitmapToFile(Bitmap bmp, File targetFile) {
        try (FileOutputStream fos = new FileOutputStream(targetFile)) {
            bmp.compress(Bitmap.CompressFormat.JPEG, 82, fos);
            fos.flush();
            bmp.recycle();
            return true;
        } catch (Throwable ignored) {
            return false;
        }
    }

    private static String encodePicture(byte[] picture) {
        try {
            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(picture, 0, picture.length, opts);
            int sample = 1;
            while ((opts.outWidth / sample) > 512 || (opts.outHeight / sample) > 512) {
                sample *= 2;
            }
            opts.inSampleSize = sample;
            opts.inJustDecodeBounds = false;
            Bitmap bmp = BitmapFactory.decodeByteArray(picture, 0, picture.length, opts);
            if (bmp != null) {
                ByteArrayOutputStream baos = new ByteArrayOutputStream();
                bmp.compress(Bitmap.CompressFormat.JPEG, 85, baos);
                bmp.recycle();
                return "data:image/jpeg;base64," + Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
            }
        } catch (Throwable ignored) {}
        return null;
    }
}
