// Work in the solid's own coordinates, before rotation or projection.
const EPS = 1e-8;
const delta = (a,b) => a.map((x,i)=>x-b[i]);
const at = (a,d,t) => a.map((x,i)=>x+t*d[i]);
const dot = (a,b) => a.reduce((s,x,i)=>s+x*b[i],0);
const key = p => p.map(x=>Math.round(x/EPS)).join(',');

export function sameSegment(line,a,b) {
  const id = ref => Array.isArray(ref) ? key(ref) : ref;
  const u=id(line.a), v=id(line.b), x=id(a), y=id(b);
  return (u===x && v===y) || (u===y && v===x);
}

function crossing([a,b],[c,d]) {
  // Closest points on the two lines. Skew lines must not snap in 3D.
  const u=delta(b,a), v=delta(d,c), w=delta(a,c);
  const uu=dot(u,u), uv=dot(u,v), vv=dot(v,v), uw=dot(u,w), vw=dot(v,w);
  const det=uu*vv-uv*uv;
  if (det<=EPS*EPS*uu*vv) return;
  const t=(uv*vw-vv*uw)/det, s=(uu*vw-uv*uw)/det;
  if (t<-EPS || t>1+EPS || s<-EPS || s>1+EPS) return;
  // An endpoint shared by adjoining edges is not a new intersection.
  if ((t<EPS || t>1-EPS) && (s<EPS || s>1-EPS)) return;
  const p=at(a,u,t), q=at(c,v,s);
  if (p.every((x,i)=>Math.abs(x-q[i])<EPS)) return p;
}

export function constructionPoints(vertices, edges, links, {midpoints,intersections}) {
  const points=new Map();
  function add(point,kind,ref=point) {
    const k=key(point);
    if (!points.has(k) || (kind==='cross' && points.get(k).kind==='mid'))
      points.set(k,{point,kind,ref});
  }
  vertices.forEach((p,i)=>add(p,'vertex',i));
  if (!midpoints && !intersections) return [...points.values()];
  const resolve = ref => Array.isArray(ref) ? ref : vertices[ref];
  const segments=[], seen=new Set();
  for (const {a,b} of [...edges,...links]) {
    const p=resolve(a), q=resolve(b);
    const id=[key(p),key(q)].sort().join('/');
    if (seen.has(id)) continue;
    seen.add(id);
    if (midpoints) add(p.map((x,i)=>(x+q[i])/2),'mid');
    if (intersections) for (const other of segments) {
      const hit=crossing([p,q],other);
      if (hit) add(hit,'cross');
    }
    segments.push([p,q]);
  }
  return [...points.values()];
}
