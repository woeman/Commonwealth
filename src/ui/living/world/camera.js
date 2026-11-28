// Strategic camera for the living map (v0.3).
//
// One camera transform is shared by every layer: screen = (image - centre) * S + viewport/2, with
// S = fit scale x zoom. Zoom and pan are smooth (eased), wheel zoom keeps the point under the cursor
// fixed, drags carry a little inertia, and flyTo() makes cinematic moves that pull out and push in
// when the destination is far away. With reduced motion every move is instant.
//
//   const cam = createCamera({ w, h, maxZoom, reduced: () => bool, onChange })
//   cam.resize(W, H); cam.flyTo({ x, y, z }, { dur }); cam.zoomAt(f, px, py); cam.panBy(dx, dy)
//   cam.home(); cam.tick(ts) -> true while moving; cam.toScreen(x, y); cam.toImage(px, py)
//   cam.setInset({ bottom, right }) keeps an edge of the stage free for a phone's sheet: the view centres
//   and clamps within the rest, without changing the fit scale.

const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

export function createCamera({ w, h, maxZoom = 4, reduced = () => false, onChange = () => {} }) {
  const view = { z: 1, cx: w / 2, cy: h / 2 };
  let W = 1, H = 1, insetB = 0, insetR = 0;
  const Hv = () => Math.max(1, H - insetB);   // the unobstructed height
  const Wv = () => Math.max(1, W - insetR);   // and width
  let anim = null, vel = null;
  const fit = () => Math.max(1e-3, Math.min(W / w, H / h));

  function clamp(v) {
    const z = Math.max(1, Math.min(maxZoom, v.z));
    const S = fit() * z, hw = Wv() / (2 * S), hh = Hv() / (2 * S);
    const cx = hw * 2 >= w ? w / 2 : Math.max(hw, Math.min(w - hw, v.cx));
    const cy = hh * 2 >= h ? h / 2 : Math.max(hh, Math.min(h - hh, v.cy));
    return { z, cx, cy };
  }
  const cam = {
    view,
    get S() { return fit() * view.z; },
    get tx() { return Wv() / 2 - view.cx * cam.S; },
    get ty() { return Hv() / 2 - view.cy * cam.S; },
    get inset() { return { bottom: insetB, right: insetR }; },
    get W() { return W; }, get H() { return H; },
    get moving() { return !!anim || !!vel; },
    maxZoom,
    resize(nw, nh) { W = Math.max(1, nw); H = Math.max(1, nh); Object.assign(view, clamp(view)); onChange(); },
    /** Reserve the bottom and/or right edge of the stage (px) for a sheet; eases into the new area. */
    setInset({ bottom = 0, right = 0 } = {}, target) {
      const h0 = Hv(), w0 = Wv();
      insetB = Math.max(0, Math.min(H * 0.8, bottom)); insetR = Math.max(0, Math.min(W * 0.8, right));
      view.cy += (Hv() - h0) / (2 * cam.S);          // no jump: the painting stays where it was on screen
      view.cx += (Wv() - w0) / (2 * cam.S);
      const t = target || { x: view.cx, y: view.cy };
      return cam.flyTo({ x: t.x, y: t.y, z: target?.z ?? view.z }, { arc: false, dur: 320 });
    },
    set(v) { anim = null; vel = null; Object.assign(view, clamp({ ...view, ...v })); onChange(); },
    /** Eased move; far moves arc out (zoom out mid-flight) like a strategic camera. */
    flyTo(target, { dur, arc = true } = {}) {
      const to = clamp({ z: target.z ?? view.z, cx: target.x ?? view.cx, cy: target.y ?? view.cy });
      vel = null;
      if (reduced()) { anim = null; Object.assign(view, to); onChange(); return Promise.resolve(); }
      const from = { ...view };
      const dist = Math.hypot(to.cx - from.cx, to.cy - from.cy) * fit() * Math.min(from.z, to.z) / Math.max(W, H);
      const d = dur ?? Math.min(2200, 450 + 900 * Math.min(1.5, dist));
      const dip = arc && dist > 0.35 ? Math.min(0.55, dist * 0.35) : 0;   // fraction of zoom given up mid-flight
      return new Promise((resolve) => { anim = { from, to, t0: performance.now(), dur: d, dip, resolve }; onChange(true); });
    },
    zoomAt(f, px, py, smooth = true) {
      const z1 = Math.max(1, Math.min(maxZoom, view.z * f));
      const S0 = cam.S, S1 = fit() * z1;
      const ix = (px - cam.tx) / S0, iy = (py - cam.ty) / S0;
      const target = { z: z1, x: ix - (px - Wv() / 2) / S1, y: iy - (py - Hv() / 2) / S1 };
      if (smooth && !reduced()) return cam.flyTo(target, { dur: 260, arc: false });
      cam.set({ z: target.z, cx: target.x, cy: target.y });
      return Promise.resolve();
    },
    /** Pinch: scale by f about the old midpoint (ox, oy) and carry that image point to (nx, ny). */
    pinchTo(f, ox, oy, nx, ny) {
      const [ix, iy] = cam.toImage(ox, oy);
      const z = Math.max(1, Math.min(maxZoom, view.z * f)), S1 = fit() * z;
      cam.set({ z, cx: ix - (nx - Wv() / 2) / S1, cy: iy - (ny - Hv() / 2) / S1 });
    },
    panBy(dx, dy) { anim = null; Object.assign(view, clamp({ ...view, cx: view.cx - dx / cam.S, cy: view.cy - dy / cam.S })); onChange(); },
    fling(vx, vy) { if (reduced()) return; if (Math.hypot(vx, vy) > 0.05) { vel = { vx, vy, t: performance.now() }; onChange(true); } },
    home(smooth = true) { return smooth ? cam.flyTo({ z: 1, x: w / 2, y: h / 2 }, { arc: false }) : (cam.set({ z: 1, cx: w / 2, cy: h / 2 }), Promise.resolve()); },
    stop() { if (anim) { const r = anim.resolve; anim = null; r?.(); } vel = null; },
    /** Advance animations; returns true while the camera is moving. */
    tick(ts) {
      let moving = false;
      if (anim) {
        const u = Math.min(1, (ts - anim.t0) / anim.dur), e = ease(u);
        const { from, to, dip } = anim;
        const zLin = from.z + (to.z - from.z) * e;
        const z = dip ? zLin * (1 - dip * Math.sin(Math.PI * u)) : zLin;
        Object.assign(view, clamp({ z: Math.max(1, z), cx: from.cx + (to.cx - from.cx) * e, cy: from.cy + (to.cy - from.cy) * e }));
        if (u >= 1) { Object.assign(view, to); const r = anim.resolve; anim = null; r?.(); } else moving = true;
        onChange();
      } else if (vel) {
        const dt = Math.min(0.05, (ts - vel.t) / 1000); vel.t = ts;
        cam.panBy(vel.vx * dt * 1000, vel.vy * dt * 1000);
        anim = null;
        const k = Math.pow(0.004, dt);
        vel && (vel.vx *= k, vel.vy *= k);
        if (vel && Math.hypot(vel.vx, vel.vy) < 0.02) vel = null; else moving = true;
      }
      return moving;
    },
    toScreen(x, y) { return [cam.tx + x * cam.S, cam.ty + y * cam.S]; },
    toImage(px, py) { return [(px - cam.tx) / cam.S, (py - cam.ty) / cam.S]; },
    /** The visible image rectangle (for culling). */
    visible(pad = 0) { const [x0, y0] = cam.toImage(0, 0), [x1, y1] = cam.toImage(W, H); return { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad }; },
  };
  return cam;
}
