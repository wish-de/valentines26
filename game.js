// Across Every Distance 💘 — Clean rebuild (no wedges, no CSS bleed)
// Act 1: Collect memories
// Act 2: Survive hazards, keep connection alive
// Act 3: Collect pieces, end message
console.log("GAME.JS LOADED", Date.now());

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

canvas.style.touchAction = "none";
document.body.style.overscrollBehavior = "none";


// =====================
// SOUND
// =====================
const sfx = {
  shoot: new Audio("sounds/shoot.mp3"),
  hit: new Audio("sounds/hit.mp3"),
  power: new Audio("sounds/power.mp3"),
  wave: new Audio("sounds/wave.mp3"),
  hurt: new Audio("sounds/hurt.mp3"),
};

// allow overlapping sounds
for (const k in sfx) {
  sfx[k].volume = 0.5;
}

let W = canvas.width;
let H = canvas.height;

function resizeCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1); // cap for performance
  const cssW = Math.min(520, window.innerWidth);         // keep it sane on desktop
  const cssH = Math.min(800, window.innerHeight);

  canvas.style.width = cssW + "px";
  canvas.style.height = cssH + "px";

  canvas.width = Math.floor(cssW * dpr);
  canvas.height = Math.floor(cssH * dpr);

  // update globals used everywhere
  W = canvas.width;
  H = canvas.height;

  // scale drawing to CSS pixels
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();


// =====================
// CUSTOMIZE
// =====================
const GF_NAME = "My beloves";
const FROM_NAME = "Wish";
const FINAL_MESSAGE = `
Happy Valentine’s Day, ${GF_NAME} 💘

No matter the distance, I will always be with you, throughout your happy days and even on the sad days(yes complain to me baby).
Thank you for every call, every laugh,I love you ever said baby you are my biggest gift this valentines.
I choose you — always.

— ${FROM_NAME}
`.trim();

// =====================
// Utilities
// =====================
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);

function rr(x, y, w, h, r) {
  // ✅ clamp radius so it never breaks the path
  r = Math.max(0, Math.min(r, w / 2, h / 2));

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hardResetFrame(bg = "#0b0f1a") {
  // Reset *everything* that could leak between scenes/frames
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.shadowBlur = 0;
  ctx.shadowColor = "transparent";

  // Clear + paint base
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
}



function paintBG(color = "#0b0f1a") {
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}


function drawVignetteAndGrain(now) {
  // vignette
  ctx.save();
  const g = ctx.createRadialGradient(
    W/2, H/2, 80,
    W/2, H/2, Math.max(W,H)*0.75
  );
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,0.35)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // tiny grain
  ctx.globalAlpha = 0.05;
  for (let i = 0; i < 140; i++) {
    const x = (i * 97 + now * 0.07) % W;
    const y = (i * 151 + now * 0.09) % H;
    ctx.fillRect(x, y, 1, 1);
  }
  ctx.restore();
}

function drawHeart(x, y, s = 1, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(18 * s, 18 * s);
  ctx.beginPath();
  ctx.moveTo(0, 0.35);
  ctx.bezierCurveTo(-0.8, -0.15, -0.6, -1.0, 0, -0.55);
  ctx.bezierCurveTo(0.6, -1.0, 0.8, -0.15, 0, 0.35);
  ctx.closePath();
  ctx.fillStyle = "rgba(255,80,150,0.95)";
  ctx.fill();
  ctx.restore();
}

function drawStick(){
  if (!stick.active) return;
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = "rgba(255,255,255,0.25)";
  ctx.beginPath();
  ctx.arc(stick.sx, stick.sy, 36, 0, Math.PI*2);
  ctx.fill();

  ctx.globalAlpha = 0.55;
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath();
  ctx.arc(stick.x, stick.y, 18, 0, Math.PI*2);
  ctx.fill();
  ctx.restore();
}


