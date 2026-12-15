import * as THREE from 'three';
import type { Rect } from './hud';
import type { Facts, Label } from './types';
import { $, el } from './util';
import type { World } from './world';

interface Pin {
  el: HTMLElement;
  txt: HTMLElement;
  p: THREE.Vector3;
  base: THREE.Vector3;
  R: number;
  occluded: boolean;
  w: number;
  h: number;
  far: number;
  level: number;
  dims: [number, number][];
  shift: number;
  on: boolean;
  side: 'r' | 'l' | 's';
  since: number;
}
export interface Placed extends Facts { x: number; y: number; z: number }

const details = (f: Facts) => [f.en && f.kind, f.height && `${f.height} m`, f.year, f.rebuilt && `rebuilt ${f.rebuilt}`, f.by, f.building && 'under construction'].filter(Boolean);
const levelAt = (d: number, far: number) => d < Math.max(250, Math.min(far * 0.3, 900)) ? 2 : 0;

const STEM = 20, TOP = 8, MAX = 7, SETTLE = 150;
const overlap = (r: Rect, q: Rect) => r.x0 < q.x1 + 6 && r.x1 + 6 > q.x0 && r.y0 < q.y1 + 2 && r.y1 + 2 > q.y0;

// Map pins: a dot on the roof, a hairline stem, the name above. Hidden when something else is in the way (a voxel
// ray) or when a more important label is there; the MAX most important ones in view, however far. The major ones
// first, then the shown ones keep their place before newcomers are fitted, and a newcomer fades in only after holding a free spot for SETTLE ms.
export class Labels {
  gate: (x: number, z: number) => boolean = () => true;
  private readonly host = $('#labels');
  private readonly pins: Pin[] = [];
  private picked: Pin | null = null;
  private frame = 0;

  constructor(labels: Label[], onClick: (l: Label) => void) {
    // Keep search and map controls before the visible pins in the tab order.
    document.body.appendChild(this.host);
    labels.forEach((l) => {
      const pin = this.add(`label${(l.far ?? 0) >= 9000 ? ' major' : ''}`, l,
        new THREE.Vector3(l.x + 0.5, l.z + 1, l.y + 0.5), new THREE.Vector3(l.x + 0.5, (l.g ?? 0) + 2, l.y + 0.5), (l.R ?? 30) + 6);
      $('button', pin.txt).onclick = () => onClick(l);
      this.pins.push(pin);
    });
    document.fonts?.ready.then(() => { for (const p of this.pins) p.dims = []; });
  }

  private add(cls: string, f: Facts, p: THREE.Vector3, base: THREE.Vector3, R: number): Pin {
    const e = el('div', cls, '<i class="dot"></i><i class="stem"></i>', this.host);
    const txt = el('div', 'txt', '', e);
    e.inert = true;
    const name = cls === 'label pick' ? txt : el('button', '', '', txt);
    el('b', '', '', name).textContent = f.name;
    el('span', '', '', name).textContent = f.en ?? f.kind;
    const facts = details(f);
    const site = f.site && /^https?:\/\//i.test(f.site) ? f.site : null;
    if (facts.length || site) {
      const line = el('p', '', '', txt);
      for (const fact of facts) el('span', '', '', line).textContent = String(fact);
      if (site) {
        const link = el('a', '', 'Website ↗', line);
        link.href = site;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.setAttribute('aria-label', f.name + ' website (opens in a new tab)');
      }
    }
    return { el: e, txt, p, base, R, occluded: false, w: 0, h: 0, far: f.far ?? 1300, level: -1, dims: [], shift: 0, on: false, side: 'r', since: -1 };
  }

  // a temporary label on a searched place
  pin(p: Placed | null) {
    if (this.picked) { this.picked.el.remove(); this.pins.splice(this.pins.indexOf(this.picked), 1); this.picked = null; }
    if (!p) return;
    this.picked = this.add('label pick', { ...p, far: 1e9 }, new THREE.Vector3(p.x + 0.5, p.z + 1, p.y + 0.5), new THREE.Vector3(p.x + 0.5, p.z, p.y + 0.5), 40);
    this.pins.unshift(this.picked);
  }

