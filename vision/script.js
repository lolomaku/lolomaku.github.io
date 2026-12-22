/* ---------- Camera selection ----------
   MindAR always asks for the rear camera, so we adjust that request when you pick another one. */
let chosenCamera = null;   // deviceId picked with the switch button
const realGetUserMedia = navigator.mediaDevices?.getUserMedia.bind(navigator.mediaDevices);
if (realGetUserMedia) navigator.mediaDevices.getUserMedia = constraints => {
  if (chosenCamera && constraints.video) constraints = { ...constraints, video: { ...constraints.video, facingMode: undefined, deviceId: { exact: chosenCamera } } };
  return realGetUserMedia(constraints);
};

/* ===== EDIT YOUR STANDEES HERE =====
   frontTarget : position of the front print in targets.mind (first image = 0)
   backTarget  : OPTIONAL position of a back image in targets.mind.
                 Leave null if both sides are printed the same (see README)
   backImage   : transparent PNG shown when the standee is flipped
   frontVideo  : OPTIONAL animation played over the front (null = none)
   scale       : 1 = as wide as the printed target                          */
const STANDEES = [
  { name: "Standee 1", frontTarget: 0, backTarget: null, backImage: "./back-0.png", frontVideo: null, scale: 1 },
  { name: "Standee 2", frontTarget: 1, backTarget: null, backImage: "./back-1.png", frontVideo: null, scale: 1 },
  { name: "Standee 3", frontTarget: 2, backTarget: null, backImage: "./back-2.png", frontVideo: null, scale: 1 },
  { name: "Standee 4", frontTarget: 3, backTarget: null, backImage: "./back-3.png", frontVideo: null, scale: 1 },
  { name: "Standee 5", frontTarget: 4, backTarget: null, backImage: "./back-4.png", frontVideo: null, scale: 1 },
];
const TARGETS_FILE = "./targets.mind";
const MAX_RECORD_SECONDS = 60;
const FLIP_MIN_TILT = 50;    // degrees it must have turned before vanishing to count as a flip
const FLIP_MAX_GAP = 2500;   // ms it may be out of view mid-flip
/* ===== No edits needed below ===== */

const $ = id => document.getElementById(id);
let modalOpen = false;
const st = STANDEES.map(() => ({ found: false, back: false, lostAt: 0, hist: [], peak: 0 }));
let lastSeen = 0;

/* ---------- 1. Build the scene from STANDEES ---------- */
$("ar").innerHTML = `
<a-scene embedded
  mindar-image="imageTargetSrc: ${TARGETS_FILE}; maxTrack: 2"
  renderer="preserveDrawingBuffer: true; alpha: true; colorManagement: true"
  vr-mode-ui="enabled: false" device-orientation-permission-ui="enabled: false">
  <a-assets timeout="5000">
    ${STANDEES.map((s, i) => `<img id="img-${i}" src="${s.backImage}" crossorigin="anonymous">` +
      (s.frontVideo ? `<video id="vid-${i}" src="${s.frontVideo}" preload="auto" autoplay loop="true" muted playsinline webkit-playsinline crossorigin="anonymous"></video>` : "")).join("")}
  </a-assets>
  <a-camera position="0 0 0" look-controls="enabled: false"></a-camera>
  ${STANDEES.map((s, i) => {
    const back = `<a-image id="bk-${i}" src="#img-${i}" ${s.backTarget == null ? 'visible="false"' : ""}></a-image>`;
    return `<a-entity id="front-${i}" mindar-image-target="targetIndex: ${s.frontTarget}">
      ${s.frontVideo ? `<a-video id="fv-${i}" src="#vid-${i}" visible="false" material="shader: flat; transparent: true"></a-video>` : ""}
      ${s.backTarget == null ? back : ""}
    </a-entity>
    ${s.backTarget != null ? `<a-entity id="back-${i}" mindar-image-target="targetIndex: ${s.backTarget}">${back}</a-entity>` : ""}`;
  }).join("")}
</a-scene>`;

const scene = document.querySelector("a-scene");

// Show the right side and play the front video only while the front is showing.
function apply(i) {
  const s = STANDEES[i], f = st[i];
  if (s.backTarget == null) $("bk-" + i).setAttribute("visible", f.back);
  const fv = $("fv-" + i), video = $("vid-" + i);
  if (!video) return;
  const show = f.found && !f.back;
  fv.setAttribute("visible", show && video.videoWidth > 0);
  if (show && !modalOpen) video.play().catch(() => {}); else video.pause();
}
const syncAll = () => STANDEES.forEach((_, i) => apply(i));

// Angle between the standee and the camera: 0 = facing it, 90 = edge-on.
function tilt(i) {
  const e = $("front-" + i).object3D.matrixWorld.elements;
  return Math.acos(Math.min(1, Math.abs(e[10]) / Math.hypot(e[8], e[9], e[10]))) * 180 / Math.PI;
}