function typeWrap(text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = "";
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (ctx.measureText(test).width > maxWidth) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// =====================
// Input
// =====================
const keys = new Set();
let pointer = { down: false, x: W / 2, y: H / 2, tapped: false };
let aim = { x: W/2, y: H/2 }; // mouse aim point (always updates)
let moveTouchId = null;
let shootTouchId = null;
let stick = { active: false, sx: 0, sy: 0, x: 0, y: 0 };


window.addEventListener("keydown", (e) => {
  keys.add(e.key.toLowerCase());
  if (["arrowup", "arrowdown", "arrowleft", "arrowright"].includes(e.key.toLowerCase())) {
    e.preventDefault();
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left),
    y: (e.clientY - r.top),
  };
}

canvas.addEventListener("pointerdown", (e) => {
  const p = canvasPos(e);

 const half = canvas.getBoundingClientRect().width / 2;
if (p.x < half && moveTouchId === null) {

    moveTouchId = e.pointerId;
    stick.active = true;
    stick.sx = p.x; stick.sy = p.y;
    stick.x = p.x;  stick.y = p.y;
    pointer.down = true;
    pointer.x = p.x; pointer.y = p.y;
  } 
  else if (shootTouchId === null) {
    shootTouchId = e.pointerId;
    aim.x = p.x; aim.y = p.y;
    pointer.tapped = true;
  }

  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener("pointermove", (e) => {
  const p = canvasPos(e);

  aim.x = p.x; aim.y = p.y;

  if (e.pointerId === moveTouchId) {
    stick.x = p.x; stick.y = p.y;
    pointer.x = p.x; pointer.y = p.y;
  }
});

function endPointer(e){
  if (e.pointerId === moveTouchId) {
    moveTouchId = null;
    stick.active = false;
    pointer.down = false;
  }
  if (e.pointerId === shootTouchId) {
    shootTouchId = null;
  }
}

canvas.addEventListener("pointerup", endPointer);
canvas.addEventListener("pointercancel", endPointer);



// =====================
// DEV RESET SAVE (refresh resets)
// =====================
const SAVE_KEY = "aed_save_v1";
localStorage.removeItem(SAVE_KEY);

// =====================
// State
// =====================
const state = {
  scene: "title", // title | act1 | act2 | act3 | end
  dialogue: null,
  debug: true,
};

let screenShake = 0;
let damageFlash = 0;
let fade = 0;        // 0..1
let fadeTo = 0;
let fadeSpeed = 2.6;
let pendingScene = null;
let audioUnlocked = false;


let ambient = Array.from({length: 10}, (_,i)=>({
  x: rand(20, W-20),
  y: rand(80, H-80),
  s: rand(0.35, 0.65),
  sp: rand(12, 28),
  ph: rand(0, Math.PI*2),
}));
function drawAmbientHearts(now){
  const t = now/1000;
  for(const a of ambient){
    const yy = a.y - ((t*a.sp + a.ph) % (H+60)) + 30;
    drawHeart(a.x + Math.sin(t + a.ph)*10, yy, a.s, 0.12);
  }
}

// =====================
// Dialogue
// =====================
function startDialogue(lines, onDone) {
  state.dialogue = {
    lines,
    i: 0,
    onDone,
    t: 0,
    shown: "",
    speed: 36,
    doneLine: false,
  };
}

function updateDialogue(dt) {
  const d = state.dialogue;
  if (!d) return;

  const full = d.lines[d.i];

  if (!d.doneLine) {
    d.t += dt * d.speed;
    const n = Math.floor(d.t);
    d.shown = full.slice(0, n);
    if (n >= full.length) {
      d.shown = full;
      d.doneLine = true;
    }
  }

  const advance = keys.has("e") || keys.has(" ") || pointer.tapped;
  if (advance) {
    pointer.tapped = false;
    keys.delete("e");
    keys.delete(" ");

    if (!d.doneLine) {
      d.shown = full;
      d.doneLine = true;
      return;
    }

    d.i++;
    if (d.i >= d.lines.length) {
      const cb = d.onDone;
      state.dialogue = null;
      cb && cb();
    } else {
      d.t = 0;
      d.shown = "";
      d.doneLine = false;
    }
  }
}
// lock shooting during dialogue
pointer.tapped = false;
keys.delete(" ");
keys.delete("e");

function drawDialogueBox(text) {
  const pad = 16;
  const boxW = W - 28;
  const boxH = 150;
  const x = (W - boxW) / 2;
  const y = H - boxH - 18;

  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.38)";
  rr(x, y, boxW, boxH, 18);
  ctx.fill();

  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 2;
  rr(x, y, boxW, boxH, 18);
  ctx.stroke();

  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.font = "700 14px system-ui";
  ctx.textAlign = "left";
  ctx.fillText(`${FROM_NAME} → ${GF_NAME}`, x + pad, y + pad + 8);

  ctx.fillStyle = "rgba(255,255,255,0.86)";
  ctx.font = "500 16px system-ui";
  const lines = typeWrap(text, boxW - pad * 2);
  let ty = y + 48;
  for (const ln of lines.slice(0, 4)) {
    ctx.fillText(ln, x + pad, ty);
    ty += 22;
  }

  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.font = "600 12px system-ui";
  ctx.fillText("E / Tap to continue", x + pad, y + boxH - 18);

  ctx.restore();
}

// =====================
// Particles
// =====================
let particles = [];
function spawnParticles(x, y, n = 14) {
  for (let i = 0; i < n; i++) {
    particles.push({
      x,
      y,
      vx: rand(-140, 140),
      vy: rand(-200, 60),
      life: rand(0.35, 0.7),
      t: 0,
    });
  }
}
function updateParticles(dt) {
  particles = particles.filter((p) => p.t < p.life);
  for (const p of particles) {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 520 * dt;
  }
}
function drawParticles() {
  for (const p of particles) {
    const a = 1 - p.t / p.life;
    drawHeart(p.x, p.y, 0.35, a);
  }
}

// =====================
// Player
// =====================
const player = { x: W / 2, y: H * 0.7, r: 18, speed: 220 };

function movePlayer(dt) {
  let ix = 0,
    iy = 0;
  if (keys.has("arrowleft") || keys.has("a")) ix -= 1;
  if (keys.has("arrowright") || keys.has("d")) ix += 1;
  if (keys.has("arrowup") || keys.has("w")) iy -= 1;
  if (keys.has("arrowdown") || keys.has("s")) iy += 1;

 if (stick.active) {
  const dx = stick.x - stick.sx;
  const dy = stick.y - stick.sy;
  const maxR = 70; // joystick radius
  ix += clamp(dx / maxR, -1, 1);
  iy += clamp(dy / maxR, -1, 1);
}


  const L = Math.hypot(ix, iy) || 1;
  ix /= L;
  iy /= L;

  player.x += ix * player.speed * dt;
  player.y += iy * player.speed * dt;

  player.x = clamp(player.x, 20, W - 20);
  player.y = clamp(player.y, 70, H - 20);
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x, player.y);

  ctx.beginPath();
  ctx.arc(0, 0, player.r, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fill();

  ctx.fillStyle = "rgba(0,0,0,0.65)";
  ctx.beginPath();
  ctx.arc(-6, -2, 2.3, 0, Math.PI * 2);
  ctx.arc(6, -2, 2.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(255,120,160,0.45)";
  ctx.beginPath();
  ctx.arc(-10, 4, 4, 0, Math.PI * 2);
  ctx.arc(10, 4, 4, 0, Math.PI * 2);
  ctx.fill();

  drawHeart(0, -24, 0.55, 0.9);
  ctx.restore();
}

// =====================
// ACT 1
// =====================
const act1 = {
  got: 0,
  total: 4,
  memories: [],
  init() {
    player.x = W / 2;
    player.y = H * 0.72;
    act1.got = 0;

    act1.memories = [
      { x: 90, y: 170, taken: false, msg: ["Remember our first long call?", "That was the start of everything."] },
      { x: 320, y: 240, taken: false, msg: ["The way we stay on call…", "You make hard days feel lighter."] },
      { x: 120, y: 420, taken: false, msg: ["Even when life gets busy,", "I still choose you. Every time."] },
      { x: 320, y: 520, taken: false, msg: ["Okay… one more step.", "Let’s beat the distance together 💘"] },
    ];
  },
};

function drawMemoryOrb(m) {
  if (m.taken) return;
  const t = performance.now() / 1000;
  const bob = Math.sin(t * 2 + m.x * 0.01) * 6;

  drawHeart(m.x, m.y + bob, 0.85, 0.9);

  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.arc(m.x, m.y + bob, 26, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,80,150,1)";
  ctx.fill();
  ctx.restore();
}

function updateAct1(dt) {
  if (state.dialogue) {
    updateDialogue(dt);
    return;
  }

  movePlayer(dt);

  for (const m of act1.memories) {
    if (m.taken) continue;
    const d = Math.hypot(player.x - m.x, player.y - m.y);
    const interact = keys.has("e") || pointer.tapped;

    if (d < 34 && interact) {
      pointer.tapped = false;
      keys.delete("e");

      m.taken = true;
      spawnParticles(m.x, m.y, 18);
      act1.got++;

      startDialogue(m.msg, () => {
        if (act1.got >= act1.total) {
          startDialogue(["You collected every memory.", "Now… let’s cross the distance."], () => go("act2"));
        }
      });
    }
  }
}

function drawAct1() {
  paintBG("#0d1020");
  drawAmbientHearts(performance.now());


  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.font = "900 22px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("ACT I — Our Memories", W / 2, 44);

  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.font = "600 14px system-ui";
  ctx.fillText(`Collect memories: ${act1.got}/${act1.total}`, W / 2, 66);
  ctx.restore();

  for (const m of act1.memories) drawMemoryOrb(m);
  drawPlayer();

  if (!state.dialogue) {
    for (const m of act1.memories) {
      if (m.taken) continue;
      const d = Math.hypot(player.x - m.x, player.y - m.y);
      if (d < 44) {
        ctx.save();
        ctx.fillStyle = "rgba(255,255,255,0.75)";
        ctx.font = "700 13px system-ui";
        ctx.textAlign = "center";
        ctx.fillText("E / Tap", m.x, m.y - 26);
        ctx.restore();
        break;
      }
    }
  }

  if (state.dialogue) drawDialogueBox(state.dialogue.shown);
}



// =====================
// ACT 2 — Glitch Invasion (NEW)
// Mouse aim + click/Space to shoot
// =====================
const act2 = {
  time: 45,
  hp: 100,            // "connection" health
  wave: 1,
  enemies: [],
  bullets: [],
  eBullets: [],
    score: 0,
  combo: 1,
  comboT: 0,          // combo timer (seconds)
  popT: 0,            // little “WAVE CLEARED” / “POWER UP” banner timer
  popMsg: "",

  power: {
    rapidT: 0,        // rapid fire remaining (seconds)
    shield: 0,        // 0/1 shield
  },

  drops: [],          // powerup drops on the ground
transitioning: false, // ✅ prevents wave loop when enemies are 0

  fireCD: 0,
  dashCD: 0,
  invuln: 0,
  init() {
    player.x = W/2; player.y = H*0.78;

    act2.time = 45;
    act2.hp = 100;
    act2.wave = 1;
    act2.enemies = [];
    act2.bullets = [];
    act2.eBullets = [];
    act2.fireCD = 0;
    act2.dashCD = 0;
    act2.invuln = 0;
    act2.transitioning = false; // ✅ reset wave lock


    spawnWave(1);
    spawnParticles(W/2, H/2, 120);
act2.time = 999; // remove time pressure
    act2.score = 0;
    act2.combo = 1;
    act2.comboT = 0;
    act2.popT = 0;
    act2.popMsg = "";

    act2.power.rapidT = 0;
    act2.power.shield = 0;
    act2.drops = [];


    startDialogue(
      ["ACT II — Glitch Invasion", "Aim with mouse.", "Click / Space to shoot 💘"],
      null
    );
  }
};

function spawnWave(w){
  act2.enemies.length = 0;
  act2.eBullets.length = 0;

  const n = 5 + w*2;

  if(w === 3){
  act2.enemies.push({
    type: "boss",
    x: W/2,
    y: 200,
    vx: 0,
    vy: 0,
    r: 40,
    hp: 12,
    t: 0,
    shootCD: 0.6,
    dashCD: 1.2
  });
}

  for(let i=0;i<n;i++){
    const typeRoll = Math.random();
    const type = typeRoll < 0.60 ? "chaser" : (typeRoll < 0.85 ? "dasher" : "shooter");

    act2.enemies.push({
      type,
      x: rand(50, W-50),
      y: rand(110, H-160),
      vx: 0,
      vy: 0,
      r: type==="shooter" ? 22 : 20,
      hp: type==="shooter" ? 3 : (type==="dasher" ? 2 : 2),
      t: rand(0, 10),
      shootCD: rand(0.4, 1.2),
      dashCD: rand(0.8, 1.6),
    });
  }
}

function tryShoot(){
  if(act2.fireCD > 0) return;

  // direction from player to aim
  let dx = aim.x - player.x;
  let dy = aim.y - player.y;
  const L = Math.hypot(dx,dy) || 1;
  dx /= L; dy /= L;

  act2.bullets.push({
    x: player.x + dx*(player.r+8),
    y: player.y + dy*(player.r+8),
    vx: dx * 620,
    vy: dy * 620,
    r: 5,
    life: 0.9
  });
sfx.shoot.currentTime = 0;
sfx.shoot.play();

   act2.fireCD = (act2.power.rapidT > 0) ? 0.07 : 0.14;

}
function hurtPlayer(amount){
  if(act2.invuln > 0) return;

  // shield blocks one hit
  if(act2.power.shield > 0){
    act2.power.shield = 0;
    act2.invuln = 0.35;
    screenShake = 0.22;
    damageFlash = 0.18;
    pop("SHIELD BROKE!");
    return;
  }
sfx.hurt.currentTime = 0;
sfx.hurt.play();

  act2.hp -= amount;
  act2.invuln = 0.35;

  screenShake = 0.25;
  damageFlash = 0.25;

  // combo penalty
  act2.combo = 1;
  act2.comboT = 0;
}


function pop(msg){
  act2.popMsg = msg;
  act2.popT = 1.2; // seconds
}

function spawnDrop(x, y){
  const roll = Math.random();
  const kind = roll < 0.45 ? "RAPID" : (roll < 0.80 ? "SHIELD" : "NUKE");
  act2.drops.push({
    kind,
    x, y,
    r: 14,
    t: 0
  });
}

function applyDrop(kind){
    sfx.power.currentTime = 0;
sfx.power.play();

  if(kind === "RAPID"){
    act2.power.rapidT = Math.max(act2.power.rapidT, 3.0);
    pop("RAPID FIRE!");
  }
  if(kind === "SHIELD"){
    act2.power.shield = 1;
    pop("SHIELD UP!");
  }
  if(kind === "NUKE"){
    // clear everything except boss
    act2.enemies = act2.enemies.filter(e => e.type === "boss");
    spawnParticles(W/2, H/2, 90);
    pop("NUKE 💥");
  }
}


function updateAct2(dt){
if (state.dialogue) {
  updateDialogue(dt);
  // DON'T return — let enemies keep moving behind the dialogue
}


screenShake = Math.max(0, screenShake - dt);
damageFlash = Math.max(0, damageFlash - dt);

  // power timers
  act2.power.rapidT = Math.max(0, act2.power.rapidT - dt);

  // combo timer decay
  act2.comboT = Math.max(0, act2.comboT - dt);
  if (act2.comboT === 0) act2.combo = 1;


  // timers
  act2.time -= dt;
  act2.fireCD = Math.max(0, act2.fireCD - dt);
  act2.dashCD = Math.max(0, act2.dashCD - dt);
  act2.invuln = Math.max(0, act2.invuln - dt);

  // movement
  movePlayer(dt);

  // dash (Shift)
  if((keys.has("shift")) && act2.dashCD <= 0){
    // dash toward aim direction (feels good with mouse aim)
    let dx = aim.x - player.x;
    let dy = aim.y - player.y;
    const L = Math.hypot(dx,dy) || 1;
    dx /= L; dy /= L;

    player.x = clamp(player.x + dx*130, 20, W-20);
    player.y = clamp(player.y + dy*130, 70, H-20);

    act2.dashCD = 1.2;
    act2.invuln = 0.25;
  }

  // shooting input
  const shootPressed =
  state.scene === "act2" && !state.dialogue && (pointer.tapped || keys.has(" ") || keys.has("e"));

  if(shootPressed){
    pointer.tapped = false;
    keys.delete(" ");
    keys.delete("e");
    tryShoot();
  }

  // update player bullets
  for(const b of act2.bullets){
    b.life -= dt;
    b.x += b.vx*dt;
    b.y += b.vy*dt;
  }
  act2.bullets = act2.bullets.filter(b =>
    b.life > 0 && b.x>-30 && b.x<W+30 && b.y>-30 && b.y<H+30
  );

  // enemy AI
  for(const e of act2.enemies){
    e.t += dt;

    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const dist = Math.hypot(dx,dy) || 1;
    const ux = dx/dist, uy = dy/dist;

    if(e.type === "chaser"){
      const sp = 105;
      e.vx = ux*sp;
      e.vy = uy*sp;
    }

    if(e.type === "dasher"){
      e.dashCD -= dt;
      if(e.dashCD <= 0){
        // quick burst
        const sp = 320;
        e.vx = ux*sp;
        e.vy = uy*sp;
        e.dashCD = rand(0.9, 1.5);
      } else {
        // friction
        e.vx *= (1 - dt*2.2);
        e.vy *= (1 - dt*2.2);
      }
    }

    if(e.type === "shooter"){
      // keep some distance
      const targetDist = 200;
      const sp = 80;
      if(dist < targetDist){
        e.vx = -ux*sp;
        e.vy = -uy*sp;
      } else {
        e.vx *= (1 - dt*3);
        e.vy *= (1 - dt*3);
      }

      e.shootCD -= dt;
      if(e.shootCD <= 0){
        // fire at player
        act2.eBullets.push({
          x: e.x,
          y: e.y,
          vx: ux*260,
          vy: uy*260,
          r: 6,
          life: 2.2
        });
        e.shootCD = rand(0.7, 1.25);
      }
    }
if(e.type === "boss"){
  const sp = 70;
  e.vx = Math.sin(e.t*1.5)*sp;
  e.vy = Math.cos(e.t*1.2)*sp;

  e.shootCD -= dt;
  if(e.shootCD <= 0){
    for(let i=0;i<8;i++){
      const angle = (Math.PI*2/8)*i;
      act2.eBullets.push({
        x:e.x,
        y:e.y,
        vx: Math.cos(angle)*220,
        vy: Math.sin(angle)*220,
        r:6,
        life:2
      });
    }
    e.shootCD = 1.4;
  }
}

    e.x += e.vx*dt;
    e.y += e.vy*dt;

    // keep inside arena
    e.x = clamp(e.x, 35, W-35);
    e.y = clamp(e.y, 90, H-90);
  }

  // enemy bullets
  for(const b of act2.eBullets){
    b.life -= dt;
    b.x += b.vx*dt;
    b.y += b.vy*dt;

    const d = Math.hypot(player.x - b.x, player.y - b.y);
    if(d < player.r + b.r){
      b.life = -1;
      hurtPlayer(10);
    }
  }
  act2.eBullets = act2.eBullets.filter(b => b.life>0);

  // collisions: player bullets -> enemies
  for(const b of act2.bullets){
    for(const e of act2.enemies){
      const d = Math.hypot(b.x - e.x, b.y - e.y);
      if(d < b.r + e.r){
        b.life = -1;
            e.hp -= 1;
sfx.hit.currentTime = 0;
sfx.hit.play();

        // combo reward
        act2.combo = Math.min(9, act2.combo + 1);
        act2.comboT = 2.0; // keep combo alive 2s
        act2.score += Math.floor(10 * act2.combo);

        spawnParticles(e.x, e.y, 12);

      }
    }
  }
  act2.bullets = act2.bullets.filter(b => b.life>0);

  // collisions: enemies -> player (contact)
  for(const e of act2.enemies){
    const d = Math.hypot(player.x - e.x, player.y - e.y);
    if(d < player.r + e.r){
      hurtPlayer(18*dt); // gentle continuous damage
    }
  }

   // remove dead enemies + maybe spawn a drop
  const stillAlive = [];
  for(const e of act2.enemies){
    if(e.hp > 0){
      stillAlive.push(e);
    } else {
      // kill reward
      act2.score += Math.floor(50 * act2.combo);

      // chance drop (boss drops always later)
      if(e.type !== "boss" && Math.random() < 0.18){
        spawnDrop(e.x, e.y);
      }

      spawnParticles(e.x, e.y, 26);
      screenShake = Math.max(screenShake, 0.18);
    }
  }
  act2.enemies = stillAlive;


  // win wave -> next wave (3 waves then act3)
// win wave -> next wave (3 waves then act3)
if (!act2.transitioning && act2.enemies.length === 0) {
  act2.transitioning = true; // 🔒 lock so it can't trigger every frame
sfx.wave.currentTime = 0;
sfx.wave.play();

  act2.wave++;

  if (act2.wave <= 3) {
    pop("WAVE CLEARED!");
    startDialogue(
      [`Wave ${act2.wave - 1} cleared.`, `Wave ${act2.wave} incoming…`],
      () => {
        spawnWave(act2.wave);
        act2.transitioning = false; // 🔓 unlock after spawning
      }
    );

    pop(`WAVE ${act2.wave} INCOMING!`);
    spawnParticles(W / 2, H / 2, 60);
  } else {
    startDialogue(
      ["You beat the glitches.", "Our connection held strong 💗"],
      () => {
        act2.transitioning = false;
        go("act3");
      }
    );
  }
}


  // fail conditions
  act2.hp = clamp(act2.hp, 0, 100);
  if(act2.hp <= 0){
    startDialogue(["Connection crashed…", "Try again — I’m still here 💘"], ()=> act2.init());
  }
  if(act2.time <= 0){
    startDialogue(["Time’s up…", "One more run 💗"], ()=> act2.init());
  }

  // update + collect drops
  for(const d of act2.drops){
    d.t += dt;
    // small bob
    d.y += Math.sin(d.t*6) * 0.15;
    const dist = Math.hypot(player.x - d.x, player.y - d.y);
    if(dist < player.r + d.r){
      d.t = 999; // mark for removal
      applyDrop(d.kind);
      spawnParticles(d.x, d.y, 18);
    }
  }
  act2.drops = act2.drops.filter(d => d.t < 100);


}


function drawAct2(){
    let shakeX = 0;
let shakeY = 0;

if(screenShake > 0){
  shakeX = (Math.random()-0.5) * 10 * screenShake;
  shakeY = (Math.random()-0.5) * 10 * screenShake;
}

ctx.save();
ctx.translate(shakeX, shakeY);
  act2.popT = Math.max(0, act2.popT - 1/60); // simple decay (good enough)

  paintBG("#0a0f1a");

  // HEADER
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.font = "900 22px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("ACT II — Glitch Invasion", W/2, 44);

  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.font = "600 14px system-ui";
  ctx.fillText(`Wave: ${act2.wave}/3   Enemies: ${act2.enemies.length}   Time: ${Math.ceil(act2.time)}s`, W/2, 66);
  ctx.restore();

  // ✅ ADD BLOCKS BELOW ONE BY ONE
    // CROSSHAIR
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.arc(aim.x, aim.y, 10, 0, Math.PI*2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(aim.x-16, aim.y); ctx.lineTo(aim.x+16, aim.y);
  ctx.moveTo(aim.x, aim.y-16); ctx.lineTo(aim.x, aim.y+16);
  ctx.stroke();
  ctx.restore();
  // PLAYER BULLETS
  ctx.save();
  for (const b of act2.bullets) {
    if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !Number.isFinite(b.r)) continue;

    ctx.globalAlpha = 0.95;
    ctx.fillStyle = "rgba(255,80,150,0.95)";
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // ENEMY BULLETS
  ctx.save();
  for (const b of act2.eBullets) {
    if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !Number.isFinite(b.r)) continue;

    ctx.globalAlpha = 0.9;
    ctx.fillStyle = "rgba(180,200,255,0.85)";
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // DROPS
  for(const d of act2.drops){
    ctx.save();
    ctx.globalAlpha = 0.95;
    // little icon
    if(d.kind === "RAPID") ctx.fillStyle = "rgba(255,80,150,0.95)";
    if(d.kind === "SHIELD") ctx.fillStyle = "rgba(180,220,255,0.95)";
    if(d.kind === "NUKE") ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI*2);
    ctx.fill();

    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.font = "900 10px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(d.kind, d.x, d.y+3);
    ctx.restore();
  }


    // ENEMIES
  ctx.save();
  for (const e of act2.enemies) {
    // ✅ guard against NaN/Infinity (this is the #1 cause of “giant wedge” artifacts)
    if (!Number.isFinite(e.x) || !Number.isFinite(e.y) || !Number.isFinite(e.r)) continue;

    const isShooter = e.type === "shooter";
    const isDasher = e.type === "dasher";

    // glow ring
    ctx.globalAlpha = 0.18;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r + 14, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,1)";
    ctx.fill();

    // body
    ctx.globalAlpha = 0.33;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    ctx.fill();

    // label
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.font = "800 12px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(isShooter ? "GLITCH⚡" : (isDasher ? "GLITCH→" : "GLITCH"), e.x, e.y + 4);

    // hp pips
    ctx.globalAlpha = 0.8;
    for (let i = 0; i < e.hp; i++) {
      drawHeart(e.x - (e.hp - 1) * 10 / 2 + i * 10, e.y + e.r + 18, 0.28, 0.85);
    }
  }
  ctx.restore();

    // PLAYER (flash if invuln)
  ctx.save();
  if (act2.invuln > 0) {
    ctx.globalAlpha = 0.65;
    drawPlayer();
  } else {
    drawPlayer();
  }
  ctx.restore();

    // HP BAR (Connection)
  ctx.save();
  const bx = 16, by = H - 26, bw = W - 32, bh = 10;

  ctx.fillStyle = "rgba(255,255,255,0.10)";
  rr(bx, by, bw, bh, 999);
  ctx.fill();

  ctx.fillStyle = "rgba(255,80,150,0.75)";
  rr(bx, by, bw * (act2.hp / 100), bh, 999);
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,0.70)";
  ctx.font = "700 12px system-ui";
  ctx.textAlign = "left";
  ctx.fillText("Connection", bx, by - 6);
  ctx.restore();

  // HUD: score / combo / powerups
  ctx.save();
  rr(12, 86, 180, 72, 14);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.font = "800 12px system-ui";
  ctx.textAlign = "left";
  ctx.fillText(`Score: ${act2.score}`, 22, 110);
  ctx.fillText(`Combo: x${act2.combo}`, 22, 128);

  const rapid = act2.power.rapidT > 0 ? `${act2.power.rapidT.toFixed(1)}s` : "—";
  ctx.fillText(`Rapid: ${rapid}`, 22, 146);
  ctx.fillText(`Shield: ${act2.power.shield ? "ON" : "—"}`, 22, 164);
  ctx.restore();

  if(act2.popT > 0){
    ctx.save();
    ctx.globalAlpha = Math.min(1, act2.popT);
    rr(W/2 - 140, 92, 280, 36, 999);
    ctx.fillStyle = "rgba(255,255,255,0.10)";
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.font = "900 14px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(act2.popMsg, W/2, 116);
    ctx.restore();
  }



if(damageFlash > 0){
  ctx.save();
  ctx.globalAlpha = damageFlash;
  ctx.fillStyle = "rgba(255,80,150,0.5)";
  ctx.fillRect(0,0,W,H);
  ctx.restore();
}


ctx.restore();

}





// =====================
// ACT 3
// =====================
const act3 = {
  pieces: [],
  got: 0,
  total: 6,
  init() {
    player.x = W / 2;
    player.y = H * 0.72;
    act3.got = 0;

    act3.pieces = Array.from({ length: act3.total }, (_, i) => ({
      x: rand(70, W - 70),
      y: rand(130, H - 180),
      taken: false,
      wob: rand(0, Math.PI * 2),
      label: ["Trust", "Effort", "Patience", "Care", "Time", "Us"][i],
    }));
  },
};

function updateAct3(dt) {
  if (state.dialogue) {
    updateDialogue(dt);
    return;
  }

  movePlayer(dt);

  for (const p of act3.pieces) {
    if (p.taken) continue;

    p.wob += dt * 2.3;
    const py = p.y + Math.sin(p.wob) * 6;

    const d = Math.hypot(player.x - p.x, player.y - py);
    const interact = keys.has("e") || pointer.tapped;

    if (d < 34 && interact) {
      pointer.tapped = false;
      keys.delete("e");

      p.taken = true;
      spawnParticles(p.x, py, 18);
      act3.got++;

      startDialogue([`You collected: ${p.label}.`, "Keep going…"], () => {
        if (act3.got >= act3.total) {
          startDialogue(["You built it.", "Now… read this."], () => go("end"));
        }
      });
    }
  }
}

function drawAct3() {
  paintBG("#0b1020");
drawAmbientHearts(performance.now());

  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.font = "900 22px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("ACT III — The Future", W / 2, 44);

  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.font = "600 14px system-ui";
  ctx.fillText(`Build pieces: ${act3.got}/${act3.total}`, W / 2, 66);
  ctx.restore();

  const progress = act3.got / act3.total;

  ctx.save();
  ctx.globalAlpha = 0.18;
  drawHeart(W / 2, H / 2 - 40, 4.2, 0.20);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H * progress);
  ctx.clip();
  drawHeart(W / 2, H / 2 - 40, 4.2, 0.65);
  ctx.restore();

  for (const p of act3.pieces) {
    if (p.taken) continue;
    const py = p.y + Math.sin(p.wob) * 6;

    drawHeart(p.x, py, 0.75, 0.95);

    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.70)";
    ctx.font = "700 12px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(p.label, p.x, py + 28);
    ctx.restore();
  }

  drawPlayer();

  if (state.dialogue) drawDialogueBox(state.dialogue.shown);
}

