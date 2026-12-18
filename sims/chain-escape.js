(() => {
  const canvas = document.getElementById('sim-canvas');
  const ctx = canvas.getContext('2d');
  let W, H, cx, cy, ringR, ringAngle, balls, escapedTotal;
  const MAX_BALLS = 180;
  const GAP_SIZE = 0.55; // Размер выреза в радианах (~31 градус)
  const NOTES = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25];

  function spawnBall(hueOffset = 0) {
    if (balls.length >= MAX_BALLS) return;
    const angle = Math.random() * Math.PI * 2;
    const speed = 4 + Math.random() * 4;
    balls.push({
      x: cx + (Math.random() - 0.5) * 40,
      y: cy - 40 + (Math.random() - 0.5) * 40,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 13,
      hue: (25 + hueOffset) % 360,
      escaped: false
    });
  }

  function init() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.width = canvas.offsetWidth * dpr;
    H = canvas.height = canvas.offsetHeight * dpr;
    cx = W / 2;
    cy = H / 2 + 30;
    ringR = W * 0.40;
    ringAngle = 0;
    escapedTotal = 0;
    balls = [];
    spawnBall(0);
  }

  function normalizeAngle(a) {
    while (a < 0) a += Math.PI * 2;
    while (a >= Math.PI * 2) a -= Math.PI * 2;
    return a;
  }

  function update() {
    ringAngle = normalizeAngle(ringAngle + 0.022);

    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      b.vy += 0.28; // Гравитация
      b.x += b.vx;
      b.y += b.vy;

      // Удаляем шары, улетевшие далеко за экран
      if (b.y - b.r > H + 100 || b.x < -100 || b.x > W + 100) {
        balls.splice(i, 1);
        continue;
      }

      if (b.escaped) continue;

      const dx = b.x - cx;
      const dy = b.y - cy;
      const dist = Math.hypot(dx, dy);

      if (dist + b.r >= ringR) {
        const hitAngle = normalizeAngle(Math.atan2(dy, dx));
        const gapStart = ringAngle;
        const gapEnd = normalizeAngle(ringAngle + GAP_SIZE);

        const inGap = gapStart < gapEnd
          ? (hitAngle >= gapStart && hitAngle <= gapEnd)
          : (hitAngle >= gapStart || hitAngle <= gapEnd);

        if (inGap) {
          // Шар вырвался через вырез!
          b.escaped = true;
          escapedTotal++;
          window.SIM_AUDIO.playNote(NOTES[escapedTotal % NOTES.length]);
          spawnBall(escapedTotal * 18);
          spawnBall(escapedTotal * 18 + 90);
        } else {
          // Отскок от стенки кольца
          const nx = dx / dist;
          const ny = dy / dist;
          b.x = cx + nx * (ringR - b.r);
          b.y = cy + ny * (ringR - b.r);

          const dot = b.vx * nx + b.vy * ny;
          b.vx = (b.vx - 2 * dot * nx) * 1.005 + (Math.random() - 0.5) * 0.6;
          b.vy = (b.vy - 2 * dot * ny) * 1.005;

          const sp = Math.hypot(b.vx, b.vy);
          if (sp > 22) {
            b.vx = (b.vx / sp) * 22;
            b.vy = (b.vy / sp) * 22;
          }
        }
      }
    }

    // Если вдруг все шары улетели — перезапускаем 1 шар
    if (balls.length === 0) spawnBall(escapedTotal * 15);
  }

  function draw() {
    ctx.fillStyle = 'rgba(10, 13, 21, 0.38)';
    ctx.fillRect(0, 0, W, H);

    // Вращающееся кольцо с вырезом
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, ringAngle + GAP_SIZE, ringAngle + Math.PI * 2);
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Счётчик активных шаров в центре
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.font = '800 105px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${balls.length}/${MAX_BALLS}`, cx, cy);

    // Отрисовка шаров
    balls.forEach(b => {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = `hsl(${b.hue}, 95%, 60%)`;
      ctx.fill();
    });
  }

  function loop() {
    update();
    draw();
    requestAnimationFrame(loop);
  }

  document.getElementById('btn-reset').onclick = init;
  window.addEventListener('resize', init);
  init();
  loop();
})();