STANDEES.forEach((s, i) => {
  const front = $("front-" + i), bk = $("bk-" + i), img = $("img-" + i), video = $("vid-" + i);

  // Size each plane from its real image/video proportions.
  const fitImg = () => {
    if (!img.naturalWidth) return;
    bk.setAttribute("width", s.scale);
    bk.setAttribute("height", s.scale * img.naturalHeight / img.naturalWidth);
  };
  img.complete ? fitImg() : img.addEventListener("load", fitImg);
  img.addEventListener("error", () => toast(`Couldn't load ${s.backImage}`));

  if (video) {
    const fv = $("fv-" + i);
    const fitVid = () => {
      if (!video.videoWidth) return;
      fv.setAttribute("width", s.scale);
      fv.setAttribute("height", s.scale * video.videoHeight / video.videoWidth);
      apply(i);
    };
    video.muted = true;
    video.addEventListener("loadedmetadata", fitVid);
    video.addEventListener("playing", () => { if (!st[i].found || st[i].back || modalOpen) video.pause(); });
    video.addEventListener("error", () => toast(`Couldn't load ${s.frontVideo}`));
  }

  front.addEventListener("targetFound", () => {
    const f = st[i], now = Date.now();
    // Guess a flip: it turned well away from the camera, vanished briefly, then returned.
    if (s.backTarget == null && f.lostAt && now - f.lostAt < FLIP_MAX_GAP && f.peak > FLIP_MIN_TILT) f.back = !f.back;
    f.found = true; f.lostAt = 0; f.hist = []; lastSeen = i;
    apply(i);
  });
  front.addEventListener("targetLost", () => {
    const f = st[i];
    f.found = false; f.lostAt = Date.now();
    apply(i);
  });

  if (s.backTarget != null) {
    $("back-" + i).addEventListener("targetFound", () => { lastSeen = i; });
  }
});

// Remember how tilted each visible standee was over the last 0.6 s.
setInterval(() => {
  const now = Date.now();
  st.forEach((f, i) => {
    if (!f.found) return;
    f.hist.push([now, tilt(i)]);
    f.hist = f.hist.filter(h => now - h[0] < 600);
    f.peak = Math.max(...f.hist.map(h => h[1]));
  });
}, 50);

// Manual correction when a flip was missed or guessed wrongly.
if (STANDEES.some(s => s.backTarget == null)) $("flipBtn").hidden = false;
$("flipBtn").onclick = () => {
  const ids = st.map((f, i) => f.found ? i : -1).filter(i => i >= 0);
  (ids.length ? ids : [lastSeen]).forEach(i => {
    if (STANDEES[i].backTarget == null) { st[i].back = !st[i].back; apply(i); }
  });
};

// A tap retries playback if the phone blocked it (e.g. iOS Low Power Mode).
document.addEventListener("pointerdown", syncAll);

scene.addEventListener("arReady", () => { $("photoBtn").disabled = $("recordBtn").disabled = false; });
scene.addEventListener("arError", () => toast("Camera unavailable. Allow camera access, open over https, then reload.", 0));

let toastTimer;
function toast(message, ms = 4000) {
  clearTimeout(toastTimer);
  $("toast").textContent = message;
  if (ms) toastTimer = setTimeout(() => $("toast").textContent = "", ms);
}

/* ---------- 2. Composite camera + AR ---------- */
const out = $("compositor");
const ctx = out.getContext("2d");

// Output matches what is on screen. Even dimensions keep H.264 encoders happy.
function sizeCompositor(maxSide) {
  const { width, height } = $("ar").getBoundingClientRect();
  const k = Math.min(devicePixelRatio || 1, maxSide / Math.max(width, height));
  out.width = Math.round(width * k / 2) * 2;
  out.height = Math.round(height * k / 2) * 2;
}

function drawFrame() {
  const frame = $("ar").getBoundingClientRect();
  const k = out.width / frame.width;
  // MindAR's camera <video> is a direct child of #ar and is cropped with CSS offsets.
  const camera = document.querySelector("#ar > video");
  for (const layer of [camera, scene.canvas]) {
    const r = layer.getBoundingClientRect();
    ctx.drawImage(layer, (r.left - frame.left) * k, (r.top - frame.top) * k, r.width * k, r.height * k);
  }
}

$("photoBtn").onclick = () => {
  sizeCompositor(1920);
  scene.renderer.render(scene.object3D, scene.camera);
  drawFrame();
  out.toBlob(blob => {
    if (!blob) return toast("Photo failed. Please try again.");
    openPreview(blob, "sticker-ar-photo.png");
  }, "image/png");
};

/* ---------- 3. Video recording ---------- */
let recorder = null, rafId, tickId;

function pickMimeType() {
  return ["video/mp4;codecs=avc1.4D0028", "video/mp4;codecs=avc1", "video/mp4",
          "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"]
    .find(type => MediaRecorder.isTypeSupported(type));
}