// =====================
// END
// =====================
const end = {
  t: 0,
  shown: "",
  speed: 30,
  done: false,
  init() {
    end.t = 0;
    end.shown = "";
    end.done = false;
  },
};

function updateEnd(dt) {
  if (!end.done) {
    end.t += dt * end.speed;
    const n = Math.floor(end.t);
    end.shown = FINAL_MESSAGE.slice(0, n);
    if (n >= FINAL_MESSAGE.length) {
      end.shown = FINAL_MESSAGE;
      end.done = true;
    }
  }

  if (end.done && (keys.has("r") || pointer.tapped)) {
    pointer.tapped = false;
    keys.delete("r");
    go("title");
  }
}

function drawEnd() {
  paintBG("#0b0f1a");

  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  const cw = W - 44,
    ch = 420;
  const x = (W - cw) / 2,
    y = 140;

  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  rr(x, y, cw, ch, 22);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 2;
  rr(x, y, cw, ch, 22);
  ctx.stroke();

  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.font = "900 22px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("For you 💘", W / 2, y + 42);

  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.font = "500 16px system-ui";
  ctx.textAlign = "left";
  const pad = 18;

  const lines = end.shown.split("\n");
  let ty = y + 80;
  for (const ln of lines) {
    const wrapped = typeWrap(ln, cw - pad * 2);
    for (const wln of wrapped) {
      ctx.fillText(wln, x + pad, ty);
      ty += 22;
    }
    ty += 6;
  }

  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.font = "700 12px system-ui";
  ctx.textAlign = "center";
  ctx.fillText(end.done ? "Press R / Tap to restart" : "…", W / 2, y + ch - 18);

  ctx.restore();
}

