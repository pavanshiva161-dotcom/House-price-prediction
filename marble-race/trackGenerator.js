// ─── Track Generator ───
// Procedurally generates tracks with ramps, funnels, obstacles, drops, etc.

class TrackGenerator {
  constructor(physics, rng) {
    this.physics = physics;
    this.rng = rng;
    this.trackWidth = 600;
    this.wallThickness = 12;
  }

  generate(theme, marbleCount) {
    const gen = this[`_${theme}`] || this._classic;
    return gen.call(this, marbleCount);
  }

  // Utility: add angled ramp between two points
  _ramp(x1, y1, x2, y2, thickness = this.wallThickness) {
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.sqrt(dx * dx + dy * dy);
    const angle = Math.atan2(dy, dx);
    return this.physics.addWall(cx, cy, len, thickness, angle);
  }

  _funnel(cx, y, topWidth, bottomWidth, height) {
    const leftTopX = cx - topWidth / 2;
    const leftBotX = cx - bottomWidth / 2;
    const rightTopX = cx + topWidth / 2;
    const rightBotX = cx + bottomWidth / 2;
    this._ramp(leftTopX, y, leftBotX, y + height);
    this._ramp(rightTopX, y, rightBotX, y + height);
  }

  _zigzag(startY, count, width, gapHeight, direction = 1) {
    const cx = 400;
    const rampWidth = width * 0.8;
    let y = startY;
    for (let i = 0; i < count; i++) {
      const dir = direction * (i % 2 === 0 ? 1 : -1);
      const x1 = cx + dir * rampWidth / 2;
      const x2 = cx - dir * rampWidth / 2;
      this._ramp(x1, y, x2, y + gapHeight);
      // Side walls
      this.physics.addWall(cx - width / 2 - this.wallThickness / 2, y + gapHeight / 2, this.wallThickness, gapHeight + 20);
      this.physics.addWall(cx + width / 2 + this.wallThickness / 2, y + gapHeight / 2, this.wallThickness, gapHeight + 20);
      y += gapHeight;
    }
    return y;
  }

  // ── Classic Race ──
  _classic(marbleCount) {
    const cx = 400;
    const w = this.trackWidth;
    let y = 50;

    // Start funnel
    this._funnel(cx, y, w + 100, w * 0.6, 120);
    y += 140;

    // Zigzag ramps
    y = this._zigzag(y, 6, w, 100);

    // Midpoint funnel
    this._funnel(cx, y, w, w * 0.4, 80);
    y += 100;

    // More zigzags
    y = this._zigzag(y, 4, w, 100, -1);

    // Scatter obstacles
    for (let i = 0; i < 8; i++) {
      const ox = cx + (this.rng() - 0.5) * w * 0.6;
      const oy = y - 300 + this.rng() * 200;
      this.physics.addCircleObstacle(ox, oy, 10 + this.rng() * 15);
    }

    // Final drop
    this.physics.addWall(cx - w * 0.3 - 6, y + 50, this.wallThickness, 120);
    this.physics.addWall(cx + w * 0.3 + 6, y + 50, this.wallThickness, 120);
    y += 120;

    // Finish
    this.physics.addFinishSensor(cx, y + 20, w, 10);
    return { startY: 30, finishY: y + 20, cx, width: w };
  }

  // ── Spiral Tower ──
  _spiral(marbleCount) {
    const cx = 400;
    const w = 500;
    let y = 50;

    // Starting platform
    this._funnel(cx, y, w, w * 0.5, 100);
    y += 120;

    // Spiral ramps (alternating left/right with decreasing width)
    for (let i = 0; i < 10; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const rw = w * (0.9 - i * 0.03);
      const x1 = cx + dir * rw / 2;
      const x2 = cx - dir * rw / 2;
      this._ramp(x1, y, x2, y + 70);

      // Bumpers on curves
      if (this.rng() > 0.5) {
        this.physics.addCircleObstacle(cx + dir * rw * 0.3, y + 35, 12);
      }

      this.physics.addWall(cx - rw / 2 - 6, y + 35, this.wallThickness, 90);
      this.physics.addWall(cx + rw / 2 + 6, y + 35, this.wallThickness, 90);
      y += 70;
    }

    // Center funnel
    this._funnel(cx, y, w * 0.7, 80, 100);
    y += 120;

    // Spinner
    this.physics.addSpinner(cx, y + 30, 200, 10, 0.02);
    y += 80;

    // Final section
    this.physics.addWall(cx - 60, y + 50, this.wallThickness, 120);
    this.physics.addWall(cx + 60, y + 50, this.wallThickness, 120);
    y += 120;

    this.physics.addFinishSensor(cx, y + 20, w, 10);
    return { startY: 30, finishY: y + 20, cx, width: w };
  }

