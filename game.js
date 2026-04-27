const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");

const ui = {
  turnLabel: document.querySelector("#turnLabel"),
  windLabel: document.querySelector("#windLabel"),
  roundLabel: document.querySelector("#roundLabel"),
  toast: document.querySelector("#toast"),
  angle: document.querySelector("#angle"),
  power: document.querySelector("#power"),
  angleOut: document.querySelector("#angleOut"),
  powerOut: document.querySelector("#powerOut"),
  fire: document.querySelector("#fire"),
  newRound: document.querySelector("#newRound"),
  playerHealth: document.querySelector("#playerHealth"),
  playerBar: document.querySelector("#playerBar"),
  cpuHealth: document.querySelector("#cpuHealth"),
  cpuBar: document.querySelector("#cpuBar"),
};

const W = canvas.width;
const H = canvas.height;
const ground = new Uint16Array(W);
const blastColors = ["#ffe04f", "#ff7a38", "#ff4f9f", "#9b5cff", "#00f0ff", "#3dffb5"];
const tanks = [
  { name: "You", x: 140, y: 0, color: "#3dffb5", accent: "#00f0ff", health: 100, facing: 1, ai: false },
  { name: "CPU", x: W - 150, y: 0, color: "#ff4f9f", accent: "#ffe04f", health: 100, facing: -1, ai: true },
];

let projectile = null;
let particles = [];
let stars = [];
let current = 0;
let wind = 0;
let round = 1;
let messageTimer = 0;
let gameOver = false;
let shotPath = [];

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function terrainAt(x) {
  return ground[clamp(Math.round(x), 0, W - 1)];
}

function makeStars() {
  stars = Array.from({ length: 90 }, () => ({
    x: rand(0, W),
    y: rand(12, H * 0.42),
    r: rand(0.6, 1.8),
    a: rand(0.26, 0.9),
  }));
}

function makeTerrain() {
  const seedA = rand(0, 1000);
  const seedB = rand(0, 1000);
  for (let x = 0; x < W; x += 1) {
    const n =
      Math.sin(x * 0.008 + seedA) * 54 +
      Math.sin(x * 0.019 + seedB) * 22 +
      Math.sin(x * 0.003) * 28;
    ground[x] = Math.round(H * 0.68 + n);
  }

  for (let pass = 0; pass < 5; pass += 1) {
    const copy = ground.slice();
    for (let x = 2; x < W - 2; x += 1) {
      ground[x] = Math.round((copy[x - 2] + copy[x - 1] + copy[x] + copy[x + 1] + copy[x + 2]) / 5);
    }
  }
}

function placeTanks() {
  tanks[0].x = rand(92, 210);
  tanks[1].x = rand(W - 220, W - 92);
  for (const tank of tanks) {
    tank.health = 100;
    settleTank(tank);
  }
}

function settleTank(tank) {
  tank.y = terrainAt(tank.x) - 12;
}

function newGame(nextRound = true) {
  if (nextRound) round += 1;
  projectile = null;
  particles = [];
  shotPath = [];
  gameOver = false;
  current = 0;
  wind = rand(-0.055, 0.055);
  makeStars();
  makeTerrain();
  placeTanks();
  setToast("New ridge. Your shot.");
  syncUi();
}

function resetAll() {
  round = 0;
  newGame(true);
}

function barrelAngle(tank) {
  if (tank.ai) return tank.aimAngle ?? 128;
  return Number(ui.angle.value);
}

function barrelPower(tank) {
  if (tank.ai) return tank.power ?? 64;
  return Number(ui.power.value);
}

function barrelVector(tank) {
  const degrees = barrelAngle(tank);
  const radians = (degrees * Math.PI) / 180;
  return { x: Math.cos(radians), y: -Math.sin(radians) };
}

function fire() {
  const tank = tanks[current];
  if (gameOver || projectile || tank.health <= 0) return;

  const v = barrelVector(tank);
  const speed = barrelPower(tank) * 0.22;
  projectile = {
    x: tank.x + v.x * 24,
    y: tank.y - 10 + v.y * 24,
    vx: v.x * speed,
    vy: v.y * speed,
    owner: current,
  };
  shotPath = [];
  syncUi();
}

function crater(cx, cy, radius) {
  const left = clamp(Math.floor(cx - radius), 0, W - 1);
  const right = clamp(Math.ceil(cx + radius), 0, W - 1);
  for (let x = left; x <= right; x += 1) {
    const dx = x - cx;
    const depth = Math.sqrt(Math.max(0, radius * radius - dx * dx));
    if (ground[x] < cy + depth) {
      ground[x] = clamp(Math.round(cy + depth), 0, H + 80);
    }
  }
}

