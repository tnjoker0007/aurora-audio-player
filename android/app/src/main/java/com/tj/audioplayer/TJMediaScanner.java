package com.tj.audioplayer;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.Context;
import android.database.Cursor;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.provider.MediaStore;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import java.io.File;
import java.io.FileOutputStream;

public class TJMediaScanner {

    public static JSArray scanLocalAudio(Context context) {
        JSArray trackList = new JSArray();
        ContentResolver resolver = context.getContentResolver();

        Uri uri = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;
        String selection = MediaStore.Audio.Media.IS_MUSIC + "!= 0";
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
                MediaStore.Audio.Media.SIZE
        };

        File artCacheDir = new File(context.getCacheDir(), "tj_album_art");
        if (!artCacheDir.exists()) artCacheDir.mkdirs();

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

                do {
                    long id = cursor.getLong(idCol);
                    String title = cursor.getString(titleCol);
                    String artist = cursor.getString(artistCol);
                    String album = cursor.getString(albumCol);
                    long durationMs = cursor.getLong(durationCol);
                    String mimeType = cursor.getString(mimeCol);
                    String dataPath = cursor.getString(dataCol);

                    if (durationMs < 5000) {
                        // Skip short audio clips / notifications
                        continue;
                    }

                    Uri contentUri = ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, id);

                    JSObject track = new JSObject();
                    track.put("id", "native_" + id);
                    track.put("title", (title != null && !title.isEmpty()) ? title : extractFilename(dataPath));
                    track.put("artist", (artist != null && !artist.equals("<unknown>")) ? artist : "Unknown Artist");
                    track.put("album", (album != null && !album.isEmpty()) ? album : "Unknown Album");
                    track.put("duration", durationMs / 1000.0);
                    track.put("uri", contentUri.toString());
                    track.put("dataPath", dataPath);
                    track.put("mimeType", mimeType);

                    // Extract Folder Path
                    String folder = "Music";
                    if (dataPath != null) {
                        File f = new File(dataPath);
                        if (f.getParentFile() != null) {
                            folder = f.getParentFile().getName();
                        }
                    }
                    track.put("folder", folder);

                    // Extract Track Number & Year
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

                    // Extract embedded metadata & artwork via MediaMetadataRetriever
                    String artworkPath = extractEmbeddedArtwork(context, contentUri, id, artCacheDir, dataPath);
                    track.put("artwork", artworkPath);

                    trackList.put(track);
                } while (cursor.moveToNext());
            }
        } catch (Exception e) {
            e.printStackTrace();
        }

        return trackList;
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

    private static String extractEmbeddedArtwork(Context context, Uri contentUri, long id, File artCacheDir, String dataPath) {
        File artFile = new File(artCacheDir, "art_" + id + ".jpg");
        if (artFile.exists() && artFile.length() > 0) {
            return "file://" + artFile.getAbsolutePath();
        }

        MediaMetadataRetriever retriever = new MediaMetadataRetriever();
        try {
            retriever.setDataSource(context, contentUri);
            byte[] picture = retriever.getEmbeddedPicture();
            if (picture != null && picture.length > 0) {
                FileOutputStream fos = new FileOutputStream(artFile);
                fos.write(picture);
                fos.flush();
                fos.close();
                retriever.release();
                return "file://" + artFile.getAbsolutePath();
            }
            retriever.release();
        } catch (Exception ignored) {}

        // Fallback: check folder for cover.jpg, folder.jpg, album.jpg
        if (dataPath != null) {
            try {
                File audioFile = new File(dataPath);
                File dir = audioFile.getParentFile();
                if (dir != null && dir.exists()) {
                    String[] names = {"cover.jpg", "folder.jpg", "album.jpg", "cover.png", "folder.png", "album.png"};
                    for (String name : names) {
                        File img = new File(dir, name);
                        if (img.exists()) {
                            return "file://" + img.getAbsolutePath();
                        }
                    }
                }
            } catch (Exception ignored) {}
        }

        return null;
    }
}
