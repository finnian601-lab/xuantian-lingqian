(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SkyCore = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  const RAD = Math.PI / 180;
  const TAU = Math.PI * 2;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  function vector(ra, dec) {
    const a = ra * RAD, d = dec * RAD;
    return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
  }
  function camera(ra, dec) {
    const a = ra * RAD, d = dec * RAD;
    return {
      forward: vector(ra, dec),
      east: [-Math.sin(a), Math.cos(a), 0],
      north: [-Math.sin(d) * Math.cos(a), -Math.sin(d) * Math.sin(a), Math.cos(d)]
    };
  }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function project(v, cam, width, height, fov = 140) {
    const z = dot(v, cam.forward);
    if (z < -0.25) return null;
    const k = 2 / (1 + z);
    const scale = width / (4 * Math.tan(fov * RAD / 4));
    // Looking outward at the sky: increasing right ascension is to the left.
    return {x: width / 2 - scale * k * dot(v, cam.east),
      y: height / 2 - scale * k * dot(v, cam.north), z};
  }
  function shuffle(ids, random = Math.random) {
    const result = [...ids];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
  function ringPose(index, count, angle, width, height) {
    const a = angle + index * TAU / count;
    const depth = (Math.cos(a) + 1) / 2;
    return {
      x: width / 2 + Math.sin(a) * width * 0.405,
      y: height * 0.60 + Math.cos(a) * height * 0.18,
      scale: 0.43 + 0.72 * depth,
      tilt: -Math.sin(a) * 12,
      turn: Math.sin(a) * -24,
      opacity: 0.38 + 0.62 * depth,
      z: Math.round(depth * 1000), depth
    };
  }
  function createSelection(pool) {
    let phase = 'browsing', selected = null, selections = 0;
    return {
      get phase() { return phase; }, get selected() { return selected; },
      get selections() { return selections; },
      select(id) {
        if (phase !== 'browsing' || !pool.includes(id)) return false;
        selected = id; phase = 'revealing'; selections++; return true;
      },
      reveal() { if (phase === 'revealing') phase = 'reading'; },
      beginReturn() { if (phase === 'reading') phase = 'returning'; },
      finishReturn() { if (phase === 'returning') { phase = 'browsing'; selected = null; } }
    };
  }
  return {RAD, TAU, clamp, vector, camera, project, dot, shuffle, ringPose, createSelection};
});