function startRecording() {
  if (!window.MediaRecorder || !out.captureStream) return toast("This browser can't record video. Photos still work.");
  sizeCompositor(1280);
  const loop = () => { drawFrame(); rafId = requestAnimationFrame(loop); };
  loop();
  const chunks = [];
  const stream = out.captureStream(30);
  try {
    const mimeType = pickMimeType();
    recorder = new MediaRecorder(stream, { ...(mimeType && { mimeType }), videoBitsPerSecond: 6e6 });
  } catch (e) {
    cancelAnimationFrame(rafId);
    return toast("Recording couldn't start on this browser.");
  }
  const active = recorder;
  active.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  active.onstop = () => {
    stream.getTracks().forEach(t => t.stop());
    if (!chunks.length) return;
    const type = active.mimeType || chunks[0].type;
    const ext = type.includes("mp4") ? "mp4" : "webm";
    openPreview(new Blob(chunks, { type: type.split(";")[0] }), `sticker-ar-video.${ext}`);
  };
  active.start(1000);

  const started = Date.now();
  tickId = setInterval(() => {
    const sec = Math.floor((Date.now() - started) / 1000);
    $("time").textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
    if (sec >= MAX_RECORD_SECONDS) stopRecording();
  }, 250);
  setRecordingUI(true);
}

function stopRecording() {
  if (!recorder) return;
  recorder.stop();
  recorder = null;
  cancelAnimationFrame(rafId);
  clearInterval(tickId);
  setRecordingUI(false);
}

function setRecordingUI(on) {
  $("timer").hidden = !on;
  $("photoBtn").disabled = on;   // one capture at a time
  $("time").textContent = "0:00";
  $("camBtn").disabled = on;
  $("recordBtn").classList.toggle("on", on);
  $("recordBtn").setAttribute("aria-label", on ? "Stop recording" : "Start recording");
}

$("recordBtn").onclick = () => recorder ? stopRecording() : startRecording();
document.addEventListener("visibilitychange", () => { if (document.hidden) stopRecording(); });

/* ---------- 4. Preview, save, share ---------- */
let objectUrl, file;

function openPreview(blob, filename) {
  file = new File([blob], filename, { type: blob.type });
  objectUrl = URL.createObjectURL(blob);
  const isVideo = blob.type.startsWith("video");
  const el = document.createElement(isVideo ? "video" : "img");
  if (isVideo) Object.assign(el, { controls: true, loop: true, autoplay: true, muted: true, playsInline: true });
  else el.alt = "Your AR photo";
  el.src = objectUrl;
  $("preview").replaceChildren(el);
  $("shareBtn").hidden = !navigator.canShare?.({ files: [file] });
  $("modal").hidden = false;
  modalOpen = true;
  syncAll();
  $("saveBtn").focus();
}

function closePreview() {
  const video = $("preview").querySelector("video");
  if (video) { video.pause(); video.removeAttribute("src"); video.load(); }
  $("preview").replaceChildren();
  URL.revokeObjectURL(objectUrl);
  objectUrl = file = null;
  $("modal").hidden = true;
  modalOpen = false;
  document.querySelector("#ar > video")?.play().catch(() => {});  // iOS can freeze it
  syncAll();
}

$("saveBtn").onclick = () => {
  const a = Object.assign(document.createElement("a"), { href: objectUrl, download: file.name });
  document.body.append(a);
  a.click();
  a.remove();
};
$("shareBtn").onclick = () => navigator.share({ files: [file] }).catch(e => {
  if (e.name !== "AbortError") toast("Sharing failed. Use Download instead.");
});
$("closeBtn").onclick = closePreview;
document.addEventListener("keydown", e => { if (e.key === "Escape" && modalOpen) closePreview(); });

/* ---------- 5. Switch camera ---------- */
let cameras = [], camIndex = 0, switching = false;

scene.addEventListener("arReady", async () => {
  switching = false;
  try {
    cameras = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === "videoinput");
    const current = document.querySelector("#ar > video")?.srcObject?.getVideoTracks()[0]?.getSettings().deviceId;
    camIndex = Math.max(0, cameras.findIndex(d => d.deviceId === current));
  } catch (e) { cameras = []; }
  $("camBtn").hidden = cameras.length < 2;
  $("camBtn").disabled = !!recorder;
});

$("camBtn").onclick = () => {
  if (switching || recorder || cameras.length < 2) return;
  switching = true;
  camIndex = (camIndex + 1) % cameras.length;
  chosenCamera = cameras[camIndex].deviceId;
  toast(`Camera: ${cameras[camIndex].label || camIndex + 1}`);
  $("camBtn").disabled = $("photoBtn").disabled = $("recordBtn").disabled = true;
  STANDEES.forEach((_, i) => {   // nothing is tracked while the camera restarts
    Object.assign(st[i], { found: false, back: false, lostAt: 0, hist: [], peak: 0 });
    $("front-" + i).object3D.visible = false;
    $("back-" + i)?.object3D && ($("back-" + i).object3D.visible = false);
    apply(i);
  });
  const ar = scene.systems["mindar-image-system"];
  try { ar.stop(); } catch (e) {}
  setTimeout(() => ar.start(), 300);
};
