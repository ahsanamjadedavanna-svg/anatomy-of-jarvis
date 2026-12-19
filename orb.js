const canvas = document.getElementById("orb");
const ctx = canvas.getContext("2d");
let half = 250;

function resize() {
  const dpr = window.devicePixelRatio || 1;
  const size = Math.min(window.innerWidth * 0.9, 480);
  half = size / 2;
  canvas.style.width = size + "px";
  canvas.style.height = size + "px";
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resize();
window.addEventListener("resize", resize);

const mouse = { x: 0, y: 0 };
window.addEventListener("mousemove", function (e) {
  const r = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
  mouse.y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
});

const rings = [
  { r: 0.28, n: 40,  speed: 0.8,   ax: 0.0,  color: "#0a6cff", dot: 2.5 },
  { r: 0.40, n: 60,  speed: -0.5,  ax: 0.6,  color: "#00a3c4", dot: 2 },
  { r: 0.52, n: 80,  speed: 0.35,  ax: -0.5, color: "#0a6cff", dot: 2 },
  { r: 0.64, n: 100, speed: -0.25, ax: 1.0,  color: "#ff8a00", dot: 1.8 },
  { r: 0.76, n: 120, speed: 0.15,  ax: 0.2,  color: "#00a3c4", dot: 1.5 }
];
const labels = ["LISTEN", "PARSE", "INTENT", "ACT", "REPLY"];

// expanding pulse rings (also triggered by clicks and by the pipeline)
const pulses = [];
function addPulse() { pulses.push({ r: 0.1 }); }
window.orbPulse = addPulse;
canvas.addEventListener("click", addPulse);

// rotate a 3D point around the X axis, then the Y axis
function rotate(x, y, z, ax, ay) {
  const x1 = x * Math.cos(ay) + z * Math.sin(ay);
  const z1 = -x * Math.sin(ay) + z * Math.cos(ay);
  const y1 = y * Math.cos(ax) - z1 * Math.sin(ax);
  const z2 = y * Math.sin(ax) + z1 * Math.cos(ax);
  return { x: x1, y: y1, z: z2 };
}

let tiltX = 0, tiltY = 0, last = 0, lastPulse = 0;

function draw(time) {
  const t = time / 1000;
  const dt = Math.min(t - last, 0.05);
  last = t;
  ctx.clearRect(0, 0, half * 2, half * 2);

  tiltY += (mouse.x * 0.9 - tiltY) * 0.05;
  tiltX += (-mouse.y * 0.9 - tiltX) * 0.05;

  if (t - lastPulse > 3) { addPulse(); lastPulse = t; }

  // pulse rings
  for (let i = pulses.length - 1; i >= 0; i--) {
    const p = pulses[i];
    p.r += dt * 0.35;
    if (p.r > 0.95) { pulses.splice(i, 1); continue; }
    ctx.globalAlpha = (1 - p.r / 0.95) * 0.5;
    ctx.strokeStyle = "#0a6cff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(half, half, p.r * half, 0, Math.PI * 2);
    ctx.stroke();
  }

  // dot rings
  rings.forEach(function (ring, idx) {
    const pts = [];
    for (let i = 0; i < ring.n; i++) {
      const a = (i / ring.n) * Math.PI * 2 + t * ring.speed;
      const x = Math.cos(a) * ring.r * half;
      const y = Math.sin(a) * ring.r * half;
      const p0 = rotate(x, y, 0, ring.ax, 0);
      pts.push(rotate(p0.x, p0.y, p0.z, tiltX, tiltY));
    }

    // thin outline through the dots
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.18;
    ctx.beginPath();
    pts.forEach(function (p, i) {
      if (i === 0) ctx.moveTo(half + p.x, half + p.y);
      else ctx.lineTo(half + p.x, half + p.y);
    });
    ctx.closePath();
    ctx.stroke();

    // spokes from the core on the inner ring
    if (idx === 0) {
      pts.forEach(function (p, i) {
        if (i % 4 === 0) {
          ctx.globalAlpha = 0.15;
          ctx.beginPath();
          ctx.moveTo(half, half);
          ctx.lineTo(half + p.x, half + p.y);
          ctx.stroke();
        }
      });
    }

    // dots
    ctx.fillStyle = ring.color;
    pts.forEach(function (p) {
      const depth = p.z / half;
      ctx.globalAlpha = Math.max(0.15, 0.55 + depth * 0.5);
      ctx.beginPath();
      ctx.arc(half + p.x, half + p.y, ring.dot * (1 + depth * 0.5), 0, Math.PI * 2);
      ctx.fill();
    });
  });

  // orbiting stage labels
  ctx.font = "11px monospace";
  ctx.textAlign = "center";
  ctx.fillStyle = "#0a6cff";
  labels.forEach(function (text, i) {
    const a = t * 0.3 + i * (Math.PI * 2 / labels.length);
    const x = Math.cos(a) * 0.88 * half;
    const y = Math.sin(a) * 0.88 * half;
    const p0 = rotate(x, y, 0, 0.3, 0);
    const p = rotate(p0.x, p0.y, p0.z, tiltX, tiltY);
    ctx.globalAlpha = Math.max(0.2, 0.6 + (p.z / half) * 0.6);
    ctx.fillText(text, half + p.x, half + p.y);
  });

  // glowing, pulsing core
  const dist = Math.min(Math.hypot(mouse.x, mouse.y), 1);
  const core = 12 + (1 - dist) * 12 + Math.sin(t * 3) * 2;
  ctx.fillStyle = "#0a6cff";
  ctx.globalAlpha = 0.15;
  ctx.beginPath();
  ctx.arc(half, half, core * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(half, half, core, 0, Math.PI * 2);
  ctx.fill();

  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);