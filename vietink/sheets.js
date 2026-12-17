export function vertexLabels(lines, color) {
  const pts = [...new Map(lines.flat().map(pt => [pt.x + ',' + pt.y, pt])).values()];
  if (!pts.length || pts.length > 12) return [];
  const cx = pts.reduce((s,p) => s + p.x, 0) / pts.length;
  const cy = pts.reduce((s,p) => s + p.y, 0) / pts.length;
  return pts.map((pt, i) => ({
    type: 'text', text: String.fromCharCode(65 + i), color,
    x: Math.max(0, Math.min(870, pt.x + (pt.x < cx ? -23 : 4))),
    y: Math.max(0, pt.y + (pt.y < cy ? -30 : 1)),
    fontSize: 18, w: 40, h: 30, italic: true, rot: 0
  }));
}

export function snapPoint(pt, marks, paths, radius) {
  let best = pt, d = radius;
  function offer(x, y) {
    const distance = Math.hypot(x - pt.x, y - pt.y);
    if (distance < d) { best = { x, y }; d = distance; }
  }
  const near = [];
  for (const m of marks) {
    for (const path of paths(m)) for (let k=1; k<path.length; k++) {
      const a = path[k-1], b = path[k];
      if (Math.min(a.x,b.x) > pt.x+radius || Math.max(a.x,b.x) < pt.x-radius ||
          Math.min(a.y,b.y) > pt.y+radius || Math.max(a.y,b.y) < pt.y-radius) continue;
      offer(a.x,a.y); offer(b.x,b.y); offer((a.x+b.x)/2, (a.y+b.y)/2);
      const dx=b.x-a.x, dy=b.y-a.y;
      for (const [c,ex,ey] of near) {
        const det=dx*ey-dy*ex;
        if (Math.abs(det)<1e-8) continue;
        const t=((c.x-a.x)*ey-(c.y-a.y)*ex)/det;
        const u=((c.x-a.x)*dy-(c.y-a.y)*dx)/det;
        if (t>=0 && t<=1 && u>=0 && u<=1) offer(a.x+t*dx,a.y+t*dy);
      }
      if (near.length < 100) near.push([a,dx,dy]);
    }
  }
  return best;
}
