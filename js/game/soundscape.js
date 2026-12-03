// Where the water sounds are: distance to the waterfall and the rivers, how fast the river runs and whether the
// player stands at the village pond. Plain data for the ambience mix (js/audio/audio.js); no DOM, no Web Audio.
import { MAP } from "./map.js";

const fall = MAP.pois.find(p => p.id === "waterfall");
const pond = MAP.water.find(w => w.id === "villagePond");
const rivers = MAP.water.filter(w => w.kind === "river" && w.path).map(w => {
  const lengths = [];
  let total = 0;
  for (let i = 1; i < w.path.length; i++) {
    const [ax, az] = w.path[i - 1], [bx, bz] = w.path[i];
    lengths.push(Math.hypot(bx - ax, bz - az));
    total += lengths[i - 1];
  }
  return { w, lengths, total, rapids: w.id === "mountainRiver" ? 0.55 : 0.18 };
});
const pondCenter = pond.poly.reduce((c, [x, z]) => ({ x: c.x + x / pond.poly.length, z: c.z + z / pond.poly.length }), { x: 0, z: 0 });
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const result = { waterfall: Infinity, river: Infinity, rapids: 0, pond: false };

/** { waterfall, river, rapids, pond }: distances in world units (Infinity = none nearby), rapids 0..1. Reused object. */
export function soundscapeAt(x, z) {
  result.waterfall = Math.hypot(x - fall.x, z - fall.z);
  result.pond = Math.hypot(x - pondCenter.x, z - pondCenter.z) < 15;
  let best = Infinity, rapids = 0;
  for (const r of rivers) {
    const { path } = r.w;
    let walked = 0;
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1], [bx, bz] = path[i];
      const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz;
      const t = len2 ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / len2)) : 0;
      const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
      if (d < best) {
        best = d;
        // The gorge's rapids and the plunge pool run louder than the calm pools by the camp and bridge.
        const f = (walked + r.lengths[i - 1] * t) / r.total;
        const zones = r.w.zones ?? [];
        const inZone = id => { const zone = zones.find(zn => zn.id === id); return zone ? 1 - smoothstep(0, 0.05, Math.max(zone.from - f, f - zone.to, 0)) : 0; };
        rapids = Math.max(r.rapids * 0.5, inZone("bend"), inZone("falls") * 0.8) * (inZone("eddy") > 0.5 ? 0.3 : 1);
      }
      walked += r.lengths[i - 1];
    }
  }
  // Distance to the bank, not the centre line.
  result.river = Math.max(0, best - 4);
  result.rapids = rapids;
  return result;
}
