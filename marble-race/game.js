// ─── Game Controller ───
// Main game loop, state management, rendering, replays, tournaments, and stats.

const MARBLE_NAMES = [
  'Blaze','Comet','Rocket','Thunder','Storm','Shadow','Bolt','Flash','Fury','Viper',
  'Nitro','Ghost','Phoenix','Titan','Spark','Nova','Dash','Drift','Turbo','Cyclone',
  'Inferno','Frost','Eclipse','Zenith','Quake','Havoc','Blitz','Surge','Ace','Jet',
  'Riptide','Flare','Onyx','Crimson','Cobalt','Jade','Amber','Ivory','Slate','Coral',
  'Raven','Wolf','Hawk','Eagle','Lion','Tiger','Bear','Shark','Lynx','Falcon',
];

const MARBLE_COLORS = [
  '#ff6b35','#ffd166','#06d6a0','#118ab2','#ef476f','#8338ec','#ff006e','#3a86ff',
  '#fb5607','#ffbe0b','#80ed99','#57cc99','#c77dff','#e63946','#2ec4b6','#e9c46a',
  '#f4a261','#264653','#2a9d8f','#e76f51','#d62828','#023e8a','#0077b6','#00b4d8',
  '#90e0ef','#caf0f8','#bc6c25','#dda15e','#606c38','#283618','#6a040f','#9d0208',
  '#dc2f02','#e85d04','#f48c06','#faa307','#370617','#03071e','#780000','#660708',
  '#7209b7','#560bad','#480ca8','#3a0ca3','#3f37c9','#4361ee','#4895ef','#4cc9f0',
  '#b5179e','#f72585',
];

class Game {
  constructor() {
    this.ui = new UIManager();
    this.physics = null;
    this.canvas = document.getElementById('race-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.state = 'menu';
    this.raceTime = 0;
    this.speed = 1;
    this.paused = false;
    this.finishOrder = [];
    this.trackInfo = null;
    this.betMarble = null;
    this.bettingEnabled = false;
    this.seed = '';
    this.rng = Math.random;
    this.settings = {
      particles: true,
      motionBlur: false,
      cameraTrack: true,
      shadows: true,
    };
    this.camera = { x: 400, y: 300, zoom: 1, targetX: 400, targetY: 300, targetZoom: 1, screenW: 0, screenH: 0 };
    this.marbleData = [];
    this.replayFrames = [];
    this.tournament = null;
    this.stats = this._loadStats();

    this._resizeCanvas();
    window.addEventListener('resize', () => this._resizeCanvas());
    this._bindEvents();
    this._loop();
  }

  _resizeCanvas() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
    this.camera.screenW = this.canvas.width;
    this.camera.screenH = this.canvas.height;
  }

