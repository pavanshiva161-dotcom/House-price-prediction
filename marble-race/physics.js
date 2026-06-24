// ─── Physics Engine Wrapper ───
// Encapsulates Matter.js setup, marble creation, and simulation stepping.

class PhysicsEngine {
  constructor() {
    this.engine = Matter.Engine.create({
      gravity: { x: 0, y: 1.2 },
      positionIterations: 8,
      velocityIterations: 6,
    });
    this.world = this.engine.world;
    this.marbles = [];
    this.walls = [];
    this.finishSensor = null;
    this.obstacles = [];
    this.spinners = [];
  }

  // Seeded PRNG (mulberry32)
  static createRNG(seed) {
    let s = seed | 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  static hashSeed(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = ((h << 5) - h + str.charCodeAt(i)) | 0;
    }
    return h;
  }

  createMarble(x, y, radius, id, color, label) {
    const body = Matter.Bodies.circle(x, y, radius, {
      restitution: 0.6,
      friction: 0.05,
      frictionAir: 0.001,
      density: 0.002,
      label: `marble_${id}`,
      collisionFilter: { category: 0x0002, mask: 0x0001 | 0x0002 },
    });
    const marble = { body, id, color, label, radius, finished: false, finishTime: null, position: 0 };
    this.marbles.push(marble);
    Matter.Composite.add(this.world, body);
    return marble;
  }

  addWall(x, y, width, height, angle = 0, options = {}) {
    const wall = Matter.Bodies.rectangle(x, y, width, height, {
      isStatic: true,
      angle,
      friction: options.friction ?? 0.3,
      restitution: options.restitution ?? 0.4,
      collisionFilter: { category: 0x0001, mask: 0x0002 },
      render: { visible: false },
      ...options,
    });
    this.walls.push(wall);
    Matter.Composite.add(this.world, wall);
    return wall;
  }

  addCircleObstacle(x, y, radius, options = {}) {
    const obs = Matter.Bodies.circle(x, y, radius, {
      isStatic: true,
      friction: 0.1,
      restitution: 0.8,
      collisionFilter: { category: 0x0001, mask: 0x0002 },
      ...options,
    });
    this.obstacles.push(obs);
    Matter.Composite.add(this.world, obs);
    return obs;
  }

  addSpinner(x, y, width, height, speed) {
    const spinner = Matter.Bodies.rectangle(x, y, width, height, {
      isStatic: true,
      collisionFilter: { category: 0x0001, mask: 0x0002 },
      friction: 0.2,
    });
    this.spinners.push({ body: spinner, speed });
    Matter.Composite.add(this.world, spinner);
    return spinner;
  }

  addFinishSensor(x, y, width, height) {
    this.finishSensor = Matter.Bodies.rectangle(x, y, width, height, {
      isStatic: true,
      isSensor: true,
      label: 'finish',
      collisionFilter: { category: 0x0004, mask: 0x0002 },
    });
    Matter.Composite.add(this.world, this.finishSensor);
  }

  step(delta, speedMultiplier = 1) {
    // Update spinners
    for (const s of this.spinners) {
      Matter.Body.setAngle(s.body, s.body.angle + s.speed * speedMultiplier * delta / 1000);
    }
    Matter.Engine.update(this.engine, delta * speedMultiplier);
  }

  // Add small random forces for unpredictability
  applyRandomForces(rng, strength = 0.00005) {
    for (const m of this.marbles) {
      if (!m.finished) {
        const fx = (rng() - 0.5) * strength;
        const fy = rng() * strength * 0.5;
        Matter.Body.applyForce(m.body, m.body.position, { x: fx, y: fy });
      }
    }
  }

  checkFinish(raceTime) {
    if (!this.finishSensor) return [];
    const finished = [];
    for (const m of this.marbles) {
      if (m.finished) continue;
      if (m.body.position.y > this.finishSensor.position.y - 20) {
        m.finished = true;
        m.finishTime = raceTime;
        finished.push(m);
      }
    }
    return finished;
  }

  getLeaderboard() {
    const active = this.marbles.filter(m => !m.finished);
    active.sort((a, b) => b.body.position.y - a.body.position.y);
    return active;
  }

  clear() {
    Matter.Composite.clear(this.world);
    Matter.Engine.clear(this.engine);
    this.marbles = [];
    this.walls = [];
    this.obstacles = [];
    this.spinners = [];
    this.finishSensor = null;
  }

  getBounds() {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const allBodies = Matter.Composite.allBodies(this.world);
    for (const b of allBodies) {
      if (b.isSensor) continue;
      const bb = b.bounds;
      if (bb.min.x < minX) minX = bb.min.x;
      if (bb.min.y < minY) minY = bb.min.y;
      if (bb.max.x > maxX) maxX = bb.max.x;
      if (bb.max.y > maxY) maxY = bb.max.y;
    }
    return { minX, minY, maxX, maxY };
  }
}
