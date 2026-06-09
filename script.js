/* ============================================================
   CHRONO-LINK v1.986 — script
   ============================================================ */

const NOME_OPERADORA = "MARIA EDUARDA SOUZA";
const NOME_DESTINO   = "ANO 2021";
const ANO_ATUAL      = 2026;
const ANO_ALVO       = 2021;
const FOTOS = [
  "PHOTO-2021-12-03-02-13-40.jpg",
  "PHOTO-2021-12-21-01-00-46.jpg",
];

const WARP_DURATION_MS = 6500;

/* ============================================================
   util
   ============================================================ */
const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const screens = {
  boot:    $("screen-boot"),
  warp:    $("screen-warp"),
  arrival: $("screen-arrival"),
};
function show(name) {
  Object.values(screens).forEach((s) => s.classList.remove("active"));
  screens[name].classList.add("active");
  window.scrollTo({ top: 0, behavior: "auto" });
}
function clearChildren(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
}

/* ============================================================
   áudio (Web Audio API — sem arquivos)
   ============================================================ */
let audioCtx = null;
let muted = false;

function getCtx() {
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      return null;
    }
  }
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

function beep({ freq = 440, dur = 0.08, type = "square", gain = 0.06, slideTo = null } = {}) {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  if (slideTo != null) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  g.gain.value = 0;
  g.gain.linearRampToValueAtTime(gain, ctx.currentTime + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  o.connect(g).connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + dur + 0.02);
}

function whoosh(dur = 1.6) {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  const f = ctx.createBiquadFilter();
  o.type = "sawtooth";
  o.frequency.setValueAtTime(120, ctx.currentTime);
  o.frequency.exponentialRampToValueAtTime(900, ctx.currentTime + dur);
  g.gain.setValueAtTime(0, ctx.currentTime);
  g.gain.linearRampToValueAtTime(0.08, ctx.currentTime + 0.2);
  g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + dur);
  f.type = "lowpass";
  f.frequency.value = 1800;
  o.connect(f).connect(g).connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + dur + 0.1);
}

function hum(dur = WARP_DURATION_MS / 1000) {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  o.type = "sawtooth";
  o.frequency.setValueAtTime(60, ctx.currentTime);
  o.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + dur);
  lfo.frequency.value = 6;
  lfoGain.gain.value = 20;
  lfo.connect(lfoGain).connect(o.frequency);
  g.gain.setValueAtTime(0, ctx.currentTime);
  g.gain.linearRampToValueAtTime(0.04, ctx.currentTime + 0.4);
  g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + dur);
  o.connect(g).connect(ctx.destination);
  o.start();
  lfo.start();
  o.stop(ctx.currentTime + dur + 0.1);
  lfo.stop(ctx.currentTime + dur + 0.1);
}

$("muteBtn").addEventListener("click", () => {
  muted = !muted;
  $("muteBtn").classList.toggle("off", muted);
  if (!muted) beep({ freq: 660, dur: 0.06 });
});

/* ============================================================
   BOOT — texto digitando
   ============================================================ */
const bootLines = [
  "> CHRONO-LINK v1.986",
  "> SISTEMA INICIALIZANDO...",
  "> CALIBRANDO RECEPTORES TEMPORAIS",
  "> CONEXÃO QUÂNTICA ESTÁVEL",
  "",
  `> OPERADOR.: ${NOME_OPERADORA}`,
  `> DESTINO..: ${NOME_DESTINO}`,
  "> STATUS...: PRONTO",
  "",
];

async function typewriter(el, text, speed = 22) {
  for (let i = 0; i < text.length; i++) {
    el.append(text[i]);
    if (text[i] !== " ") beep({ freq: 1200 + Math.random() * 400, dur: 0.012, gain: 0.015 });
    await sleep(speed);
  }
}

async function runBoot() {
  const log = $("bootLog");
  clearChildren(log);
  log.textContent = "";
  for (const line of bootLines) {
    if (line === "") {
      log.append("\n");
      await sleep(120);
      continue;
    }
    await typewriter(log, line + "\n", 18);
    await sleep(160);
  }
  const cursor = document.createElement("span");
  cursor.className = "cursor";
  cursor.textContent = "█";
  log.appendChild(cursor);

  $("promptBlock").hidden = false;
  beep({ freq: 880, dur: 0.12, gain: 0.05 });
}

/* ============================================================
   WARP — canvas + readout
   ============================================================ */
let warpRAF = null;
let warpStartTs = 0;
let stars = [];

function makeStar(canvas, fromCenter = false) {
  const angle = Math.random() * Math.PI * 2;
  const r = fromCenter ? Math.random() * 30 : Math.random() * Math.hypot(canvas.width, canvas.height) * 0.5;
  return {
    angle,
    r,
    speed: 0.6 + Math.random() * 1.4,
    hue: Math.random() < 0.5 ? 310 : 190,
    len: 6 + Math.random() * 14,
  };
}

function initStars(canvas) {
  stars = [];
  for (let i = 0; i < 220; i++) stars.push(makeStar(canvas));
}