  // ── Obstacle Madness ──
  _obstacle(marbleCount) {
    const cx = 400;
    const w = this.trackWidth;
    let y = 50;

    this._funnel(cx, y, w + 50, w * 0.5, 100);
    y += 120;

    // Dense obstacle fields with ramps
    for (let section = 0; section < 4; section++) {
      // Ramp
      const dir = section % 2 === 0 ? 1 : -1;
      this._ramp(cx + dir * w * 0.35, y, cx - dir * w * 0.35, y + 80);
      this.physics.addWall(cx - w / 2 - 6, y + 40, this.wallThickness, 100);
      this.physics.addWall(cx + w / 2 + 6, y + 40, this.wallThickness, 100);
      y += 80;

      // Obstacle field
      const obsCount = 8 + Math.floor(this.rng() * 6);
      for (let i = 0; i < obsCount; i++) {
        const ox = cx + (this.rng() - 0.5) * w * 0.7;
        const oy = y + this.rng() * 80;
        this.physics.addCircleObstacle(ox, oy, 8 + this.rng() * 14, {
          restitution: 0.5 + this.rng() * 0.5,
        });
      }
      y += 100;

      // Spinner gate
      if (section % 2 === 0) {
        this.physics.addSpinner(cx, y, 160, 10, 0.015 + this.rng() * 0.02);
        y += 50;
      }
    }

    // Final funnel
    this._funnel(cx, y, w * 0.8, 100, 80);
    y += 100;

    this.physics.addFinishSensor(cx, y + 20, w, 10);
    return { startY: 30, finishY: y + 20, cx, width: w };
  }

  // ── Extreme Drop ──
  _extreme(marbleCount) {
    const cx = 400;
    const w = this.trackWidth;
    let y = 50;

    // Narrow funnel start
    this._funnel(cx, y, w, 120, 80);
    y += 100;

    // Long drop with scatter pegs
    const dropHeight = 500;
    this.physics.addWall(cx - 80, y + dropHeight / 2, this.wallThickness, dropHeight);
    this.physics.addWall(cx + 80, y + dropHeight / 2, this.wallThickness, dropHeight);
    for (let row = 0; row < 10; row++) {
      const cols = row % 2 === 0 ? 3 : 2;
      for (let c = 0; c < cols; c++) {
        const ox = cx - 50 + (cols === 3 ? c * 50 : c * 50 + 25);
        const oy = y + 30 + row * 45;
        this.physics.addCircleObstacle(ox, oy, 8);
      }
    }
    y += dropHeight;

    // Wide platform catch
    this._ramp(cx - 200, y, cx + 200, y + 30);
    y += 50;

    // Another drop section
    this._funnel(cx, y, 300, 80, 60);
    y += 80;

    this.physics.addWall(cx - 60, y + 100, this.wallThickness, 220);
    this.physics.addWall(cx + 60, y + 100, this.wallThickness, 220);

    // Spinners in the tube
    this.physics.addSpinner(cx, y + 60, 100, 8, 0.03);
    this.physics.addSpinner(cx, y + 150, 100, 8, -0.025);
    y += 220;

    this.physics.addFinishSensor(cx, y + 20, w, 10);
    return { startY: 30, finishY: y + 20, cx, width: w };
  }

  // ── Labyrinth ──
  _labyrinth(marbleCount) {
    const cx = 400;
    const w = this.trackWidth;
    let y = 50;

    this._funnel(cx, y, w, w * 0.6, 100);
    y += 120;

    // Labyrinth: alternating partial walls create a maze
    for (let i = 0; i < 12; i++) {
      const gapSide = i % 2 === 0 ? 1 : -1;
      const gapWidth = 60 + this.rng() * 40;
      const wallLen = w * 0.8;

      if (gapSide === 1) {
        this.physics.addWall(cx - wallLen / 2 + (wallLen - gapWidth) / 2, y, wallLen - gapWidth, this.wallThickness);
      } else {
        const halfWall = (wallLen - gapWidth) / 2;
        this.physics.addWall(cx - wallLen / 2 + halfWall / 2, y, halfWall, this.wallThickness);
        this.physics.addWall(cx + wallLen / 2 - halfWall / 2, y, halfWall, this.wallThickness);
      }

      // Side walls
      this.physics.addWall(cx - w / 2 - 6, y + 25, this.wallThickness, 60);
      this.physics.addWall(cx + w / 2 + 6, y + 25, this.wallThickness, 60);

      // Random bumpers
      if (this.rng() > 0.6) {
        this.physics.addCircleObstacle(
          cx + (this.rng() - 0.5) * w * 0.5,
          y + 25,
          10 + this.rng() * 10
        );
      }
      y += 60;
    }

    // Final funnel
    this._funnel(cx, y, w * 0.6, 80, 80);
    y += 100;

    this.physics.addFinishSensor(cx, y + 20, w, 10);
    return { startY: 30, finishY: y + 20, cx, width: w };
  }

  // ── Random (mixes elements from all themes) ──
  _random(marbleCount) {
    const themes = ['classic', 'spiral', 'obstacle', 'extreme', 'labyrinth'];
    const theme = themes[Math.floor(this.rng() * themes.length)];
    return this.generate(theme, marbleCount);
  }
}