function explode(x, y) {
  projectile = null;
  crater(x, y, 48);
  for (let i = 0; i < 70; i += 1) {
    const angle = rand(0, Math.PI * 2);
    const speed = rand(1.2, 8);
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: rand(28, 58),
      color: blastColors[Math.floor(rand(0, blastColors.length))],
    });
  }

  for (const tank of tanks) {
    const d = Math.hypot(tank.x - x, tank.y - y);
    if (d < 94) {
      const damage = Math.round((1 - d / 94) * 54);
      tank.health = clamp(tank.health - damage, 0, 100);
    }
    settleTank(tank);
  }

  const loser = tanks.find((tank) => tank.health <= 0);
  if (loser) {
    gameOver = true;
    setToast(`${loser.ai ? "You win" : "CPU wins"} - press New Terrain`);
  } else {
    current = current === 0 ? 1 : 0;
    wind = clamp(wind + rand(-0.018, 0.018), -0.075, 0.075);
    if (tanks[current].ai) {
      setToast("CPU lining up...");
      setTimeout(cpuTurn, 850);
    } else {
      setToast("Your shot.");
    }
  }
  syncUi();
}

function cpuTurn() {
  if (gameOver || current !== 1 || projectile) return;
  const cpu = tanks[1];
  const target = tanks[0];
  const dx = target.x - cpu.x;
  const distance = Math.abs(dx);
  const power = clamp(distance / 10.3 + rand(-8, 12), 34, 91);
  const angle = clamp(180 - (42 + distance / 42 + rand(-10, 8)), 96, 154);
  cpu.aimAngle = angle;
  cpu.power = power;
  fire();
}

function setToast(text) {
  ui.toast.hidden = false;
  ui.toast.textContent = text;
  messageTimer = 120;
}

function syncUi() {
  ui.angleOut.value = `${ui.angle.value} deg`;
  ui.powerOut.value = ui.power.value;
  ui.turnLabel.textContent = gameOver ? "Game Over" : tanks[current].name;
  ui.windLabel.textContent = `${wind >= 0 ? ">" : "<"} ${Math.abs(Math.round(wind * 1000))}`;
  ui.roundLabel.textContent = round;
  ui.playerHealth.textContent = tanks[0].health;
  ui.cpuHealth.textContent = tanks[1].health;
  ui.playerBar.style.width = `${tanks[0].health}%`;
  ui.cpuBar.style.width = `${tanks[1].health}%`;
  ui.fire.disabled = gameOver || current !== 0 || Boolean(projectile);
}

function update() {
  if (messageTimer > 0) {
    messageTimer -= 1;
    if (messageTimer === 0 && !gameOver) ui.toast.hidden = true;
  }

  if (projectile) {
    projectile.vx += wind;
    projectile.vy += 0.115;
    projectile.x += projectile.vx;
    projectile.y += projectile.vy;
    shotPath.push({ x: projectile.x, y: projectile.y });
    if (shotPath.length > 90) shotPath.shift();

    const hitTank = tanks.find((tank, index) => {
      if (index === projectile.owner) return false;
      return Math.abs(projectile.x - tank.x) < 17 && Math.abs(projectile.y - tank.y) < 18;
    });

    if (
      hitTank ||
      projectile.x < -60 ||
      projectile.x > W + 60 ||
      projectile.y > H + 80 ||
      projectile.y >= terrainAt(projectile.x)
    ) {
      explode(clamp(projectile.x, 0, W - 1), clamp(projectile.y, 0, H - 1));
    }
  }

  for (const p of particles) {
    p.vy += 0.12;
    p.x += p.vx;
    p.y += p.vy;
    p.life -= 1;
  }
  particles = particles.filter((p) => p.life > 0);
}

