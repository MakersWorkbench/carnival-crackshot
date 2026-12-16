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
//
// Every scale change rebuilds CameraFrame's targets and restarts the TAA history,
// which shows as a hitch and a moment of softness. So the pacer settles rather
// than hunts: it lowers only after two slow seconds in a row, raises only when
// the next step up is predicted to stay well inside budget for three seconds,
// and waits a couple of seconds after each change before judging again.
const BUDGET_MS = 1000 / 60 * 0.88;  // leave headroom for spikes and the CPU
const MIN_SCALE = 0.67;              // below this TAA upscaling smears visibly while walking
const STEP = 0.05;
const INTERVAL_S = 1;
const SETTLE_S = 2;                  // seconds to ignore after a change
const SLOW_SECONDS = 2;              // consecutive slow seconds before lowering
const FAST_SECONDS = 3;              // consecutive roomy seconds before raising

export function paceFrames(app, optics, { minScale = MIN_SCALE } = {}) {
    const device = app.graphicsDevice;
    let timed = false;
    try { device.gpuProfiler.enabled = true; timed = true; } catch { /* no timer queries */ }
    let scale = optics.rendering.renderTargetScale;
    let elapsed = 0, gpuSum = 0, gpuCount = 0, slowFrames = 0, frames = 0, quietSeconds = 0;
    let paused = false, settle = 0, slowRun = 0, fastRun = 0;
    // Without a GPU timer a probe up is a guess; when it has to be undone soon after, wait
    // twice as long before the next one (8 s up to 64 s), so the scale stops hunting.
    let quietNeeded = 8, sinceProbe = Infinity;

    const apply = next => {
        next = Math.min(1, Math.max(minScale,Math.round(next / STEP) * STEP));
        if (Math.abs(next - scale) < STEP / 2) return;
        scale = next;
        optics.rendering.renderTargetScale = scale;
        optics.update();
        settle = SETTLE_S; slowRun = fastRun = 0;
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
        if (settle > 0) {
            settle -= elapsed;
        } else if (gpuCount >= 10) {
            // GPU time is roughly proportional to pixels, i.e. scale squared.
            const gpuMs = gpuSum / gpuCount;
            const nextUp = gpuMs * ((scale + STEP) / scale) ** 2;
            slowRun = gpuMs > BUDGET_MS ? slowRun + 1 : 0;
            fastRun = scale < 1 && nextUp < BUDGET_MS * 0.85 ? fastRun + 1 : 0;
            if (slowRun >= SLOW_SECONDS) apply(scale * Math.sqrt(BUDGET_MS / gpuMs) - STEP / 2);
            else if (fastRun >= FAST_SECONDS) apply(scale + STEP);
        } else if (frames) {
            // No GPU timer: lower while frames are late, probe up after 8 smooth seconds.
            sinceProbe++;
            if (slowFrames / frames > 0.25) {
                if (++slowRun >= SLOW_SECONDS) {
                    if (sinceProbe < 8) quietNeeded = Math.min(64, quietNeeded * 2);
                    apply(scale - STEP * 2);
                }
                quietSeconds = 0;
            }
            else { slowRun = 0; if (++quietSeconds >= quietNeeded && scale < 1) { apply(scale + STEP); quietSeconds = 0; sinceProbe = 0; } }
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