// =====================
// TITLE
// =====================
function updateTitle() {
  if (keys.has(" ") || keys.has("e") || pointer.tapped) {
    pointer.tapped = false;
    keys.delete(" ");
    keys.delete("e");
    go("act1");
  }
}

function drawTitle() {
  paintBG("#0b0f1a");

  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.font = "900 28px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("Across Every Distance", W / 2, 150);

  ctx.fillStyle = "rgba(255,255,255,0.70)";
  ctx.font = "600 16px system-ui";
  ctx.fillText(`A little game for ${GF_NAME}`, W / 2, 184);

  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.font = "600 13px system-ui";
  ctx.fillText("Press Space / E or Tap to begin", W / 2, 222);

  const t = performance.now() / 1000;
  for (let i = 0; i < 5; i++) {
    drawHeart(W * (0.2 + i * 0.15), 320 + Math.sin(t * 1.6 + i) * 18, 0.8, 0.8);
  }

  ctx.restore();
}

// =====================
// Scene switching
// =====================
function go(name) {
  // cinematic fade
  pendingScene = name;
  fadeTo = 1;
}

function commitScene(name){
  state.dialogue = null;
  state.scene = name;

  if (name === "act1") act1.init();
  if (name === "act2") act2.init();
  if (name === "act3") act3.init();
  if (name === "end") end.init();
}


