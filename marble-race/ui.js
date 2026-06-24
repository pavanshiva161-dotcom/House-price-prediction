// ─── UI Manager ───
// Handles screen transitions, HUD updates, rendering, and user interactions.

class UIManager {
  constructor() {
    this.screens = {};
    document.querySelectorAll('.screen').forEach(el => {
      this.screens[el.id] = el;
    });
    this.currentScreen = 'main-menu';
    this.particles = [];
    this.confettiPieces = [];
  }

  showScreen(id) {
    Object.values(this.screens).forEach(s => s.classList.remove('active'));
    this.screens[id].classList.add('active');
    this.currentScreen = id;
  }

  // ── Leaderboard rendering ──
  updateLeaderboard(active, finished) {
    const list = document.getElementById('leaderboard-list');
    const count = document.getElementById('remaining-count');
    count.textContent = `(${active.length} racing)`;

    let html = '';
    const top = active.slice(0, 15);
    top.forEach((m, i) => {
      html += `<div class="lb-entry">
        <span class="lb-rank">${i + 1}</span>
        <span class="lb-dot" style="background:${m.color}"></span>
        <span>${m.label}</span>
      </div>`;
    });
    list.innerHTML = html;
  }

  updateFinishOrder(finished) {
    const list = document.getElementById('finish-list');
    let html = '';
    finished.forEach((m, i) => {
      html += `<div class="finish-entry">
        <span class="finish-rank">#${i + 1}</span>
        <span class="finish-dot" style="background:${m.color}"></span>
        <span>${m.label}</span>
      </div>`;
    });
    list.innerHTML = html;
  }

  updateTimer(ms) {
    const mins = Math.floor(ms / 60000);
    const secs = Math.floor((ms % 60000) / 1000);
    const tenths = Math.floor((ms % 1000) / 100);
    document.getElementById('race-timer').textContent =
      `${mins}:${secs.toString().padStart(2, '0')}.${tenths}`;
  }

  setStatus(text) {
    document.getElementById('race-status').textContent = text;
  }

