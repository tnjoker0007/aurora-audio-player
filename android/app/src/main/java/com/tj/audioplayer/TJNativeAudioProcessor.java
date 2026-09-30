package com.tj.audioplayer;

import androidx.media3.common.C;
import androidx.media3.common.audio.AudioProcessor;
import androidx.media3.common.audio.BaseAudioProcessor;
import java.nio.ByteBuffer;
import java.util.Arrays;

public class TJNativeAudioProcessor extends BaseAudioProcessor {

    private volatile boolean masterEnabled = true;
    private volatile boolean abModeBypass = false;
    private volatile float preampGainLinear = 1.0f; // 0 dB

    // 20-Band EQ Frequencies (Hz)
    public static final float[] FREQUENCIES = {
            20f, 31f, 50f, 80f, 125f, 200f, 315f, 500f, 800f, 1250f,
            2000f, 3150f, 5000f, 8000f, 10000f, 12500f, 14000f, 16000f, 18000f, 20000f
    };
    private final float[] eqGains = new float[20]; // dB
    private volatile float[] shadowEqGains = new float[20]; // Double-buffered thread-safe read array
    private static final int MAX_CHANNELS = 16;
    private final BiquadFilter[][] eqFilters = new BiquadFilter[20][MAX_CHANNELS]; // [band][channel]

    // Bass & Treble
    private volatile float bassGainDb = 0.0f;
    private volatile float bassCutoff = 80.0f;
    private final BiquadFilter[] bassFilter = new BiquadFilter[MAX_CHANNELS];

    private volatile float trebleGainDb = 0.0f;
    private volatile float trebleCutoff = 10000.0f;
    private final BiquadFilter[] trebleFilter = new BiquadFilter[MAX_CHANNELS];

    // Loudness (Fletcher-Munson / ISO 226 equal-loudness contour)
    private volatile boolean loudnessEnabled = false;
    private volatile float loudnessGainDb = 0.0f;
    private final BiquadFilter[] loudnessLowShelf = new BiquadFilter[MAX_CHANNELS];
    private final BiquadFilter[] loudnessHighShelf = new BiquadFilter[MAX_CHANNELS];

    // Stereo-Only Processors (Mid/Side, Balance, BS2B Crossfeed)
    private volatile float stereoWidth = 1.0f; // 100%
    private volatile float stereoBalance = 0.0f; // -1.0 (Left) to +1.0 (Right)
    private volatile float crossfeedDepth = 0.0f; // 0%

    // Dedicated Dynamic Envelope Compressor
    private volatile boolean compEnabled = true;
    private volatile float compThresholdDb = -12.0f;
    private volatile float compRatio = 4.0f;
    private volatile float compAttackMs = 10.0f;
    private volatile float compReleaseMs = 100.0f;
    private volatile float compMakeupGainDb = 0.0f;
    private float compEnvelope = 0.0f;
    private float compAttackCoeff = 0.01f;
    private float compReleaseCoeff = 0.001f;

    // Dedicated Peak Limiter (-1.0 dB ceiling protection)
    private volatile boolean limiterEnabled = true;
    private volatile float limiterCeilingDb = -1.0f;
    private volatile float limiterCeilingLinear = 0.89125f; // 10^(-1/20)
    private float limEnvelope = 0.0f;
    private float limAttackCoeff = 0.05f;
    private float limReleaseCoeff = 0.001f;

    // Analyser Multichannel Snapshot Buffer (512 samples per channel snapshot)
    private static final int SNAPSHOT_SIZE = 512;
    private final float[] analyserSnapshot = new float[SNAPSHOT_SIZE];
    private volatile int snapshotWritePos = 0;

    // Preallocated buffers for zero-GC real-time rendering (up to 16 channels, 16384 frames)
    private final float[][] channelSamples = new float[MAX_CHANNELS][16384];

    // Format metrics
    private volatile int currentSampleRate = 48000;
    private volatile int currentChannelCount = 2;
    private volatile int currentEncoding = C.ENCODING_PCM_16BIT;

    public TJNativeAudioProcessor() {
        for (int ch = 0; ch < MAX_CHANNELS; ch++) {
            for (int b = 0; b < 20; b++) {
                eqFilters[b][ch] = new BiquadFilter();
            }
            bassFilter[ch] = new BiquadFilter();
            trebleFilter[ch] = new BiquadFilter();
            loudnessLowShelf[ch] = new BiquadFilter();
            loudnessHighShelf[ch] = new BiquadFilter();
        }
    }

