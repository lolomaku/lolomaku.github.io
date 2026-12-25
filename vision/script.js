const STANDEES = [
  { targetIndex: 0, png: "./overlay-0.png", scale: 1.4, offsetX: 0, offsetY: 0 },
  { targetIndex: 1, png: "./back-0.png", scale: 1, offsetX: 0, offsetY: 0 },
  { targetIndex: 2, png: "./back-1.png", scale: 1, offsetX: 0, offsetY: 0 },
  { targetIndex: 3, png: "./back-2.png", scale: 1, offsetX: 0, offsetY: 0 },
  { targetIndex: 4, png: "./back-3.png", scale: 1, offsetX: 0, offsetY: 0 },
  { targetIndex: 5, png: "./back-4.png", scale: 1, offsetX: 0, offsetY: 0 },
];
const TARGETS_FILE = "./targets.mind";
const MAX_TRACK = 2;   


const $ = id => document.getElementById(id);
let arReady = false;


$("ar").innerHTML = `
<a-scene embedded
  mindar-image="imageTargetSrc: ${TARGETS_FILE}; maxTrack: ${MAX_TRACK}; uiLoading: no; uiScanning: no; uiError: no"
  renderer="alpha: true; colorManagement: true"
  vr-mode-ui="enabled: false" device-orientation-permission-ui="enabled: false">
  <a-assets timeout="5000">
    ${STANDEES.map((s, i) => `<img id="img-${i}" src="${s.png}" crossorigin="anonymous">`).join("")}
  </a-assets>
  <a-camera position="0 0 0" look-controls="enabled: false"></a-camera>
  ${STANDEES.map((s, i) => `<a-entity mindar-image-target="targetIndex: ${s.targetIndex}">
    <a-image id="ov-${i}" src="#img-${i}" visible="false"></a-image>
  </a-entity>`).join("")}
</a-scene>`;

const scene = document.querySelector("a-scene");


function place(i) {
  const s = STANDEES[i], img = $("img-" + i), el = $("ov-" + i);
  const dims = scene.systems["mindar-image-system"].controller?.markerDimensions?.[s.targetIndex];
  if (!arReady || !img.naturalWidth || !dims) return;
  const standeeH = dims[1] / dims[0];                
  const w = s.scale, h = w * img.naturalHeight / img.naturalWidth;
  el.setAttribute("width", w);
  el.setAttribute("height", h);
  el.setAttribute("position", `${s.offsetX} ${-standeeH / 2 + h / 2 + s.offsetY} 0`);
  el.setAttribute("visible", true);
}

scene.addEventListener("arReady", () => { arReady = true; STANDEES.forEach((_, i) => place(i)); });
scene.addEventListener("arError", () => { $("label").textContent = "CAMERA ACCESS NEEDED"; });
STANDEES.forEach((s, i) => {
  const img = $("img-" + i);
  img.complete ? place(i) : img.addEventListener("load", () => place(i));
  img.addEventListener("error", () => console.warn("Missing image:", s.png));
});