function resizeCanvas() {
  const c = $("warpCanvas");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = c.clientWidth * dpr;
  c.height = c.clientHeight * dpr;
  const ctx = c.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawWarp() {
  const c = $("warpCanvas");
  const ctx = c.getContext("2d");
  const W = c.clientWidth;
  const H = c.clientHeight;
  const cx = W / 2;
  const cy = H / 2;

  ctx.fillStyle = "rgba(10, 0, 20, 0.28)";
  ctx.fillRect(0, 0, W, H);

  const progress = Math.min(1, (performance.now() - warpStartTs) / WARP_DURATION_MS);
  const accel = 1 + progress * progress * 8;

  for (const s of stars) {
    s.r += s.speed * accel;
    const x1 = cx + Math.cos(s.angle) * s.r;
    const y1 = cy + Math.sin(s.angle) * s.r;
    const x2 = cx + Math.cos(s.angle) * (s.r - s.len * accel);
    const y2 = cy + Math.sin(s.angle) * (s.r - s.len * accel);

    const grad = ctx.createLinearGradient(x1, y1, x2, y2);
    grad.addColorStop(0, `hsla(${s.hue}, 100%, 70%, 0.95)`);
    grad.addColorStop(1, `hsla(${s.hue}, 100%, 70%, 0)`);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    if (x1 < -20 || x1 > W + 20 || y1 < -20 || y1 > H + 20) {
      Object.assign(s, makeStar(c, true));
    }
  }

  const ringCount = 8;
  for (let i = 0; i < ringCount; i++) {
    const phase = ((performance.now() / 600) + i / ringCount) % 1;
    const radius = phase * Math.max(W, H) * 0.9;
    const alpha = (1 - phase) * 0.35;
    ctx.strokeStyle = `hsla(310, 100%, 65%, ${alpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  warpRAF = requestAnimationFrame(drawWarp);
}

const footMessages = [
  "> RECUPERANDO MEMÓRIAS",
  "> ATRAVESSANDO 2025",
  "> FILTRANDO ESTÁTICA",
  "> ATRAVESSANDO 2024",
  "> RECONSTRUINDO IMAGENS",
  "> ATRAVESSANDO 2023",
  "> SINCRONIZANDO ÁUDIO",
  "> ATRAVESSANDO 2022",
  "> APROXIMAÇÃO DETECTADA",
  "> BLOQUEIO EM 2021...",
];

async function runWarp() {
  show("warp");
  resizeCanvas();
  initStars($("warpCanvas"));
  warpStartTs = performance.now();
  warpRAF = requestAnimationFrame(drawWarp);

  hum();

  const bar = $("hudBar");
  const readout = $("yearReadout");
  const foot = $("hudFoot");

  const start = ANO_ATUAL;
  const end = ANO_ALVO;
  let lastBeepYear = start;

  return new Promise((resolve) => {
    const tick = () => {
      const elapsed = performance.now() - warpStartTs;
      const progress = Math.min(1, elapsed / WARP_DURATION_MS);

      const eased = progress < 0.5
        ? 2 * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 2) / 2;

      const year = start - Math.round(eased * (start - end));
      readout.textContent = year;
      bar.style.width = (progress * 100).toFixed(1) + "%";

      if (year !== lastBeepYear) {
        beep({ freq: 600 - (start - year) * 30, dur: 0.04, gain: 0.04 });
        lastBeepYear = year;
      }

      const msgIndex = Math.min(footMessages.length - 1, Math.floor(progress * footMessages.length));
      foot.textContent = footMessages[msgIndex];

      if (progress < 1) {
        requestAnimationFrame(tick);
      } else {
        readout.textContent = end;
        resolve();
      }
    };
    requestAnimationFrame(tick);
  });
}

function stopWarp() {
  if (warpRAF) cancelAnimationFrame(warpRAF);
  warpRAF = null;
}

/* ============================================================
   FLASH
   ============================================================ */
async function flash(ms = 220) {
  const f = $("flash");
  f.classList.add("on");
  whoosh(0.8);
  await sleep(ms);
  f.classList.remove("on");
}

/* ============================================================
   CHEGADA — fotos
   ============================================================ */
function parseDateFromFilename(name) {
  const m = name.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return name;
  return `${m[3]}.${m[2]}.${m[1]}`;
}

async function runArrival() {
  show("arrival");
  const container = $("photos");
  container.classList.remove("revealed");
  container.classList.add("blurred");
  clearChildren(container);
  $("revealBtn").hidden = true;
  $("againBtn").hidden = true;

  for (let i = 0; i < FOTOS.length; i++) {
    const card = document.createElement("div");
    card.className = "photo-card";
    const img = document.createElement("img");
    img.src = FOTOS[i];
    img.alt = `Foto de ${parseDateFromFilename(FOTOS[i])}`;
    const stamp = document.createElement("div");
    stamp.className = "photo-stamp";
    stamp.textContent = `> ${parseDateFromFilename(FOTOS[i])}`;
    card.appendChild(img);
    card.appendChild(stamp);
    container.appendChild(card);

    await sleep(i === 0 ? 400 : 1400);
    card.classList.add("show");
    beep({ freq: 880 + i * 220, dur: 0.18, gain: 0.05 });
  }

  await sleep(700);
  $("revealBtn").hidden = false;
}

function revealPhotos() {
  const container = $("photos");
  container.classList.add("revealed");
  $("revealBtn").hidden = true;
  whoosh(0.6);
  setTimeout(() => { $("againBtn").hidden = false; }, 1800);
}

/* ============================================================
   AGAIN
   ============================================================ */
$("revealBtn").addEventListener("click", revealPhotos);

$("againBtn").addEventListener("click", async () => {
  stopWarp();
  show("boot");
  $("promptBlock").hidden = true;
  await runBoot();
});

/* ============================================================
   START
   ============================================================ */
$("startBtn").addEventListener("click", async () => {
  getCtx();
  beep({ freq: 1320, dur: 0.08 });
  document.body.classList.add("shake");
  setTimeout(() => document.body.classList.remove("shake"), 400);

  await runWarp();
  stopWarp();
  await flash(260);
  await runArrival();
});

/* ============================================================
   resize / boot
   ============================================================ */
window.addEventListener("resize", () => {
  if (screens.warp.classList.contains("active")) resizeCanvas();
});

runBoot();
