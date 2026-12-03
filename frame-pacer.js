// Dynamic resolution: keeps the midway at 60 fps or better on weak GPUs by
// rendering fewer pixels, and gives them back when the GPU has headroom.
//
// The frame is fill-rate bound (per-pixel lighting from ~23 point lights,
// SSAO, TAA), so GPU time scales with pixel count. Every second the pacer
// compares the measured GPU frame time with a 60 fps budget and moves
// CameraFrame's renderTargetScale in 0.05 steps between MIN_SCALE and 1.
// A fast GPU stays at full resolution; nothing caps the frame rate, so a
// 120/144/165 Hz display gets every frame the GPU can draw.
//
// GPU time comes from the engine's GPU profiler (timer queries) when the
// browser supports them; otherwise from the frame-to-frame time, which can
// only show that frames are late, so it probes upward slowly.
const BUDGET_MS = 1000 / 60 * 0.88;  // leave headroom for spikes and the CPU
const MIN_SCALE = 0.5;
const STEP = 0.05;
const INTERVAL_S = 1;

export function paceFrames(app, optics) {
    const device = app.graphicsDevice;
    let timed = false;
    try { device.gpuProfiler.enabled = true; timed = true; } catch { /* no timer queries */ }
    let scale = optics.rendering.renderTargetScale;
    let elapsed = 0, gpuSum = 0, gpuCount = 0, slowFrames = 0, frames = 0, quietSeconds = 0;
    let paused = false;

    const apply = next => {
        next = Math.min(1, Math.max(MIN_SCALE, Math.round(next / STEP) * STEP));
        if (Math.abs(next - scale) < STEP / 2) return;
        scale = next;
        optics.rendering.renderTargetScale = scale;
        optics.update();
    };

    const onFrame = () => {
        if (paused) return;
        const dt = app.stats.frame.ms;  // ms between frames
        frames++;
        if (dt > 1000 / 55) slowFrames++;
        const gpu = timed ? app.stats.gpu?.get("GpuFrame") : 0;
        if (gpu > 0) { gpuSum += gpu; gpuCount++; }
        elapsed += dt / 1000;
        if (elapsed < INTERVAL_S) return;
        if (gpuCount >= 10) {
            // GPU time is roughly proportional to pixels, i.e. scale squared.
            const gpuMs = gpuSum / gpuCount;
            if (gpuMs > BUDGET_MS) apply(scale * Math.sqrt(BUDGET_MS / gpuMs) - STEP / 2);
            else if (gpuMs < BUDGET_MS * 0.72) apply(scale + STEP);
        } else if (frames) {
            // No GPU timer: lower while frames are late, probe up after 5 smooth seconds.
            if (slowFrames / frames > 0.25) { apply(scale - STEP * 2); quietSeconds = 0; }
            else if (++quietSeconds >= 5) { apply(scale + STEP); quietSeconds = 0; }
        }
        elapsed = gpuSum = gpuCount = slowFrames = frames = 0;
    };
    const handle = app.on("frameend", onFrame);
    // A hidden tab or a pause screen says nothing about the GPU: skip it.
    const onVisibility = () => { paused = document.hidden; elapsed = gpuSum = gpuCount = slowFrames = frames = 0; };
    document.addEventListener("visibilitychange", onVisibility);

    return {
        get scale() { return scale; },
        destroy() {
            handle.off();
            document.removeEventListener("visibilitychange", onVisibility);
            if (timed) device.gpuProfiler.enabled = false;
        }
    };
}
