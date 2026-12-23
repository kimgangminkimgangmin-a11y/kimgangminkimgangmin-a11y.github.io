/* Finds the two irises in a camera frame. Runs apart from the page, so that drawing never waits for it. Frames are read and dropped. */
self.exports = {};
importScripts("vision.js");
(() => {
const base = self.location.href.replace(/[^/]*$/, ""), L = 468, R = 473;
let lm = null;
self.exports.FaceLandmarker.createFromOptions(
  { wasmLoaderPath: base + "vision_wasm_internal.js", wasmBinaryPath: base + "vision_wasm_internal.wasm" },
  { baseOptions: { modelAssetPath: base + "face_landmarker.task", delegate: "CPU" }, runningMode: "VIDEO", numFaces: 1 }
).then(x => { lm = x; postMessage({ ready: true }); }, e => postMessage({ error: String(e && e.message || e) }));
let last = 0;
self.onmessage = ({ data: { frame, t } }) => {
  let out = null; const w = frame.width, h = frame.height;
  try {
    last = Math.max(last + 1, t);
    const p = lm && lm.detectForVideo(frame, last).faceLandmarks[0];
    if (p && p.length > R) { const a = p[L], b = p[R]; out = [(a.x + b.x) / 2, (a.y + b.y) / 2, Math.hypot((a.x - b.x) * w, (a.y - b.y) * h, (a.z - b.z) * w), w, h]; }
  } catch (e) {}
  frame.close(); postMessage({ eye: out, t });
};
})();