// =====================
// Debug HUD
// =====================
function debugHUD() {
  if (!state.debug) return;
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  rr(10, 10, 220, 44, 12);
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.font = "600 12px system-ui";
  ctx.textAlign = "left";
  ctx.fillText(`scene: ${state.scene}`, 20, 34);
  ctx.restore();
}

// =====================
// Main loop
// =====================
let last = performance.now();

function loop(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
if (!window.__frameCount) window.__frameCount = 0;
window.__frameCount++;
if (window.__frameCount % 120 === 0) console.log("frames", window.__frameCount);

  updateParticles(dt);

  // base background + sparkles
// base background + sparkles (hard reset prevents wedges/state leaks)
hardResetFrame("#0b0f1a");

  const t = now / 1000;
  for (let i = 0; i < 22; i++) {
    const x = (i * 97 + t * 28) % (W + 60) - 30;
    const y = (i * 151 + t * 16) % (H + 60) - 30;
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.beginPath();
    ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }

  // update
  if (state.scene === "title") updateTitle(dt);
  if (state.scene === "act1") updateAct1(dt);
  if (state.scene === "act2") updateAct2(dt);
  if (state.scene === "act3") updateAct3(dt);
  if (state.scene === "end") updateEnd(dt);

  // draw
  if (state.scene === "title") drawTitle();
  if (state.scene === "act1") drawAct1();
  if (state.scene === "act2") drawAct2();
  if (state.scene === "act3") drawAct3();
  if (state.scene === "end") drawEnd();

  drawParticles();
  debugHUD();
  drawVignetteAndGrain(now);

  drawStick();



  // fade update
const target = fadeTo;
fade += (target - fade) * Math.min(1, dt * fadeSpeed);

// when fully faded out, switch scene and fade back in
if (fadeTo === 1 && fade > 0.98 && pendingScene){
  commitScene(pendingScene);
  pendingScene = null;
  fadeTo = 0;
}

// draw fade overlay
if (fade > 0.01){
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.fillStyle = "#0b0f1a";
  ctx.fillRect(0,0,W,H);
  ctx.restore();
}


  requestAnimationFrame(loop);
}

commitScene("title");  // start immediately
fade = 0;
fadeTo = 0;
pendingScene = null;
requestAnimationFrame(loop);
