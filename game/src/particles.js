// particles.js — water droplets, soil puffs, harvest sparkles, falling
// rain and snow, drifting butterflies, and floating "+12 🪙" notes.

export class Particles {
  constructor() {
    this.bits = [];
    this.notes = [];
    this.ambient = [];
    for (let i = 0; i < 3; i++) {
      this.ambient.push({ kind: "butterfly", x: 150 + i * 260, y: 150 + i * 60, t: i * 2.1, hue: ["#f2a65a", "#e87ea1", "#8ecae6"][i] });
    }
  }

  burst(x, y, kind, n = 14) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 30 + Math.random() * 90;
      this.bits.push({
        kind, x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        life: 0, ttl: 0.5 + Math.random() * 0.5,
        size: 2 + Math.random() * 3.5, rot: Math.random() * 6.28,
      });
    }
  }

  water(x, y, w = 60) {
    for (let i = 0; i < 13; i++) {
      this.bits.push({
        kind: "drop",
        x: x + (Math.random() - 0.5) * w, y: y - 46 - Math.random() * 10,
        vx: (Math.random() - 0.5) * 20, vy: 150 + Math.random() * 80,
        life: 0, ttl: 0.5, size: 1.5 + Math.random() * 1.6, rot: 0,
      });
    }
  }

  note(x, y, text, color = "#3f7d31") {
    this.notes.push({ x, y, text, color, life: 0, ttl: 1.5 });
  }

  update(dt, weather, area) {
    for (const b of this.bits) {
      b.life += dt;
      if (b.kind === "drop") { b.vy += 260 * dt; }
      else if (b.kind === "leaf") { b.vy += 60 * dt; b.vx += Math.sin(b.life * 6 + b.rot) * 30 * dt; b.rot += dt * 3; }
      else { b.vy += 190 * dt; }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    this.bits = this.bits.filter((b) => b.life < b.ttl);
    for (const n of this.notes) { n.life += dt; n.y -= 26 * dt; }
    this.notes = this.notes.filter((n) => n.life < n.ttl);

    // Weather ambience: rain streaks or snowflakes drifting over the beds.
    if (weather && (weather.id === "rain" || weather.id === "storm" || weather.id === "snow")) {
      const rate = weather.id === "storm" ? 90 : weather.id === "snow" ? 85 : 55;
      if (Math.random() < rate * dt) {
        this.bits.push({
          kind: weather.id === "snow" ? "flake" : "rain",
          x: area.x + Math.random() * area.w, y: area.y - 10,
          vx: weather.id === "snow" ? -12 : -40, vy: weather.id === "snow" ? 42 : 420,
          life: 0, ttl: 2.2, size: weather.id === "snow" ? 2.6 + Math.random() * 1.4 : 1.4, rot: 0,
        });
      }
    }
    for (const a of this.ambient) {
      a.t += dt;
      a.x += Math.sin(a.t * 0.7) * 26 * dt + 8 * dt;
      a.y += Math.cos(a.t * 1.3) * 16 * dt;
      if (a.x > area.x + area.w + 30) a.x = area.x - 30;
    }
  }

  draw(ctx) {
    for (const b of this.bits) {
      const fade = 1 - b.life / b.ttl;
      if (b.kind === "drop" || b.kind === "rain") {
        ctx.strokeStyle = `rgba(90,160,230,${0.75 * fade})`;
        ctx.lineWidth = b.size;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03);
        ctx.stroke();
      } else if (b.kind === "flake") {
        ctx.fillStyle = `rgba(255,255,255,${0.9 * fade})`;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.size, 0, 6.29); ctx.fill();
      } else if (b.kind === "leaf") {
        ctx.save();
        ctx.translate(b.x, b.y); ctx.rotate(b.rot);
        ctx.fillStyle = `rgba(93,162,74,${fade})`;
        ctx.beginPath(); ctx.ellipse(0, 0, b.size * 1.6, b.size, 0, 0, 6.29); ctx.fill();
        ctx.restore();
      } else if (b.kind === "spark") {
        ctx.fillStyle = `rgba(242,181,68,${fade})`;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.size, 0, 6.29); ctx.fill();
      } else { // soil puff
        ctx.fillStyle = `rgba(138,90,51,${0.55 * fade})`;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.size * 1.4, 0, 6.29); ctx.fill();
      }
    }
    // Butterflies.
    for (const a of this.ambient) {
      const flap = Math.sin(a.t * 14) * 0.7;
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.fillStyle = a.hue;
      ctx.beginPath(); ctx.ellipse(-4, 0, 5, 3.4 - Math.abs(flap) * 1.6, -0.5, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.ellipse(4, 0, 5, 3.4 - Math.abs(flap) * 1.6, 0.5, 0, 6.29); ctx.fill();
      ctx.fillStyle = "#3d2c1e";
      ctx.fillRect(-1, -3, 2, 6);
      ctx.restore();
    }
    ctx.font = "bold 15px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    for (const n of this.notes) {
      const fade = 1 - n.life / n.ttl;
      ctx.globalAlpha = fade;
      ctx.fillStyle = "#fff7e8";
      ctx.fillText(n.text, n.x + 1, n.y + 1);
      ctx.fillStyle = n.color;
      ctx.fillText(n.text, n.x, n.y);
      ctx.globalAlpha = 1;
    }
  }
}
