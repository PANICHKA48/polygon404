(() => {
  const canvas = document.getElementById('sim-canvas');
  const ctx = canvas.getContext('2d');
  const VER = window.SIM_VERSION || 1;
  let W, H, cx, cy, ringR, ball, bounces, trail, laserAngle, laserCooldown, soundCooldown;
  const NOTES = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25];

  function playSoft(freq) {
    if (soundCooldown > 0) return;
    soundCooldown = 5;
    window.SIM_AUDIO.playNote(freq);
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const newW = canvas.offsetWidth * dpr;
    const newH = canvas.offsetHeight * dpr;
    if (!newW || !newH) return;
    W = canvas.width = newW;
    H = canvas.height = newH;
    cx = W / 2;
    cy = H / 2 + 30;
    ringR = W * 0.41;
  }

  function init() {
    resizeCanvas();
    bounces = 0;
    laserAngle = 0;
    laserCooldown = 0;
    soundCooldown = 0;
    trail = [];
    ball = { x: cx + 45, y: cy - 85, vx: 4.5, vy: 1.5, r: 18, hue: 25 };
  }

  function clampSpeed() {
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 22) {
      ball.vx = (ball.vx / speed) * 22;
      ball.vy = (ball.vy / speed) * 22;
    }
  }

  function update() {
    if (soundCooldown > 0) soundCooldown--;
    if (laserCooldown > 0) laserCooldown--;

    ball.vy += 0.28; // Обычная гравитация вниз, как на 1-м дне
    ball.x += ball.vx;
    ball.y += ball.vy;

    trail.push({ x: ball.x, y: ball.y, r: ball.r, hue: ball.hue });
    if (trail.length > 20) trail.shift();

    // День 2+: просто непробиваемый вращающийся лазер-отбойник
    if (VER >= 2) {
      laserAngle += 0.015;
      const lx = cx + Math.cos(laserAngle) * ringR;
      const ly = cy + Math.sin(laserAngle) * ringR;
      const dxL = lx - cx, dyL = ly - cy;
      const t = Math.max(0, Math.min(1, ((ball.x - cx) * dxL + (ball.y - cy) * dyL) / (ringR * ringR)));
      const nearX = cx + t * dxL, nearY = cy + t * dyL;
      const distToLaser = Math.hypot(ball.x - nearX, ball.y - nearY);

      if (distToLaser <= ball.r + 5) {
        const pushX = distToLaser > 0 ? (ball.x - nearX) / distToLaser : -Math.sin(laserAngle);
        const pushY = distToLaser > 0 ? (ball.y - nearY) / distToLaser : Math.cos(laserAngle);
        ball.x = nearX + pushX * (ball.r + 6);
        ball.y = nearY + pushY * (ball.r + 6);

        const dot = ball.vx * pushX + ball.vy * pushY;
        ball.vx = ball.vx - 2 * dot * pushX;
        ball.vy = ball.vy - 2 * dot * pushY;
        clampSpeed();

        if (laserCooldown === 0) {
          laserCooldown = 12;
          ball.hue = (ball.hue + 45) % 360;
          playSoft(659.25);
        }
      }
    }

    const dx = ball.x - cx;
    const dy = ball.y - cy;
    const dist = Math.hypot(dx, dy);

    if (dist + ball.r >= ringR) {
      const nx = dx / dist;
      const ny = dy / dist;
      ball.x = cx + nx * (ringR - ball.r);
      ball.y = cy + ny * (ringR - ball.r);

      const dot = ball.vx * nx + ball.vy * ny;
      ball.vx = (ball.vx - 2 * dot * nx) * 1.012 + (Math.random() - 0.5) * 1.4;
      ball.vy = (ball.vy - 2 * dot * ny) * 1.012;
      clampSpeed();

      bounces++;
      ball.hue = (ball.hue + 10) % 360;
      if (ball.r < 58) ball.r += 0.45;
      playSoft(NOTES[bounces % NOTES.length]);
    }
  }

  function draw() {
    ctx.fillStyle = 'rgba(10, 13, 21, 0.35)';
    ctx.fillRect(0, 0, W, H);

    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 7;
    ctx.stroke();

    if (VER >= 2) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(laserAngle) * ringR, cy + Math.sin(laserAngle) * ringR);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 6;
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.font = '800 110px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(bounces, cx, cy);

    trail.forEach((t, i) => {
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r * (i / trail.length), 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${t.hue}, 90%, 55%, ${(i / trail.length) * 0.4})`;
      ctx.fill();
    });

    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fillStyle = `hsl(${ball.hue}, 95%, 60%)`;
    ctx.fill();
  }

  let lastTime = 0;
  function loop(timestamp) {
    requestAnimationFrame(loop);
    if (!lastTime) lastTime = timestamp;
    const elapsed = timestamp - lastTime;
    // Ограничиваем шаг физики строго 60 кадрами в секунду (16.6 мс), даже на 120 Гц экранах iPhone
    if (elapsed >= 16) {
      lastTime = timestamp - (elapsed % 16);
      update();
      draw();
    }
  }

  document.getElementById('btn-reset').onclick = init;
  window.addEventListener('resize', resizeCanvas);
  init();
  requestAnimationFrame(loop);
})();