    @Override
    public AudioFormat onConfigure(AudioFormat inputAudioFormat) throws UnhandledAudioFormatException {
        if (inputAudioFormat.encoding != C.ENCODING_PCM_16BIT && inputAudioFormat.encoding != C.ENCODING_PCM_FLOAT) {
            throw new UnhandledAudioFormatException(inputAudioFormat);
        }
        this.currentSampleRate = inputAudioFormat.sampleRate;
        this.currentChannelCount = inputAudioFormat.channelCount;
        this.currentEncoding = inputAudioFormat.encoding;
        recalculateFilters(inputAudioFormat.sampleRate);
        return inputAudioFormat;
    }

    private synchronized void recalculateFilters(int sampleRate) {
        if (sampleRate <= 0) return;

        float[] currentEq = shadowEqGains;
        for (int ch = 0; ch < MAX_CHANNELS; ch++) {
            for (int b = 0; b < 20; b++) {
                float gainDb = currentEq[b];
                eqFilters[b][ch].setPeakingEQ(sampleRate, FREQUENCIES[b], 1.414f, gainDb);
            }
            bassFilter[ch].setLowShelf(sampleRate, bassCutoff, 0.707f, bassGainDb);
            trebleFilter[ch].setHighShelf(sampleRate, trebleCutoff, 0.707f, trebleGainDb);

            float loudDb = loudnessEnabled ? loudnessGainDb : 0.0f;
            loudnessLowShelf[ch].setLowShelf(sampleRate, 80.0f, 0.707f, loudDb * 0.8f);
            loudnessHighShelf[ch].setHighShelf(sampleRate, 10000.0f, 0.707f, loudDb * 0.4f);
        }

        compAttackCoeff = 1.0f - (float) Math.exp(-1.0 / (sampleRate * (Math.max(1.0f, compAttackMs) / 1000.0)));
        compReleaseCoeff = 1.0f - (float) Math.exp(-1.0 / (sampleRate * (Math.max(10.0f, compReleaseMs) / 1000.0)));

        limAttackCoeff = 1.0f - (float) Math.exp(-1.0 / (sampleRate * 0.001));
        limReleaseCoeff = 1.0f - (float) Math.exp(-1.0 / (sampleRate * 0.050));
    }