  // ── Event Bindings ──
  _bindEvents() {
    const $ = id => document.getElementById(id);

    // Main menu
    $('btn-quick-race').onclick = () => this.ui.showScreen('race-setup');
    $('btn-tournament').onclick = () => this._startTournament();
    $('btn-stats').onclick = () => { this.ui.renderStats(this.stats); this.ui.showScreen('stats-screen'); };
    $('btn-settings').onclick = () => this.ui.showScreen('settings-screen');

    // Setup
    $('marble-count').oninput = e => $('marble-count-label').textContent = e.target.value;
    $('btn-back-menu').onclick = () => this.ui.showScreen('main-menu');
    $('btn-preview').onclick = () => this._previewTrack();
    $('btn-start-race').onclick = () => this._initRace();

    // Betting
    $('betting-grid').onclick = e => {
      const card = e.target.closest('.bet-marble');
      if (!card) return;
      document.querySelectorAll('.bet-marble').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      this.betMarble = parseInt(card.dataset.id);
      $('betting-info').textContent = `Betting on: ${this.marbleData[this.betMarble]?.label}`;
      $('btn-confirm-bet').disabled = false;
    };
    $('btn-cancel-bet').onclick = () => { this.betMarble = null; this.ui.showScreen('race-setup'); };
    $('btn-confirm-bet').onclick = () => this._startRace();

    // Race HUD
    $('btn-pause').onclick = () => this._togglePause();
    $('btn-resume').onclick = () => this._togglePause();
    $('btn-restart').onclick = () => this._initRace();
    $('btn-exit-race').onclick = () => { this.state = 'menu'; this.ui.showScreen('main-menu'); };

    document.querySelectorAll('.btn-speed').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('.btn-speed').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.speed = parseInt(btn.dataset.speed);
      };
    });

    $('btn-zoom-in').onclick = () => { this.camera.targetZoom = Math.min(3, this.camera.targetZoom * 1.3); };
    $('btn-zoom-out').onclick = () => { this.camera.targetZoom = Math.max(0.2, this.camera.targetZoom / 1.3); };
    $('btn-zoom-fit').onclick = () => this._fitCamera();

    // Winner
    $('btn-save-replay').onclick = () => this._saveReplay();
    $('btn-race-again').onclick = () => this._initRace();
    $('btn-winner-menu').onclick = () => { this.ui.stopConfetti(); this.ui.showScreen('main-menu'); };

    // Tournament
    $('btn-next-round').onclick = () => this._nextTournamentRound();
    $('btn-tournament-back').onclick = () => { this.tournament = null; this.ui.showScreen('main-menu'); };

    // Stats
    $('btn-stats-back').onclick = () => this.ui.showScreen('main-menu');
    $('btn-stats-clear').onclick = () => { this.stats = {}; this._saveStats(); this.ui.renderStats(this.stats); };

    // Settings
    $('btn-settings-back').onclick = () => this.ui.showScreen('main-menu');
    $('setting-particles').onchange = e => this.settings.particles = e.target.checked;
    $('setting-motion-blur').onchange = e => this.settings.motionBlur = e.target.checked;
    $('setting-camera-track').onchange = e => this.settings.cameraTrack = e.target.checked;
    $('setting-shadows').onchange = e => this.settings.shadows = e.target.checked;
  }

  // ── Race Initialization ──
  _initRace() {
    this.ui.stopConfetti();
    const count = parseInt(document.getElementById('marble-count').value);
    const theme = document.getElementById('track-select').value;
    this.bettingEnabled = document.getElementById('betting-mode').checked;
    this.seed = document.getElementById('race-seed').value || String(Date.now());
    this.rng = PhysicsEngine.createRNG(PhysicsEngine.hashSeed(this.seed));

    this.physics = new PhysicsEngine();
    const gen = new TrackGenerator(this.physics, this.rng);
    this.trackInfo = gen.generate(theme, count);

    // Create marbles
    this.marbleData = [];
    this.finishOrder = [];
    this.replayFrames = [];
    this.raceTime = 0;
    this.paused = false;
    this.betMarble = null;

    const names = [...MARBLE_NAMES].sort(() => this.rng() - 0.5).slice(0, count);
    const colors = [...MARBLE_COLORS].sort(() => this.rng() - 0.5).slice(0, count);

    const startSpread = Math.min(this.trackInfo.width * 0.5, count * 16);
    for (let i = 0; i < count; i++) {
      const col = i % 10;
      const row = Math.floor(i / 10);
      const x = this.trackInfo.cx - startSpread / 2 + col * (startSpread / Math.min(count, 10));
      const y = this.trackInfo.startY - 20 - row * 20;
      const marble = this.physics.createMarble(x, y, 8, i, colors[i], names[i]);
      this.marbleData.push({ id: i, color: colors[i], label: names[i] });
    }

    if (this.bettingEnabled) {
      this.ui.buildBettingGrid(this.marbleData);
      document.getElementById('btn-confirm-bet').disabled = true;
      document.getElementById('betting-info').textContent = '';
      this.ui.showScreen('betting-screen');
    } else {
      this._startRace();
    }
  }

  _previewTrack() {
    this._initRace();
    // After init, just show the track without starting
    this.state = 'preview';
    this.paused = true;
    this.ui.showScreen('race-screen');
    this.ui.setStatus('Track Preview — Press Start');
    document.getElementById('pause-overlay').classList.remove('hidden');
    document.getElementById('btn-resume').textContent = 'Start Race';
    document.getElementById('btn-resume').onclick = () => {
      document.getElementById('pause-overlay').classList.add('hidden');
      this.paused = false;
      this.state = 'racing';
      this.ui.setStatus('Racing!');
      document.getElementById('btn-resume').textContent = 'Resume';
      document.getElementById('btn-resume').onclick = () => this._togglePause();
    };
    this._fitCamera();
  }

  _startRace() {
    this.state = 'racing';
    this.ui.showScreen('race-screen');
    this.ui.setStatus('Racing!');
    this._fitCamera();
  }

  _fitCamera() {
    if (!this.trackInfo) return;
    const bounds = this.physics.getBounds();
    const padX = 100, padY = 100;
    const w = (bounds.maxX - bounds.minX) + padX * 2;
    const h = (bounds.maxY - bounds.minY) + padY * 2;
    const zx = this.camera.screenW / w;
    const zy = this.camera.screenH / h;
    this.camera.targetZoom = Math.min(zx, zy, 1.5);
    this.camera.targetX = (bounds.minX + bounds.maxX) / 2;
    this.camera.targetY = (bounds.minY + bounds.maxY) / 2;
  }

  _togglePause() {
    this.paused = !this.paused;
    document.getElementById('pause-overlay').classList.toggle('hidden', !this.paused);
    this.ui.setStatus(this.paused ? 'Paused' : 'Racing!');
  }

  // ── Main Game Loop ──
  _loop() {
    const dt = 16.67;
    const step = () => {
      if (this.state === 'racing' && !this.paused) {
        this.raceTime += dt * this.speed;
        this.physics.step(dt, this.speed);
        this.physics.applyRandomForces(this.rng);

        // Check finish
        const justFinished = this.physics.checkFinish(this.raceTime);
        for (const m of justFinished) {
          this.finishOrder.push(m);
          if (this.settings.particles) {
            this.ui.addParticles(m.body.position.x, m.body.position.y, m.color, 15);
          }
        }

        // Record replay frame (every 3 frames to save memory)
        if (this.replayFrames.length % 3 === 0) {
          this.replayFrames.push(
            this.physics.marbles.map(m => ({
              id: m.id, x: m.body.position.x, y: m.body.position.y
            }))
          );
        }

        // Camera tracking: follow the leader
        if (this.settings.cameraTrack) {
          const leader = this.physics.getLeaderboard()[0];
          if (leader) {
            this.camera.targetX = leader.body.position.x;
            this.camera.targetY = leader.body.position.y;
          }
        }

        // Update HUD
        const active = this.physics.getLeaderboard();
        this.ui.updateLeaderboard(active, this.finishOrder);
        this.ui.updateFinishOrder(this.finishOrder);
        this.ui.updateTimer(this.raceTime);

        // All finished?
        if (this.finishOrder.length >= this.physics.marbles.length) {
          this._onRaceEnd();
        }
      }

      // Smooth camera
      this.camera.x += (this.camera.targetX - this.camera.x) * 0.08;
      this.camera.y += (this.camera.targetY - this.camera.y) * 0.08;
      this.camera.zoom += (this.camera.targetZoom - this.camera.zoom) * 0.08;

      if (this.settings.particles) this.ui.updateParticles();
      this._render();

      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // ── Rendering ──
  _render() {
    const ctx = this.ctx;
    const cam = this.camera;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Motion blur effect
    if (this.settings.motionBlur && this.state === 'racing' && !this.paused) {
      ctx.fillStyle = 'rgba(10,10,26,0.3)';
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.fillStyle = '#0a0a1a';
      ctx.fillRect(0, 0, w, h);
    }

    if (!this.physics) return;

    // World-to-screen transform
    const toScreen = (wx, wy) => ({
      x: (wx - cam.x) * cam.zoom + w / 2,
      y: (wy - cam.y) * cam.zoom + h / 2,
    });

    // Draw track walls
    ctx.strokeStyle = '#3a3a6a';
    ctx.lineWidth = 2;
    for (const wall of this.physics.walls) {
      this._drawBody(ctx, wall, cam, '#1e1e3f', '#3a3a6a');
    }

    // Draw obstacles
    for (const obs of this.physics.obstacles) {
      const pos = toScreen(obs.position.x, obs.position.y);
      const r = obs.circleRadius * cam.zoom;
      ctx.fillStyle = '#4a4a7a';
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6a6aaa';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Draw spinners
    for (const s of this.physics.spinners) {
      this._drawBody(ctx, s.body, cam, '#6a3a8a', '#8a5aaa');
    }

    // Draw finish line
    if (this.physics.finishSensor) {
      const fl = this.physics.finishSensor;
      const pos = toScreen(fl.position.x, fl.position.y);
      const fw = (fl.bounds.max.x - fl.bounds.min.x) * cam.zoom;
      ctx.fillStyle = 'rgba(6,214,160,0.3)';
      ctx.fillRect(pos.x - fw / 2, pos.y - 5 * cam.zoom, fw, 10 * cam.zoom);
      ctx.strokeStyle = '#06d6a0';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 4]);
      ctx.strokeRect(pos.x - fw / 2, pos.y - 5 * cam.zoom, fw, 10 * cam.zoom);
      ctx.setLineDash([]);
    }

    // Draw marbles
    for (const marble of this.physics.marbles) {
      if (marble.finished) continue;
      const pos = toScreen(marble.body.position.x, marble.body.position.y);
      const r = marble.radius * cam.zoom;

      // Shadow
      if (this.settings.shadows) {
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(pos.x + 2, pos.y + 3, r, r * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Marble body with gradient for 3D look
      const grad = ctx.createRadialGradient(pos.x - r * 0.3, pos.y - r * 0.3, r * 0.1, pos.x, pos.y, r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.3, marble.color);
      grad.addColorStop(1, this._darken(marble.color, 0.4));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
      ctx.fill();

      // Highlight
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath();
      ctx.arc(pos.x - r * 0.25, pos.y - r * 0.25, r * 0.3, 0, Math.PI * 2);
      ctx.fill();

      // Label (only when zoomed in enough)
      if (cam.zoom > 0.5) {
        ctx.fillStyle = '#fff';
        ctx.font = `${Math.max(8, 10 * cam.zoom)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(marble.label, pos.x, pos.y - r - 4);
      }
    }

    // Particles
    if (this.settings.particles) {
      this.ui.renderParticles(ctx, cam);
    }
  }

  _drawBody(ctx, body, cam, fill, stroke) {
    const verts = body.vertices;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.beginPath();
    const first = {
      x: (verts[0].x - cam.x) * cam.zoom + w / 2,
      y: (verts[0].y - cam.y) * cam.zoom + h / 2,
    };
    ctx.moveTo(first.x, first.y);
    for (let i = 1; i < verts.length; i++) {
      const v = {
        x: (verts[i].x - cam.x) * cam.zoom + w / 2,
        y: (verts[i].y - cam.y) * cam.zoom + h / 2,
      };
      ctx.lineTo(v.x, v.y);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  _darken(hex, amount) {
    const num = parseInt(hex.slice(1), 16);
    const r = Math.max(0, ((num >> 16) & 255) * (1 - amount)) | 0;
    const g = Math.max(0, ((num >> 8) & 255) * (1 - amount)) | 0;
    const b = Math.max(0, (num & 255) * (1 - amount)) | 0;
    return `rgb(${r},${g},${b})`;
  }

  // ── Race End ──
  _onRaceEnd() {
    this.state = 'finished';
    this._updateStats();

    if (this.tournament) {
      this._finishTournamentRound();
      return;
    }

    this.ui.showWinner(this.finishOrder[0], this.finishOrder, this.betMarble);
    this.ui.showScreen('winner-screen');
    this.ui.startConfetti();
  }

  // ── Stats Persistence ──
  _loadStats() {
    try {
      return JSON.parse(localStorage.getItem('marble_stats')) || {};
    } catch { return {}; }
  }

  _saveStats() {
    localStorage.setItem('marble_stats', JSON.stringify(this.stats));
  }

  _updateStats() {
    this.finishOrder.forEach((m, i) => {
      if (!this.stats[m.label]) {
        this.stats[m.label] = {
          name: m.label, color: m.color, wins: 0, races: 0,
          totalPosition: 0, bestTime: Infinity,
        };
      }
      const s = this.stats[m.label];
      s.races++;
      s.totalPosition += i + 1;
      if (i === 0) s.wins++;
      if (m.finishTime < s.bestTime) s.bestTime = m.finishTime;
    });
    this._saveStats();
  }

  // ── Replay ──
  _saveReplay() {
    const replay = {
      seed: this.seed,
      track: document.getElementById('track-select').value,
      marbleCount: this.marbleData.length,
      marbles: this.marbleData,
      finishOrder: this.finishOrder.map(m => ({ id: m.id, label: m.label, time: m.finishTime })),
      frames: this.replayFrames,
      date: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(replay)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `marble-race-${this.seed}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ── Tournament Mode ──
  _startTournament() {
    const themes = ['classic', 'spiral', 'obstacle', 'extreme', 'labyrinth'];
    this.tournament = {
      rounds: themes.map(t => ({ track: t, winner: null })),
      currentRound: 0,
      standings: [],
    };
    this.ui.renderTournament(this.tournament.rounds, this.tournament.standings);
    document.getElementById('btn-next-round').classList.remove('hidden');
    this.ui.showScreen('tournament-screen');
  }

  _nextTournamentRound() {
    if (!this.tournament) return;
    const round = this.tournament.rounds[this.tournament.currentRound];
    if (!round) return;

    document.getElementById('track-select').value = round.track;
    document.getElementById('betting-mode').checked = false;
    this._initRace();
  }

  _finishTournamentRound() {
    const round = this.tournament.rounds[this.tournament.currentRound];
    round.winner = this.finishOrder[0].label;

    // Award points: 1st=10, 2nd=6, 3rd=4, 4th=3, 5th=2, rest=1
    const points = [10, 6, 4, 3, 2];
    this.finishOrder.forEach((m, i) => {
      let entry = this.tournament.standings.find(s => s.name === m.label);
      if (!entry) {
        entry = { name: m.label, color: m.color, points: 0 };
        this.tournament.standings.push(entry);
      }
      entry.points += points[i] || 1;
    });

    this.tournament.currentRound++;
    const done = this.tournament.currentRound >= this.tournament.rounds.length;

    this.ui.renderTournament(this.tournament.rounds, this.tournament.standings);

    if (done) {
      document.getElementById('btn-next-round').classList.add('hidden');
    } else {
      document.getElementById('btn-next-round').classList.remove('hidden');
    }

    this.ui.showScreen('tournament-screen');
  }
}

// ── Boot ──
window.addEventListener('DOMContentLoaded', () => new Game());