  update(camera: THREE.Camera, world: World | null, bar: DOMRect, obstacles: Rect[]) {
    if (world) this.checkOcclusion(camera, world);
    const placed: Rect[] = bar.width ? [{ x0: bar.left - 8, x1: bar.right, y0: bar.top, y1: bar.bottom + 8 }, ...obstacles] : [...obstacles];
    const free = (r: Rect) => r.x0 >= 4 && r.x1 <= innerWidth - 4 && r.y0 >= 4 && r.y1 <= innerHeight - 4 && !placed.some((q) => overlap(r, q));
    const under = (x: number) => bar.width > 0 && x > bar.left - 8 && x - 4 < bar.right;
    const v = new THREE.Vector3(), now = performance.now();
    let shown = 0;
    const narrow = innerWidth < 600;
    const limit = narrow ? 3 : MAX;
    const center = { x0: innerWidth * .4, x1: innerWidth * .6, y0: innerHeight * .2, y1: innerHeight * .72 };
    const rank = (p: Pin) => (p.far >= 9000 ? 0 : 2) + (p.on ? 0 : 1);
    for (const L of this.pins.map((p, i) => [rank(p), i, p] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((e) => e[2])) {
      v.copy(L.p).project(camera);
      const inFront = v.z < 1, d = camera.position.distanceTo(L.p);
      let x = (v.x * 0.5 + 0.5) * innerWidth, y = (-v.y * 0.5 + 0.5) * innerHeight;
      this.setLevel(L, L === this.picked || (innerWidth > 600 && d < 550) ? levelAt(d, L.far) : 0);
      [L.w, L.h] = L.dims[L.level];
      let fits = false, side = L.side, pinned = false;
      // A pinned label over a tall landmark can obscure the very spire
      // the visitor came to see. Keep its silhouette clear on narrow screens.
      const behindPanel = narrow && under(x) && y < bar.bottom + STEM + L.h + 8;
      if (shown < limit && (!behindPanel || L === this.picked) && !L.occluded && inFront && x > -20 && x < innerWidth + 20 && this.gate(L.p.x, L.p.z)) {
        // the roof above the screen but the building in view: the label pinned to the top edge
        if (y < TOP + STEM + L.h && y > -innerHeight * 0.8) {
          v.copy(L.base).project(camera);
          if (v.z < 1 && (-v.y * 0.5 + 0.5) * innerHeight > TOP + STEM + L.h + 30) {
            y = TOP + L.h + 4; pinned = true;
            if (under(x)) y = Math.max(y, bar.bottom + 20 + L.h);
          }
        }
        if (under(x) && y - STEM - L.h < bar.bottom + 12 && y > bar.top) { y = Math.max(y, bar.bottom + 20 + L.h); pinned = true; }
        if (y <= innerHeight + 4) {
          const st = pinned ? 4 : STEM, y0 = y - st - L.h, y1 = y + 4;
          const sx = Math.min(Math.max(x - L.w / 2, 4), innerWidth - L.w - 4);
          const rects = { r: { x0: x - 4, x1: x + L.w, y0, y1 }, l: { x0: x - L.w, x1: x + 4, y0, y1 }, s: { x0: sx, x1: sx + L.w, y0, y1 } };
          const order = (L.on ? [L.side, 'r', 'l', 's'] : ['r', 'l', 's']) as ('r' | 'l' | 's')[];
          const pick = order.find(k => (k !== 's' || L.w < innerWidth - 8) && free(rects[k])
            && (!shown || L === this.picked || !overlap(center, rects[k])));
          if (pick) { fits = true; side = pick; placed.push(rects[pick]); if (pick === 's') L.shift = sx - x; }
        }
      }
      if (fits) { shown++; if (L.since < 0) L.since = now; } else L.since = -1;
      const vis = fits && (L.on || now - L.since >= SETTLE);
      if (vis) { L.side = side; L.el.classList.toggle('left', side === 'l'); L.el.classList.toggle('pinned', pinned); L.txt.style.left = side === 's' ? `${L.shift.toFixed(0)}px` : ''; }
      if (L.on !== vis) L.el.inert = !vis;
      L.on = vis;
      L.el.classList.toggle('off', !vis);
      if (inFront) L.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  }

  private setLevel(L: Pin, level: number) {
    if (L.level === level && L.dims[level]) return;
    L.level = level;
    L.el.classList.toggle('near', level === 2);
    L.dims[level] ??= [L.txt.offsetWidth || 160, L.txt.offsetHeight || 30];
  }

  // a few labels per frame: hidden by something other than the labelled building itself
  private checkOcclusion(camera: THREE.Camera, world: World) {
    const dir = new THREE.Vector3();
    for (let k = 0; k < 4 && this.pins.length; k++) {
      const L = this.pins[this.frame++ % this.pins.length];
      dir.subVectors(L.p, camera.position);
      const dist = dir.length();
      dir.divideScalar(dist);
      const t = world.raycast(camera.position, dir, dist);
      const hx = camera.position.x + dir.x * t - L.p.x, hz = camera.position.z + dir.z * t - L.p.z;
      L.occluded = t < dist - 3 && hx * hx + hz * hz > L.R * L.R;
    }
  }
}