  // ── Particle System ──
  addParticles(x, y, color, count = 5) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 4,
        vy: -Math.random() * 3 - 1,
        life: 1,
        decay: 0.02 + Math.random() * 0.03,
        size: 2 + Math.random() * 3,
        color,
      });
    }
  }

  updateParticles() {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.1;
      p.life -= p.decay;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  renderParticles(ctx, camera) {
    for (const p of this.particles) {
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(
        (p.x - camera.x) * camera.zoom + camera.screenW / 2,
        (p.y - camera.y) * camera.zoom + camera.screenH / 2,
        p.size * camera.zoom, 0, Math.PI * 2
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ── Confetti ──
  startConfetti() {
    const canvas = document.getElementById('confetti-canvas');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    this.confettiPieces = [];
    const colors = ['#ff6b35', '#ffd166', '#06d6a0', '#118ab2', '#ef476f', '#ffffff'];
    for (let i = 0; i < 200; i++) {
      this.confettiPieces.push({
        x: Math.random() * canvas.width,
        y: -Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 6,
        vy: Math.random() * 4 + 2,
        w: 6 + Math.random() * 8,
        h: 4 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.2,
      });
    }
    this._confettiAnim = true;
    this._animateConfetti(canvas);
  }

  _animateConfetti(canvas) {
    if (!this._confettiAnim) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const c of this.confettiPieces) {
      c.x += c.vx;
      c.y += c.vy;
      c.rot += c.rotSpeed;
      c.vy += 0.05;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }
    requestAnimationFrame(() => this._animateConfetti(canvas));
  }

  stopConfetti() {
    this._confettiAnim = false;
  }

  // ── Winner Display ──
  showWinner(marble, finishOrder, betMarble) {
    const display = document.getElementById('winner-display');
    display.innerHTML = `
      <div class="winner-marble-circle" style="background:${marble.color}"></div>
      <div class="winner-marble-name" style="color:${marble.color}">${marble.label}</div>
      <div class="winner-time">Time: ${this.formatTime(marble.finishTime)}</div>
    `;

    const betResult = document.getElementById('bet-result');
    if (betMarble !== null) {
      const won = betMarble === marble.id;
      betResult.className = `bet-result ${won ? 'win' : 'lose'}`;
      betResult.textContent = won ? 'YOU WON THE BET!' : `You bet on ${finishOrder.find(m => m.id === betMarble)?.label || '?'} — Better luck next time!`;
    } else {
      betResult.className = 'bet-result hidden';
    }

    const standings = document.getElementById('final-standings');
    let html = '';
    finishOrder.slice(0, 10).forEach((m, i) => {
      html += `<div class="final-entry">
        <span class="final-rank">#${i + 1}</span>
        <span class="final-dot" style="background:${m.color}"></span>
        <span>${m.label}</span>
      </div>`;
    });
    standings.innerHTML = html;
  }

  formatTime(ms) {
    const mins = Math.floor(ms / 60000);
    const secs = Math.floor((ms % 60000) / 1000);
    const hundreds = Math.floor((ms % 1000) / 10);
    return `${mins}:${secs.toString().padStart(2, '0')}.${hundreds.toString().padStart(2, '0')}`;
  }

  // ── Betting Grid ──
  buildBettingGrid(marbles) {
    const grid = document.getElementById('betting-grid');
    let html = '';
    marbles.forEach(m => {
      const odds = (1 + Math.random() * 9).toFixed(1);
      html += `<div class="bet-marble" data-id="${m.id}">
        <div class="bet-marble-circle" style="background:${m.color}"></div>
        <div class="bet-marble-name">${m.label}</div>
        <div class="bet-marble-odds">${odds}:1</div>
      </div>`;
    });
    grid.innerHTML = html;
  }

  // ── Stats Page ──
  renderStats(stats) {
    const content = document.getElementById('stats-content');
    if (!stats || Object.keys(stats).length === 0) {
      content.innerHTML = '<p style="text-align:center;color:var(--text-dim)">No race data yet.</p>';
      return;
    }
    const entries = Object.values(stats).sort((a, b) => b.wins - a.wins);
    let html = `<table class="stats-table"><thead><tr>
      <th>Marble</th><th>Wins</th><th>Win%</th><th>Avg Pos</th><th>Best Time</th>
    </tr></thead><tbody>`;
    for (const s of entries) {
      const pct = s.races > 0 ? ((s.wins / s.races) * 100).toFixed(1) : '0.0';
      const avg = s.races > 0 ? (s.totalPosition / s.races).toFixed(1) : '-';
      const best = s.bestTime < Infinity ? this.formatTime(s.bestTime) : '-';
      html += `<tr>
        <td><span class="stat-dot" style="background:${s.color}"></span>${s.name}</td>
        <td>${s.wins}</td><td>${pct}%</td><td>${avg}</td><td>${best}</td>
      </tr>`;
    }
    html += '</tbody></table>';
    content.innerHTML = html;
  }

  // ── Tournament Bracket ──
  renderTournament(rounds, standings) {
    const bracket = document.getElementById('tournament-bracket');
    let html = '';
    rounds.forEach((round, ri) => {
      html += `<div class="round-header">Round ${ri + 1}</div>`;
      if (round.winner) {
        html += `<div class="round-race">Winner: <span class="winner-tag">${round.winner}</span> — Track: ${round.track}</div>`;
      } else {
        html += `<div class="round-race">Upcoming — Track: ${round.track}</div>`;
      }
    });
    bracket.innerHTML = html;

    const standingsEl = document.getElementById('tournament-standings');
    if (standings.length > 0) {
      let shtml = '<h3 style="margin-bottom:8px">Standings</h3>';
      standings.sort((a, b) => b.points - a.points);
      standings.forEach(s => {
        shtml += `<div class="ts-entry">
          <span class="ts-dot" style="background:${s.color}"></span>
          <span>${s.name}</span>
          <span class="ts-points">${s.points} pts</span>
        </div>`;
      });
      standingsEl.innerHTML = shtml;
    }
  }
}