    @Override
    public void queueInput(ByteBuffer inputBuffer) {
        int position = inputBuffer.position();
        int limit = inputBuffer.limit();
        int size = limit - position;
        if (size <= 0) return;

        ByteBuffer buffer = replaceOutputBuffer(size);

        if (!masterEnabled || abModeBypass) {
            // True Bypass: Direct zero-copy write preserving spatial/multichannel buffer intact
            buffer.put(inputBuffer);
            buffer.flip();
            return;
        }

        int channelCount = Math.min(MAX_CHANNELS, inputAudioFormat.channelCount);
        int encoding = inputAudioFormat.encoding;
        int frameCount = (encoding == C.ENCODING_PCM_16BIT) ? (size / (2 * channelCount)) : (size / (4 * channelCount));

        if (frameCount > 16384) {
            frameCount = 16384;
        }

        // STAGE 1: Unpack PCM samples to normalized float [-1.0 .. +1.0] across all channels
        if (encoding == C.ENCODING_PCM_16BIT) {
            for (int i = 0; i < frameCount; i++) {
                for (int ch = 0; ch < channelCount; ch++) {
                    short s = inputBuffer.getShort();
                    channelSamples[ch][i] = s / 32768.0f;
                }
            }
        } else {
            for (int i = 0; i < frameCount; i++) {
                for (int ch = 0; ch < channelCount; ch++) {
                    channelSamples[ch][i] = inputBuffer.getFloat();
                }
            }
        }

        // STAGE 2: Preamp Gain (Channel-Independent)
        float preamp = preampGainLinear;
        if (preamp != 1.0f) {
            for (int ch = 0; ch < channelCount; ch++) {
                for (int i = 0; i < frameCount; i++) {
                    channelSamples[ch][i] *= preamp;
                }
            }
        }

        // STAGE 3: 20-Band Parametric Equalizer (Channel-Wise)
        float[] activeEq = shadowEqGains;
        for (int b = 0; b < 20; b++) {
            if (activeEq[b] != 0.0f) {
                for (int ch = 0; ch < channelCount; ch++) {
                    BiquadFilter f = eqFilters[b][ch];
                    for (int i = 0; i < frameCount; i++) {
                        channelSamples[ch][i] = f.process(channelSamples[ch][i]);
                    }
                }
            }
        }

        // STAGE 4: Bass Boost (Channel-Wise)
        if (bassGainDb > 0.0f) {
            for (int ch = 0; ch < channelCount; ch++) {
                BiquadFilter f = bassFilter[ch];
                for (int i = 0; i < frameCount; i++) {
                    channelSamples[ch][i] = f.process(channelSamples[ch][i]);
                }
            }
        }

        // STAGE 5: Treble Shaper (Channel-Wise)
        if (trebleGainDb != 0.0f) {
            for (int ch = 0; ch < channelCount; ch++) {
                BiquadFilter f = trebleFilter[ch];
                for (int i = 0; i < frameCount; i++) {
                    channelSamples[ch][i] = f.process(channelSamples[ch][i]);
                }
            }
        }

        // STAGE 6: Loudness Contour (Channel-Wise)
        if (loudnessEnabled && loudnessGainDb != 0.0f) {
            for (int ch = 0; ch < channelCount; ch++) {
                BiquadFilter low = loudnessLowShelf[ch];
                BiquadFilter high = loudnessHighShelf[ch];
                for (int i = 0; i < frameCount; i++) {
                    channelSamples[ch][i] = high.process(low.process(channelSamples[ch][i]));
                }
            }
        }

        // STAGE 7, 8, 9: STEREO-ONLY PROCESSORS (Mid/Side, Balance, BS2B Crossfeed)
        // CRITICAL SPATIAL RULE: Bypassed when channelCount != 2 to preserve multichannel separation!
        if (channelCount == 2) {
            float width = stereoWidth;
            float bal = stereoBalance;
            float gainL = (bal <= 0) ? 1.0f : (1.0f - bal);
            float gainR = (bal >= 0) ? 1.0f : (1.0f + bal);

            for (int i = 0; i < frameCount; i++) {
                float l = channelSamples[0][i];
                float r = channelSamples[1][i];

                float mid = (l + r) * 0.5f;
                float side = (l - r) * 0.5f;
                float newSide = side * width;

                l = (mid + newSide) * gainL;
                r = (mid - newSide) * gainR;

                if (crossfeedDepth > 0.0f) {
                    float xfeed = crossfeedDepth * 0.25f;
                    float netL = l * (1.0f - xfeed) + r * xfeed;
                    float netR = r * (1.0f - xfeed) + l * xfeed;
                    l = netL;
                    r = netR;
                }

                channelSamples[0][i] = l;
                channelSamples[1][i] = r;
            }
        }

        // STAGE 10: Dedicated Multichannel Envelope Compressor
        if (compEnabled) {
            float thresh = compThresholdDb;
            float ratio = compRatio;
            float makeupLinear = (float) Math.pow(10.0, compMakeupGainDb / 20.0);

            for (int i = 0; i < frameCount; i++) {
                float maxPeak = 0.0f;
                for (int ch = 0; ch < channelCount; ch++) {
                    float p = Math.abs(channelSamples[ch][i]);
                    if (p > maxPeak) maxPeak = p;
                }

                if (maxPeak > compEnvelope) {
                    compEnvelope += compAttackCoeff * (maxPeak - compEnvelope);
                } else {
                    compEnvelope += compReleaseCoeff * (maxPeak - compEnvelope);
                }

                float envDb = 20.0f * (float) Math.log10(Math.max(1e-6f, compEnvelope));
                float overDb = envDb - thresh;
                float compGainDb = (overDb > 0.0f) ? -overDb * (1.0f - 1.0f / ratio) : 0.0f;
                float totalGainLinear = (float) Math.pow(10.0, compGainDb / 20.0) * makeupLinear;

                for (int ch = 0; ch < channelCount; ch++) {
                    channelSamples[ch][i] *= totalGainLinear;
                }
            }
        }

        // STAGE 11: Dedicated Multichannel Peak Limiter (-1.0 dB Ceiling Protection)
        float ceilingLinear = limiterCeilingLinear;
        if (limiterEnabled) {
            for (int i = 0; i < frameCount; i++) {
                float maxPeak = 0.0f;
                for (int ch = 0; ch < channelCount; ch++) {
                    float p = Math.abs(channelSamples[ch][i]);
                    if (p > maxPeak) maxPeak = p;
                }

                if (maxPeak > limEnvelope) {
                    limEnvelope += limAttackCoeff * (maxPeak - limEnvelope);
                } else {
                    limEnvelope += limReleaseCoeff * (maxPeak - limEnvelope);
                }

                float limGain = 1.0f;
                if (limEnvelope > ceilingLinear) {
                    limGain = ceilingLinear / limEnvelope;
                }

                for (int ch = 0; ch < channelCount; ch++) {
                    float s = channelSamples[ch][i] * limGain;
                    if (s > ceilingLinear) s = ceilingLinear;
                    else if (s < -ceilingLinear) s = -ceilingLinear;
                    channelSamples[ch][i] = s;
                }
            }
        }

        // STAGE 12: Multichannel Analyser Snapshot Write
        int writePos = snapshotWritePos;
        for (int i = 0; i < frameCount; i++) {
            float sum = 0.0f;
            for (int ch = 0; ch < channelCount; ch++) {
                sum += channelSamples[ch][i];
            }
            analyserSnapshot[writePos] = sum / channelCount;
            writePos = (writePos + 1) & (SNAPSHOT_SIZE - 1);
        }
        snapshotWritePos = writePos;

        // STAGE 13: Pack processed float samples back into output ByteBuffer across all channels
        if (encoding == C.ENCODING_PCM_16BIT) {
            for (int i = 0; i < frameCount; i++) {
                for (int ch = 0; ch < channelCount; ch++) {
                    short s = (short) Math.max(-32768, Math.min(32767, channelSamples[ch][i] * 32767.0f));
                    buffer.putShort(s);
                }
            }
        } else {
            for (int i = 0; i < frameCount; i++) {
                for (int ch = 0; ch < channelCount; ch++) {
                    buffer.putFloat(channelSamples[ch][i]);
                }
            }
        }

        buffer.flip();
    }