function drawSky() {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#27106f");
  sky.addColorStop(0.35, "#0084d6");
  sky.addColorStop(0.7, "#ff4f9f");
  sky.addColorStop(1, "#ffb84f");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W * 0.72, H * 0.18, 10, W * 0.72, H * 0.18, 360);
  glow.addColorStop(0, "rgba(255, 224, 79, 0.42)");
  glow.addColorStop(0.4, "rgba(255, 79, 159, 0.2)");
  glow.addColorStop(1, "rgba(0, 240, 255, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  for (const star of stars) {
    ctx.globalAlpha = star.a;
    ctx.fillStyle = blastColors[Math.floor((star.x + star.y) % blastColors.length)];
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = "rgba(255, 224, 79, 0.58)";
  ctx.beginPath();
  ctx.arc(W - 180, 96, 62, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
  ctx.lineWidth = 8;
  ctx.stroke();
}

function drawTerrain() {
  const dirt = ctx.createLinearGradient(0, H * 0.55, 0, H);
  dirt.addColorStop(0, "#3dffb5");
  dirt.addColorStop(0.2, "#00f0ff");
  dirt.addColorStop(0.42, "#9b5cff");
  dirt.addColorStop(0.68, "#ff4f9f");
  dirt.addColorStop(1, "#5b1cff");

  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x < W; x += 1) ctx.lineTo(x, ground[x]);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = dirt;
  ctx.fill();

  ctx.save();
  ctx.globalAlpha = 0.38;
  for (let band = 0; band < 7; band += 1) {
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x < W; x += 6) {
      ctx.lineTo(x, ground[x] + 20 + band * 34 + Math.sin(x * 0.02 + band) * 8);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = blastColors[band % blastColors.length];
    ctx.fill();
  }
  ctx.restore();

  ctx.beginPath();
  for (let x = 0; x < W; x += 1) {
    if (x === 0) ctx.moveTo(x, ground[x]);
    else ctx.lineTo(x, ground[x]);
  }
  ctx.strokeStyle = "#fff27a";
  ctx.lineWidth = 5;
  ctx.shadowColor = "#00f0ff";
  ctx.shadowBlur = 12;
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function drawTank(tank, index) {
  if (tank.health <= 0) return;
  const active = index === current && !gameOver;
  const v = barrelVector(tank);
  ctx.save();
  ctx.translate(tank.x, tank.y);

  ctx.strokeStyle = active ? "#fff27a" : "#27106f";
  ctx.lineWidth = active ? 3 : 2;
  ctx.shadowColor = active ? tank.accent : tank.color;
  ctx.shadowBlur = active ? 18 : 7;
  ctx.fillStyle = tank.color;
  ctx.beginPath();
  ctx.roundRect(-19, -10, 38, 18, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = tank.accent;
  ctx.beginPath();
  ctx.arc(0, -12, 12, Math.PI, 0);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "#fff9f3";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(v.x * 34, -12 + v.y * 34);
  ctx.stroke();

  ctx.fillStyle = "#160735";
  for (let i = -12; i <= 12; i += 12) {
    ctx.beginPath();
    ctx.arc(i, 10, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawShotPath() {
  if (shotPath.length < 2) return;
  ctx.strokeStyle = "rgba(255, 224, 79, 0.7)";
  ctx.lineWidth = 3;
  ctx.shadowColor = "#ff4f9f";
  ctx.shadowBlur = 10;
  ctx.beginPath();
  shotPath.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function drawProjectile() {
  if (!projectile) return;
  ctx.shadowColor = "#ffe04f";
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#fff9f3";
  ctx.beginPath();
  ctx.arc(projectile.x, projectile.y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawParticles() {
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life / 45, 0, 1);
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, clamp(p.life / 10, 1, 5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}

function drawWind() {
  const x = W / 2;
  const y = 82;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = wind >= 0 ? "#00f0ff" : "#ff4f9f";
  ctx.fillStyle = wind >= 0 ? "#00f0ff" : "#ff4f9f";
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 5;
  ctx.shadowColor = ctx.strokeStyle;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(-42, 0);
  ctx.lineTo(42, 0);
  ctx.stroke();
  ctx.beginPath();
  if (wind >= 0) {
    ctx.moveTo(42, 0);
    ctx.lineTo(29, -8);
    ctx.lineTo(29, 8);
  } else {
    ctx.moveTo(-42, 0);
    ctx.lineTo(-29, -8);
    ctx.lineTo(-29, 8);
  }
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawAimPreview() {
  if (current !== 0 || projectile || gameOver) return;
  const tank = tanks[0];
  const v = barrelVector(tank);
  let x = tank.x + v.x * 24;
  let y = tank.y - 10 + v.y * 24;
  let vx = v.x * Number(ui.power.value) * 0.22;
  let vy = v.y * Number(ui.power.value) * 0.22;

  ctx.fillStyle = "rgba(255, 224, 79, 0.78)";
  ctx.shadowColor = "#00f0ff";
  ctx.shadowBlur = 8;
  for (let i = 0; i < 85; i += 1) {
    vx += wind;
    vy += 0.115;
    x += vx;
    y += vy;
    if (i % 7 === 0) {
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (x < 0 || x >= W || y >= terrainAt(x)) break;
  }
  ctx.shadowBlur = 0;
}

function draw() {
  drawSky();
  drawWind();
  drawAimPreview();
  drawShotPath();
  drawTerrain();
  tanks.forEach(drawTank);
  drawProjectile();
  drawParticles();
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

ui.angle.addEventListener("input", syncUi);
ui.power.addEventListener("input", syncUi);
ui.fire.addEventListener("click", fire);
ui.newRound.addEventListener("click", resetAll);
window.addEventListener("keydown", (event) => {
  if (event.code === "Space") {
    event.preventDefault();
    fire();
  }
  if (event.key === "ArrowLeft") ui.angle.value = clamp(Number(ui.angle.value) + 1, 8, 172);
  if (event.key === "ArrowRight") ui.angle.value = clamp(Number(ui.angle.value) - 1, 8, 172);
  if (event.key === "ArrowUp") ui.power.value = clamp(Number(ui.power.value) + 2, 20, 100);
  if (event.key === "ArrowDown") ui.power.value = clamp(Number(ui.power.value) - 2, 20, 100);
  syncUi();
});

if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function roundRect(x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    this.moveTo(x + r, y);
    this.arcTo(x + width, y, x + width, y + height, r);
    this.arcTo(x + width, y + height, x, y + height, r);
    this.arcTo(x, y + height, x, y, r);
    this.arcTo(x, y, x + width, y, r);
    return this;
  };
}

resetAll();
loop();
