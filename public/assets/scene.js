/* Krillion — original low-resolution pixel-ocean scenery.
   Every shape is drawn as square pixels on a tiny canvas and enlarged with
   crisp edges, so cloud, boat, fish and krill all share the same block size. */

const CLOUD_WIDE = [
  "......#####.....",
  "...#########....",
  ".#############..",
  "################",
  "################",
  ".##############.",
  "..++++####+++...",
  "....++++++......",
];

const CLOUD_SMALL = [
  "....####........",
  "..########..##..",
  ".##########.###.",
  "###############.",
  "################",
  ".##############.",
  "...+++++++###...",
];

const PAGES = new Set(["archive", "packs", "stats", "account", "friends", "faq", "privacy", "notfound"]);

function mix(from, to, amount) {
  return [
    Math.round(from[0] + (to[0] - from[0]) * amount),
    Math.round(from[1] + (to[1] - from[1]) * amount),
    Math.round(from[2] + (to[2] - from[2]) * amount),
  ];
}

function rgba(color, alpha = 1) {
  return `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha})`;
}

export class OceanScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.c = canvas.getContext("2d");
    this.t = 0;
    this.depth = this.target = 0;
    this.mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.mq.addEventListener("change", () => this.setReducedMotion(this.manual));
    this.size = () => {
      const scale = Math.max(2, Math.round(window.innerHeight / 285), Math.ceil(window.innerWidth / 640));
      canvas.width = Math.max(96, Math.ceil(window.innerWidth / scale));
      canvas.height = Math.max(96, Math.ceil(window.innerHeight / scale));
      this.draw();
    };
    this.size();
    window.addEventListener("resize", this.size);
    this.setReducedMotion(false);
    let last = 0;
    const frame = (now) => {
      if (!document.hidden && !this.still && now - last >= 45) {
        this.t += Math.min(0.1, (now - last) / 1000);
        this.depth += (this.target - this.depth) * 0.12;
        last = now;
        this.draw();
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  setReducedMotion(flag) {
    this.manual = Boolean(flag);
    this.still = this.manual || this.mq.matches;
    if (this.still) {
      this.depth = this.target;
      this.draw();
    }
  }

  setDepth(d) {
    this.target = Math.max(0, Math.min(1, Number(d) || 0));
    if (this.still) {
      this.depth = this.target;
      this.draw();
    }
  }

  draw() {
    const c = this.c;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const t = this.t;
    const d = this.depth;
    if (!c || !w || !h) return;
    const view = document.body.dataset.view || "home";

    const rect = (x, y, a, b, col) => {
      c.fillStyle = col;
      c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(a)), Math.max(1, Math.round(b)));
    };
    const fill = (start, end, colors) => {
      const grad = c.createLinearGradient(0, start, 0, end);
      colors.forEach((col, i) => grad.addColorStop(colors.length === 1 ? 0 : i / (colors.length - 1), col));
      c.fillStyle = grad;
      c.fillRect(0, Math.round(start), w, Math.round(end - start));
    };
    const dot = (x, y, radius, col) => {
      c.fillStyle = col;
      for (let j = -radius; j <= radius; j += 1) {
        const span = Math.round(Math.sqrt(Math.max(0, radius * radius - j * j)));
        c.fillRect(Math.round(x - span), Math.round(y + j), span * 2 + 1, 1);
      }
    };
    const rand = (i) => ((Math.sin(i * 47.32 + 2.1) * 83472.13) % 1 + 1) % 1;

    /* ------------------------------ page backdrop ------------------------------ */
    if (PAGES.has(view)) {
      fill(0, h, ["#0d1a2f", "#0a1426", "#060d1a", "#03070e"]);
      const glow = c.createRadialGradient(w * 0.5, h * 0.15, 0, w * 0.5, h * 0.15, w * 0.7);
      glow.addColorStop(0, "rgba(38, 82, 138, 0.26)");
      glow.addColorStop(0.55, "rgba(20, 45, 86, 0.08)");
      glow.addColorStop(1, "rgba(4, 8, 16, 0)");
      c.fillStyle = glow;
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 46; i += 1) {
        const x = rand(i + 2) * w;
        const y = (h - ((rand(i + 11) * h + t * (2 + rand(i) * 4)) % h));
        rect(x, y, 1, 1, "rgba(140, 225, 255, 0.16)");
      }
      return;
    }

    /* ------------------------------ party reef ------------------------------ */
    if (view === "party") {
      fill(0, h, ["#125a96", "#0f4a82", "#0a3365", "#061c3d"]);
      const glow = c.createRadialGradient(w * 0.5, h * 0.58, 0, w * 0.5, h * 0.58, w * 0.42);
      glow.addColorStop(0, "rgba(76, 172, 235, 0.38)");
      glow.addColorStop(0.65, "rgba(40, 112, 185, 0.14)");
      glow.addColorStop(1, "rgba(8, 30, 64, 0)");
      c.fillStyle = glow;
      c.fillRect(0, 0, w, h);
      this.rays(c, w, h, 0, 0.085, t, "#c7f7ff");
      // Soft sandy clearing on the sea floor.
      for (let i = 0; i < 80; i += 1) {
        const x = w * (0.27 + rand(i + 21) * 0.46);
        const y = h * (0.92 + rand(i + 5) * 0.08);
        rect(x, y, 2 + rand(i) * 4, 1, i % 3 ? "rgba(70, 148, 200, 0.22)" : "rgba(190, 236, 250, 0.2)");
      }
      this.reef(c, w, h, 0, t, rand, rect, 1);
      this.reef(c, w, h, 1, t, rand, rect, 1);
      for (let i = 0; i < 60; i += 1) {
        const x = (rand(i + 40) * w + Math.sin(t * 0.5 + i) * 2);
        const y = h - ((rand(i + 60) * h + t * (2 + rand(i) * 4)) % h);
        rect(x, y, 1, 1, i % 5 === 0 ? "rgba(190, 250, 255, 0.55)" : "rgba(160, 230, 255, 0.24)");
      }
      this.bubbles(c, w, h, 0, h, t, rand, rect, 22, 0.45);
      return;
    }

    /* ------------------------------ sky modes ------------------------------ */
    const isHome = view === "home" || view === "unlimited";
    const isGame = view === "game";
    const isResults = view === "results";
    const horizon = isHome
      ? Math.round(h * 0.552)
      : isGame
        ? Math.max(0, Math.round(h * (0.232 - d * 1.85)))
        : 0;

    if (isHome || isGame) {
      if (horizon > 0) {
        this.sky(c, w, h, horizon, t, isHome, rand, fill, rect, dot);
        this.boat(c, Math.round(w * 0.30), horizon, t, rect);
        // Horizon foam
        rect(0, horizon, w, 1, "rgba(222, 247, 244, 0.85)");
        for (let x = 0; x < w; x += 1) {
          const wobble = Math.round(Math.sin(x * 0.085 + t * 0.7) * 1.1 + Math.sin(x * 0.21) * 0.6);
          if (x % 5 < 3) rect(x, horizon + 1 + wobble, 2, 1, "rgba(180, 233, 242, 0.35)");
        }
      }
    }

    /* ------------------------------ water ------------------------------ */
    if (isHome) {
      fill(horizon, h, ["#143d5d", "#0e2b45", "#091a2d", "#050e19", "#02060c"]);
    } else if (isGame) {
      fill(horizon, h, ["#0f4f7b", "#0b3d65", "#082b4e", "#061c37", "#040c1a"]);
      c.fillStyle = `rgba(2, 5, 22, ${Math.min(0.7, 0.04 + d * 0.72)})`;
      c.fillRect(0, horizon, w, h - horizon);
    } else {
      fill(0, h, mixWater(d));
    }

    if (isHome) {
      // A subtle darkening toward the bottom keeps the foreground controls readable.
      const floor = c.createLinearGradient(0, horizon, 0, h);
      floor.addColorStop(0, "rgba(3, 10, 22, 0)");
      floor.addColorStop(0.55, "rgba(2, 8, 18, 0.28)");
      floor.addColorStop(1, "rgba(1, 4, 10, 0.62)");
      c.fillStyle = floor;
      c.fillRect(0, horizon, w, h - horizon);
    }

    this.rays(c, w, h, horizon, isHome ? 0.05 : isResults ? 0.06 : 0.10, t, "#c7f7ff");

    // Fish silhouettes.
    if (isHome) {
      for (let i = 0; i < 5; i += 1) {
        const x = ((rand(i + 2) * w + t * (2 + i % 2) * (i % 2 ? -1 : 1) + w * 2) % (w + 16)) - 8;
        const y = horizon + h * (0.20 + i * 0.125) + Math.sin(t + i) * 2;
        this.fish(c, x, y, i % 2 ? -1 : 1, 1, i % 2 ? "rgba(2, 11, 23, 0.62)" : "rgba(3, 18, 32, 0.5)");
      }
    } else if (isGame || isResults) {
      const count = isGame ? 15 : 9;
      const top = isGame ? Math.max(horizon + 10, h * 0.20) : 0;
      for (let i = 0; i < count; i += 1) {
        const dir = i % 2 ? -1 : 1;
        const speed = (1.7 + rand(i + 3) * 2.3) * dir;
        const x = ((rand(i + 9) * w + t * speed) % (w + 20) + (w + 20)) % (w + 20) - 10;
        const ySpan = Math.max(1, h - top);
        const depthShift = isGame ? d * h * (0.25 + (i % 3) * 0.22) : d * h * 0.2;
        const y = top + ((rand(i + 21) * ySpan + depthShift) % ySpan);
        const size = i % 4 === 0 ? 2 : 1;
        this.fish(c, x, y, dir, size, isResults ? "rgba(120, 200, 225, 0.25)" : "rgba(2, 15, 31, 0.88)");
      }
    }

    // Particles / marine snow.
    const particleCount = isHome ? 56 : 84;
    for (let i = 0; i < particleCount; i += 1) {
      const span = Math.max(12, h - horizon);
      const x = rand(i + 5) * w + Math.sin(t * 0.7 + i) * 1.6;
      const y = horizon + 4 + ((h - ((rand(i + 17) * span + t * (2 + rand(i) * 5) + d * h * ((i % 3) + 1) * 0.4) % span)) - horizon + span) % span;
      rect(x, y, 1, 1, i % 7 === 0 ? "rgba(180, 254, 255, 0.46)" : "rgba(160, 235, 250, 0.2)");
      if (i % 12 === 0) {
        rect(x + 1, y - 1, 2, 1, "rgba(184, 253, 255, 0.26)");
        rect(x + 3, y, 1, 2, "rgba(184, 253, 255, 0.26)");
        rect(x + 1, y + 2, 2, 1, "rgba(184, 253, 255, 0.26)");
      }
    }

    if (isGame && horizon < h * 0.10 && d > 0.18) {
      // Deep-sea silhouettes appear as the submersible sinks.
      this.reef(c, w, h, 0, t, rand, rect, Math.min(1, (d - 0.18) * 3));
      this.reef(c, w, h, 1, t, rand, rect, Math.min(1, (d - 0.18) * 3));
    }

    // Glowing krill: a small landmark that drifts in the water.
    if (isHome) {
      this.krill(c, Math.round(w * 0.78 + Math.sin(t * 0.45) * 5), Math.round(h * 0.915 + Math.cos(t * 0.6) * 2), "#ff3f79", 0.95);
    } else if (isGame) {
      this.krill(c, Math.round(w * 0.18 + Math.sin(t * 0.5) * 4), Math.round(h * 0.70 + Math.cos(t * 0.7) * 2), "#ff3f6f", 1);
    } else if (isResults) {
      this.krill(c, Math.round(w * 0.86 + Math.sin(t * 0.5) * 4), Math.round(h * 0.78 + Math.cos(t * 0.7) * 2), "#ff3f6f", 0.8);
    }

    if (isGame) this.bubbles(c, w, h, Math.max(horizon, 0), h, t, rand, rect, 16, 0.5);
  }

  sky(c, w, h, horizon, t, isHome, rand, fill, rect, dot) {
    fill(0, horizon, ["#7dd0e9", "#a6e0ef", "#cdebf1", "#edf3f3"]);
    // Very subtle horizontal CRT style bands in the sky.
    for (let y = 0; y < horizon; y += 3) {
      c.fillStyle = y % 6 === 0 ? "rgba(255,255,255,0.035)" : "rgba(40,120,160,0.025)";
      c.fillRect(0, y, w, 1);
    }
    if (isHome) {
      const sunX = Math.round(w * 0.826);
      const sunY = Math.round(Math.max(10, horizon * 0.16));
      const r = Math.max(8, Math.round(w * 0.034));
      for (let i = 4; i > 0; i -= 1) dot(sunX, sunY, r + i * 4, `rgba(255, 242, 170, ${0.10 + (4 - i) * 0.02})`);
      dot(sunX, sunY, r, "#fff3bc");
      dot(sunX - 1, sunY - 1, Math.max(2, r - 4), "#ffe58e");
      rect(sunX - r * 0.4, sunY - r * 0.45, 3, 2, "rgba(255,255,255,0.5)");
    } else {
      // Daylight haze from above.
      const skyGlow = c.createLinearGradient(0, 0, 0, horizon);
      skyGlow.addColorStop(0, "rgba(255, 250, 232, 0.3)");
      skyGlow.addColorStop(1, "rgba(255, 255, 255, 0)");
      c.fillStyle = skyGlow;
      c.fillRect(0, 0, w, horizon);
    }

    const unit = Math.max(2, Math.round((w / 427) * 2.25));
    const clouds = isHome
      ? [
          [0.04, 0.12, 2.55, 0.96, CLOUD_WIDE],
          [0.35, 0.045, 1.85, 0.9, CLOUD_SMALL],
          [0.58, 0.175, 2.35, 0.95, CLOUD_WIDE],
          [0.82, 0.34, 2.0, 0.92, CLOUD_SMALL],
          [-0.05, 0.33, 1.75, 0.88, CLOUD_SMALL],
          [0.46, 0.405, 1.3, 0.8, CLOUD_WIDE],
          [0.73, 0.46, 1.1, 0.78, CLOUD_SMALL],
        ]
      : [
          [0.08, 0.14, 1.6, 0.75, CLOUD_WIDE],
          [0.64, 0.20, 1.7, 0.7, CLOUD_SMALL],
          [0.84, 0.08, 1.2, 0.6, CLOUD_WIDE],
        ];
    for (const [fx, fy, scale, alpha, shape] of clouds) {
      const u = Math.max(2, Math.round(unit * scale * 0.5));
      const x = Math.round(fx * w + Math.sin(t * 0.12 + fy * 9) * 2.2);
      const y = Math.round(fy * horizon);
      c.globalAlpha = alpha;
      shape.forEach((row, rowIndex) => {
        for (let col = 0; col < row.length; col += 1) {
          const ch = row[col];
          if (ch === ".") continue;
          const colValue = ch === "+" ? "#bfd9e2" : rowIndex >= shape.length - 2 ? "#d7e8ee" : "#f8fdff";
          rect(x + col * u, y + rowIndex * u, u, u, colValue);
        }
      });
      c.globalAlpha = 1;
    }

    // Tiny far-off gulls.
    for (let i = 0; i < 5; i += 1) {
      const bx = Math.round(w * (0.17 + i * 0.16) + Math.sin(t * 0.35 + i) * 3);
      const by = Math.round(horizon * (0.32 + (i % 3) * 0.15) + Math.sin(t + i));
      rect(bx, by, 2, 1, "rgba(26, 74, 105, 0.55)");
      rect(bx + 2, by + 1, 2, 1, "rgba(26, 74, 105, 0.55)");
      rect(bx + 4, by, 2, 1, "rgba(26, 74, 105, 0.55)");
    }
  }

  boat(c, x, horizon, t, rect) {
    const bob = Math.round(Math.sin(t * 1.15) * 0.8);
    const y = horizon + bob;
    const hull = "#0b2239";
    const trim = "#2a6982";
    // Hull and keel
    rect(x - 16, y - 6, 29, 4, hull);
    rect(x - 12, y - 2, 24, 2, hull);
    rect(x - 7, y, 19, 1, hull);
    rect(x - 15, y - 7, 3, 2, hull);
    rect(x + 13, y - 8, 2, 3, hull);
    rect(x - 12, y - 6, 21, 1, trim);
    // Wheelhouse
    rect(x - 4, y - 12, 11, 6, hull);
    rect(x - 2, y - 10, 2, 2, "#4b95ab");
    rect(x + 2, y - 10, 2, 2, "#4b95ab");
    rect(x - 5, y - 13, 13, 1, hull);
    // Mast and pennant
    rect(x + 5, y - 25, 1, 13, hull);
    rect(x + 2, y - 25, 3, 2, "#ff5b87");
    rect(x - 2, y - 23, 4, 2, "#ff5b87");
    rect(x - 3, y - 21, 2, 2, "#ff5b87");
    // Bow rail
    rect(x - 10, y - 8, 1, 2, hull);
    rect(x - 10, y - 8, 9, 1, hull);
  }

  rays(c, w, h, horizon, strength, t, color = "#c7f7ff") {
    const span = Math.max(1, h - horizon);
    const rayCount = 7;
    for (let i = 0; i < rayCount; i += 1) {
      const baseX = (-0.08 + i * 0.18) * w + Math.sin(t * 0.2 + i * 1.7) * 4;
      const width = 4 + ((i * 5) % 4) * 3;
      const length = span * (0.62 + ((i * 3) % 5) * 0.07);
      for (let j = 0; j < length; j += 2) {
        const fade = (1 - j / length);
        const alpha = Math.max(0, strength * fade * (0.75 + 0.25 * Math.sin(t * 0.5 + i)));
        if (alpha <= 0.004) continue;
        c.globalAlpha = alpha;
        const x = baseX - j * 0.22;
        c.fillStyle = color;
        c.fillRect(Math.round(x), Math.round(horizon + j), Math.max(1, Math.round(width + j * 0.10)), 2);
      }
    }
    c.globalAlpha = 1;
  }

  bubbles(c, w, h, top, bottom, t, rand, rect, count, alpha) {
    const span = Math.max(1, bottom - top);
    for (let i = 0; i < count; i += 1) {
      const x = ((rand(i + 30) * w + Math.sin(t * 0.8 + i) * 3) + w) % w;
      const y = bottom - ((rand(i + 70) * span + t * (4 + rand(i + 2) * 8)) % span);
      const r = i % 4 === 0 ? 2 : 1;
      c.globalAlpha = alpha * (0.5 + rand(i + 3) * 0.5);
      rect(x - r, y - r, r * 2 + 1, 1, "#c9f8ff");
      rect(x - r, y + r, r * 2 + 1, 1, "#c9f8ff");
      rect(x - r, y - r, 1, r * 2 + 1, "#c9f8ff");
      rect(x + r, y - r, 1, r * 2 + 1, "#c9f8ff");
      if (r === 1) rect(x, y, 1, 1, "rgba(201, 248, 255, 0.35)");
    }
    c.globalAlpha = 1;
  }

  fish(c, x, y, dir, size, col) {
    const u = size;
    const px = Math.round(x);
    const py = Math.round(y);
    const rect = (a, b, ww, hh) => {
      c.fillStyle = col;
      c.fillRect(Math.round(px + a * u), Math.round(py + b * u), Math.max(1, ww * u), Math.max(1, hh * u));
    };
    rect(-3, 0, 6, 2);
    rect(-2, -1, 4, 4);
    if (dir > 0) {
      rect(-5, -1, 2, 1);
      rect(-5, 2, 2, 1);
      rect(3, 0, 1, 1);
      rect(-1, -2, 2, 1);
    } else {
      rect(3, -1, 2, 1);
      rect(3, 2, 2, 1);
      rect(-4, 0, 2, 1);
      rect(-1, -2, 2, 1);
    }
  }

  krill(c, x, y, color, alpha) {
    const shape = [
      "..####..",
      ".######.",
      "##..##..",
      "#.##.##.",
      "#.##..#.",
      "#..#..#.",
      "##.#.##.",
      ".#####..",
      "..###...",
      "...#....",
    ];
    // faint pink halo
    c.globalAlpha = 0.18 * alpha;
    c.fillStyle = color;
    c.fillRect(x - 5, y - 3, 18, 17);
    c.globalAlpha = 0.26 * alpha;
    c.fillRect(x - 3, y - 5, 14, 20);
    c.globalAlpha = alpha;
    c.fillStyle = color;
    shape.forEach((row, rowIndex) => {
      for (let col = 0; col < row.length; col += 1) {
        if (row[col] !== "#") continue;
        c.fillStyle = (rowIndex + col) % 7 === 0 ? "#ff9bb8" : color;
        c.fillRect(x + col, y + rowIndex, 1, 1);
      }
    });
    c.globalAlpha = 1;
  }

  reef(c, w, h, side, t, rand, rect, alpha) {
    const flip = side === 1;
    const baseX = flip ? w : 0;
    const dir = flip ? -1 : 1;
    const layerCol = ["#051a39", "#08264a", "#031126"];
    for (let layer = 0; layer < 2; layer += 1) {
      const col = layerCol[layer];
      c.globalAlpha = alpha * (layer === 0 ? 0.95 : 0.8);
      const maxStems = 11;
      for (let i = 0; i < maxStems; i += 1) {
        const r1 = rand(i + side * 17 + layer * 31 + 3);
        const r2 = rand(i + side * 29 + layer * 13 + 7);
        const stemX = baseX + dir * (w * 0.015 + r1 * w * 0.17);
        const stemH = h * (0.12 + r2 * 0.25) * (layer === 0 ? 1 : 0.72);
        const baseY = h * (0.68 + rand(i + layer * 5 + 2) * 0.22);
        for (let j = 0; j < stemH; j += 3) {
          const sway = Math.sin(j * 0.065 + i * 1.3 + t * 0.55) * 3.5 * (j / stemH);
          rect(stemX + sway, baseY - j, 3, 3, col);
          if (j % 12 === 6) {
            rect(stemX + sway + (i % 2 ? 3 : -4), baseY - j - 2, 4, 3, col);
            rect(stemX + sway + (i % 2 ? 6 : -6), baseY - j - 5, 3, 3, col);
          }
        }
      }
      // mound at the foot of the reef
      for (let x = 0; x < w * 0.24; x += 2) {
        const k = 1 - x / (w * 0.24);
        const mh = k * k * h * (layer === 0 ? 0.28 : 0.2) + Math.sin(x * 0.25 + side) * 3;
        rect(baseX + dir * x, h - mh, 2, mh, col);
      }
      // rounded coral lumps
      for (let i = 0; i < 7; i += 1) {
        const cx = baseX + dir * (w * (0.015 + rand(i + side * 9 + layer * 3) * 0.17));
        const cy = h * (0.77 + rand(i + 12 + layer) * 0.16);
        const r = 5 + Math.floor(rand(i + 2) * 8);
        for (let yy = -r; yy <= r; yy += 2) {
          const span = Math.sqrt(Math.max(0, r * r - yy * yy));
          rect(cx - span, cy + yy, span * 2, 2, col);
          rect(cx - span + 2, cy + yy, Math.max(1, span * 0.7), 2, layer === 0 ? "#0b3158" : "#061b3a");
        }
      }
    }
    c.globalAlpha = 1;
  }
}

function mixWater(d) {
  const top = mix([12, 64, 108], [4, 17, 42], Math.min(1, d * 1.1));
  const mid = mix([9, 48, 86], [3, 12, 32], Math.min(1, d * 1.05));
  const bottom = mix([5, 22, 46], [1, 4, 12], Math.min(1, d));
  return [rgba(top), rgba(mid), rgba(bottom), "#02050c"];
}