    // Getters for format metrics
    public int getCurrentSampleRate() { return currentSampleRate; }
    public int getCurrentChannelCount() { return currentChannelCount; }
    public int getCurrentEncoding() { return currentEncoding; }

    // Lock-free snapshot accessor for native visualizer PCM stream
    public float[] getAnalyserSnapshot() {
        float[] copy = new float[SNAPSHOT_SIZE];
        int readPos = snapshotWritePos;
        for (int i = 0; i < SNAPSHOT_SIZE; i++) {
            copy[i] = analyserSnapshot[(readPos + i) & (SNAPSHOT_SIZE - 1)];
        }
        return copy;
    }

    // Thread-safe double-buffered parameter updates
    public void setMasterEnabled(boolean enabled) { this.masterEnabled = enabled; }
    public void setABModeBypass(boolean bypass) { this.abModeBypass = bypass; }
    public void setPreampGainDb(float db) { this.preampGainLinear = (float) Math.pow(10, db / 20.0); }

    public synchronized void setEQBand(int band, float gainDb) {
        if (band >= 0 && band < 20) {
            eqGains[band] = gainDb;
            shadowEqGains = Arrays.copyOf(eqGains, 20);
            if (inputAudioFormat != null && inputAudioFormat.sampleRate > 0) {
                recalculateFilters(inputAudioFormat.sampleRate);
            }
        }
    }

    public synchronized void setBassGain(float db) {
        this.bassGainDb = db;
        if (inputAudioFormat != null && inputAudioFormat.sampleRate > 0) recalculateFilters(inputAudioFormat.sampleRate);
    }
    public synchronized void setBassCutoff(float freq) {
        this.bassCutoff = freq;
        if (inputAudioFormat != null && inputAudioFormat.sampleRate > 0) recalculateFilters(inputAudioFormat.sampleRate);
    }

    public synchronized void setTrebleGain(float db) {
        this.trebleGainDb = db;
        if (inputAudioFormat != null && inputAudioFormat.sampleRate > 0) recalculateFilters(inputAudioFormat.sampleRate);
    }
    public synchronized void setTrebleCutoff(float freq) {
        this.trebleCutoff = freq;
        if (inputAudioFormat != null && inputAudioFormat.sampleRate > 0) recalculateFilters(inputAudioFormat.sampleRate);
    }

    public synchronized void setLoudnessEnabled(boolean enabled) {
        this.loudnessEnabled = enabled;
        if (inputAudioFormat != null && inputAudioFormat.sampleRate > 0) recalculateFilters(inputAudioFormat.sampleRate);
    }
    public synchronized void setLoudnessGainDb(float db) {
        this.loudnessGainDb = db;
        if (inputAudioFormat != null && inputAudioFormat.sampleRate > 0) recalculateFilters(inputAudioFormat.sampleRate);
    }

    public void setStereoWidth(float widthPct) { this.stereoWidth = widthPct / 100.0f; }
    public void setStereoBalance(float balancePct) { this.stereoBalance = balancePct / 100.0f; }
    public void setCrossfeedDepth(float depthPct) { this.crossfeedDepth = depthPct / 100.0f; }

    public synchronized void setCompressorParams(boolean enabled, float threshDb, float ratio, float attackMs, float releaseMs, float makeupDb) {
        this.compEnabled = enabled;
        this.compThresholdDb = threshDb;
        this.compRatio = ratio;
        this.compAttackMs = attackMs;
        this.compReleaseMs = releaseMs;
        this.compMakeupGainDb = makeupDb;
        if (inputAudioFormat != null && inputAudioFormat.sampleRate > 0) recalculateFilters(inputAudioFormat.sampleRate);
    }

    public synchronized void setLimiterParams(boolean enabled, float ceilingDb) {
        this.limiterEnabled = enabled;
        this.limiterCeilingDb = ceilingDb;
        this.limiterCeilingLinear = (float) Math.pow(10.0, ceilingDb / 20.0);
    }

    // Helper Biquad IIR Filter Class
    public static class BiquadFilter {
        private float b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
        private float x1 = 0, x2 = 0, y1 = 0, y2 = 0;

        public void setPeakingEQ(float Fs, float f0, float Q, float gainDb) {
            if (gainDb == 0) { b0 = 1; b1 = 0; b2 = 0; a1 = 0; a2 = 0; return; }
            double A = Math.pow(10, gainDb / 40.0);
            double w0 = 2 * Math.PI * f0 / Fs;
            double alpha = Math.sin(w0) / (2 * Q);

            double b0_ = 1 + alpha * A;
            double b1_ = -2 * Math.cos(w0);
            double b2_ = 1 - alpha * A;
            double a0_ = 1 + alpha / A;
            double a1_ = -2 * Math.cos(w0);
            double a2_ = 1 - alpha / A;

            b0 = (float)(b0_ / a0_); b1 = (float)(b1_ / a0_); b2 = (float)(b2_ / a0_);
            a1 = (float)(a1_ / a0_); a2 = (float)(a2_ / a0_);
        }

        public void setLowShelf(float Fs, float f0, float Q, float gainDb) {
            if (gainDb == 0) { b0 = 1; b1 = 0; b2 = 0; a1 = 0; a2 = 0; return; }
            double A = Math.pow(10, gainDb / 40.0);
            double w0 = 2 * Math.PI * f0 / Fs;
            double alpha = Math.sin(w0) / (2 * Q);
            double cosw0 = Math.cos(w0);

            double b0_ = A * ((A + 1) - (A - 1) * cosw0 + 2 * Math.sqrt(A) * alpha);
            double b1_ = 2 * A * ((A - 1) - (A + 1) * cosw0);
            double b2_ = A * ((A + 1) - (A - 1) * cosw0 - 2 * Math.sqrt(A) * alpha);
            double a0_ = (A + 1) + (A - 1) * cosw0 + 2 * Math.sqrt(A) * alpha;
            double a1_ = -2 * ((A - 1) + (A + 1) * cosw0);
            double a2_ = (A + 1) + (A - 1) * cosw0 - 2 * Math.sqrt(A) * alpha;

            b0 = (float)(b0_ / a0_); b1 = (float)(b1_ / a0_); b2 = (float)(b2_ / a0_);
            a1 = (float)(a1_ / a0_); a2 = (float)(a2_ / a0_);
        }

        public void setHighShelf(float Fs, float f0, float Q, float gainDb) {
            if (gainDb == 0) { b0 = 1; b1 = 0; b2 = 0; a1 = 0; a2 = 0; return; }
            double A = Math.pow(10, gainDb / 40.0);
            double w0 = 2 * Math.PI * f0 / Fs;
            double alpha = Math.sin(w0) / (2 * Q);
            double cosw0 = Math.cos(w0);

            double b0_ = A * ((A + 1) + (A - 1) * cosw0 + 2 * Math.sqrt(A) * alpha);
            double b1_ = -2 * A * ((A - 1) + (A + 1) * cosw0);
            double b2_ = A * ((A + 1) - (A - 1) * cosw0 - 2 * Math.sqrt(A) * alpha);
            double a0_ = (A + 1) - (A - 1) * cosw0 + 2 * Math.sqrt(A) * alpha;
            double a1_ = 2 * ((A - 1) - (A + 1) * cosw0);
            double a2_ = (A + 1) - (A - 1) * cosw0 - 2 * Math.sqrt(A) * alpha;

            b0 = (float)(b0_ / a0_); b1 = (float)(b1_ / a0_); b2 = (float)(b2_ / a0_);
            a1 = (float)(a1_ / a0_); a2 = (float)(a2_ / a0_);
        }

        public float process(float x) {
            float y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
            x2 = x1; x1 = x;
            y2 = y1; y1 = y;
            return y;
        }
    }
}
