import { constructionPoints, sameSegment } from './sheets.js?v=0.45.2';
import {
  idbGetLibrary,
  idbSetLibrary,
  idbSavePdf,
  idbLoadPdf,
  idbDeletePdf,
  arrayBufferToBase64,
  base64ToArrayBuffer,
} from './storage.js?v=0.45.2';

const trashLifetime = 7 * 24 * 60 * 60 * 1000;
const trashDeadline = item => Number(item.deletedAt) + trashLifetime;
const storageKey = 'vietink-trial-2026-v2';
const libraryKey = 'vietink-library-v1';
const paperWidth = 900;
const defaultPaperColor = '#ffffff';
const defaultLineColor = '#82b7ef';
const paperKinds = new Set(['lines', 'grid', 'dots', 'blank']);
const shapeKinds = new Set([
  'line', 'arrow', 'double_arrow',
  'circle', 'ellipse', 'square', 'rect', 'parallelogram', 'diamond',
  'triangle', 'right_triangle',
  'cube', 'cylinder', 'sphere', 'tetrahedron', 'pyramid', 'cone', 'prism',
]);
const spatialTypes = new Set(['cube', 'cylinder', 'sphere', 'tetrahedron', 'pyramid', 'cone', 'prism']);

const brushKinds = new Set(['pen', 'fountain', 'pencil', 'marker']);
const tools = new Set([...brushKinds, ...shapeKinds, 'join', 'eraser', 'select', 'text', 'laser', 'pan', 'bg', 'bg-stretch']);
const pointEpsilon = 1e-8;
export const eraserSizes = Object.freeze({ min: 6, max: 72, initial: 24 });

const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const subtract = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const scale = (point, factor) => ({ x: point.x * factor, y: point.y * factor });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const length = point => Math.hypot(point.x, point.y);
const lerp = (a, b, t) => add(a, scale(subtract(b, a), t));

function rotatePoint(point, center, angle) {
  if (!angle) return point;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  return {
    ...point,
    x: center.x + dx * c - dy * s,
    y: center.y + dx * s + dy * c,
  };
}

function normalizeColor(value, fallback) {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (/^#[0-9a-f]{3,8}$/i.test(trimmed)) return trimmed;
  if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(\s*,\s*(0|1|0?\.\d+))?\s*\)$/i.test(trimmed)) return trimmed;
  return fallback;
}

function isDarkColor(hex) {
  if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) return false;
  const rgb = Number.parseInt(hex.slice(1), 16);
  const lum = 0.299 * (rgb >> 16) + 0.587 * ((rgb >> 8) & 255) + 0.114 * (rgb & 255);
  return lum < 110;
}

function blankPage(paper = 'lines', paperColor = defaultPaperColor, lineColor = defaultLineColor) {
  return { paper, notebookRules: true, paperColor, lineColor, height: 3200, marks: [], bg: null };
}

function normalizeBg(bg) {
  if (!bg || typeof bg.src !== 'string') return null;
  const layers = Array.isArray(bg.layers)
    ? bg.layers.filter(l => l && typeof l.src === 'string').map(l => ({
      src: l.src,
      w: Number.isFinite(l.w) ? l.w : 0,
      h: Number.isFinite(l.h) ? l.h : 0,
    }))
    : null;
  const out = {
    src: bg.src,
    locked: Boolean(bg.locked),
    text: typeof bg.text === 'string' ? bg.text : '',
    bookmarks: Array.isArray(bg.bookmarks) ? bg.bookmarks.filter(Number.isInteger) : [],
    layers: layers && layers.length ? layers : undefined,
    x: Number.isFinite(bg.x) ? bg.x : 0,
    y: Number.isFinite(bg.y) ? bg.y : 0,
    scaleX: Number.isFinite(bg.scaleX) ? clamp(bg.scaleX, 0.15, 6) : (Number.isFinite(bg.scale) ? clamp(bg.scale, 0.15, 6) : 1),
    scaleY: Number.isFinite(bg.scaleY) ? clamp(bg.scaleY, 0.15, 8) : (Number.isFinite(bg.scale) ? clamp(bg.scale, 0.15, 8) : 1),
    w: Number.isFinite(bg.w) ? bg.w : 0,
    h: Number.isFinite(bg.h) ? bg.h : 0,
    gaps: Array.isArray(bg.gaps)
      ? bg.gaps.filter(g => Number.isFinite(g?.at) && Number.isFinite(g?.amount) && g.amount > 0)
        .map(g => ({ at: g.at, amount: g.amount }))
        .sort((a, b) => a.at - b.at)
      : [],
  };
  if (typeof bg.pdfId === 'string' && bg.pdfId) out.pdfId = bg.pdfId;
  if (Array.isArray(bg.pdfPages)) {
    out.pdfPages = bg.pdfPages.filter(n => Number.isInteger(n) && n >= 1);
  }
  return out;
}

function blankNote() {
  return { title: 'Ghi chú mới', pages: [blankPage()], pageIndex: 0 };
}

function sanitizeMarks(rawMarks) {
  if (!Array.isArray(rawMarks)) return [];
  return rawMarks.flatMap(mark => {
    if (mark?.type === 'image' && typeof mark.src === 'string') {
      return [{
        type: 'image',
        src: mark.src,
        x: Number.isFinite(mark.x) ? mark.x : 40,
        y: Number.isFinite(mark.y) ? mark.y : 40,
        w: Number.isFinite(mark.w) ? Math.max(16, mark.w) : 200,
        h: Number.isFinite(mark.h) ? Math.max(16, mark.h) : 150,
        rot: Number.isFinite(mark.rot) ? mark.rot : 0,
      }];
    }
    if (mark?.type === 'text' && typeof mark.text === 'string') {
      return [{
        type: 'text',
        text: mark.text,
        x: Number.isFinite(mark.x) ? mark.x : 40,
        y: Number.isFinite(mark.y) ? mark.y : 40,
        w: Number.isFinite(mark.w) ? Math.max(40, mark.w) : 240,
        h: Number.isFinite(mark.h) ? Math.max(24, mark.h) : 44,
        fontSize: Number.isFinite(mark.fontSize) ? clamp(mark.fontSize, 10, 96) : 20,
        color: typeof mark.color === 'string' ? mark.color : '#1e3a8a',
        bold: Boolean(mark.bold),
        italic: Boolean(mark.italic),
        rot: Number.isFinite(mark.rot) ? mark.rot : 0,
      }];
    }
    if (!brushKinds.has(mark?.type) && !shapeKinds.has(mark?.type)) return [];
    if (!Array.isArray(mark.pts)) return [];
    const points = mark.pts.filter(pt => Number.isFinite(pt?.x) && Number.isFinite(pt?.y));
    if (points.length === 0) return [];
    const fountain = mark.type === 'fountain' ||
      (mark.type === 'pen' && (mark.nib === 'fountain' || points.some(pt => Number.isFinite(pt.weight))));
    const sanitizePt = pt => (Number.isFinite(pt.p)
      ? { x: pt.x, y: pt.y, p: clamp(pt.p, 0.25, 1.6) }
      : { x: pt.x, y: pt.y });
    const storedPoints = fountain
      ? points.map(({ x, y, weight }) => ({
        x, y, weight: Number.isFinite(weight) ? clamp(weight, 0.1, 1) : 0.7,
      }))
      : shapeKinds.has(mark.type) || mark.smooth
        ? points.map(sanitizePt)
        : smoothPoints(points.map(sanitizePt), inkLerp);
    const normalized = {
      type: fountain ? 'fountain' : mark.type,
      color: typeof mark.color === 'string' ? mark.color : '#26364c',
      w: Number.isFinite(mark.w) ? clamp(mark.w, 0.2, 60) : 3,
      pts: storedPoints,
      smooth: true,
      dashed: Boolean(mark.dashed),
      phase: Number.isFinite(mark.phase) ? mark.phase : 0,
    };
    if (typeof mark.strokeStyle === 'string') normalized.strokeStyle = mark.strokeStyle;
    if (typeof mark.fill === 'string') normalized.fill = mark.fill;
    if (Number.isFinite(mark.rot) && mark.rot !== 0) normalized.rot = mark.rot;
    if (Array.isArray(mark.links) && spatialTypes.has(mark.type)) {
      const size = spatialGeometrySpec(normalized).vertices?.length || 0;
      const valid = ref => Number.isInteger(ref) ? ref>=0 && ref<size :
        Array.isArray(ref) && ref.length===3 && ref.every(n=>Number.isFinite(n) && n>=0 && n<=1);
      normalized.links = mark.links.slice(0,MAX_LINKS).filter(l => size && l && valid(l.a) && valid(l.b) &&
        JSON.stringify(l.a)!==JSON.stringify(l.b) && /^#[0-9a-f]{6}$/i.test(l.color)
      ).map(({a,b,color,dashed})=>({a,b,color,dashed:!!dashed}));
    }
    return [normalized];
  });
}

function normalizeNote(doc) {
  if (!doc || typeof doc !== 'object') return blankNote();
  if (Array.isArray(doc.marks) && !Array.isArray(doc.pages)) {
    return {
      title: typeof doc.title === 'string' ? doc.title : 'Ghi chú mới',
      pages: [{
        paper: paperKinds.has(doc.paper) ? doc.paper : 'lines',
        paperColor: normalizeColor(doc.paperColor, defaultPaperColor),
        lineColor: normalizeColor(doc.lineColor, defaultLineColor),
        height: Number.isFinite(doc.height) ? Math.max(600, doc.height) : 3200,
        marks: sanitizeMarks(doc.marks),
        bg: null,
      }],
      pageIndex: 0,
    };
  }
  const pages = Array.isArray(doc.pages) && doc.pages.length
    ? doc.pages.map(p => {
      // Refresh an empty sheet from an earlier version, never move the rules under existing ink.
      const emptyDefault = p?.notebookRules == null && p?.paper === 'lines' &&
        !p.bg && !p.marks?.length && p.paperColor === '#fdfdff' && p.lineColor === '#dce5ef';
      return {
        paper: paperKinds.has(p?.paper) ? p.paper : 'lines',
        notebookRules: p?.notebookRules === true || emptyDefault,
        paperColor: emptyDefault ? defaultPaperColor : normalizeColor(p?.paperColor, defaultPaperColor),
        lineColor: emptyDefault ? defaultLineColor : normalizeColor(p?.lineColor, defaultLineColor),
        height: Number.isFinite(p?.height) ? Math.max(600, p.height) : 3200,
        marks: sanitizeMarks(p?.marks),
        bg: normalizeBg(p?.bg),
        bookmark: Boolean(p?.bookmark),
      };
    })
    : [blankPage()];
  const pageIndex = clamp(Number.isInteger(doc.pageIndex) ? doc.pageIndex : 0, 0, pages.length - 1);
  return {
    title: typeof doc.title === 'string' ? doc.title : 'Ghi chú mới',
    pages,
    pageIndex,
  };
}

function uid(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function serializePages(pages) {
  return pages.map(p => ({
    ...p,
    marks: p.marks.map((mark) => mark.type === 'fountain'
      ? { ...mark, type: 'pen', nib: 'fountain' }
      : mark),
  }));
}

function defaultLibrary() {
  const nbId = uid('nb');
  const noteId = uid('note');
  const now = Date.now();
  return {
    version: 1,
    notebooks: [{ id: nbId, name: 'Sổ chính', createdAt: now }],
    notes: [{
      id: noteId,
      notebookId: nbId,
      title: 'Ghi chú mới',
      pages: [blankPage()],
      pageIndex: 0,
      updatedAt: now,
    }],
    activeNoteId: noteId,
    cameras: {},
  };
}

function sanitizeLibrary(raw) {
  if (!raw || raw.version !== 1 || !Array.isArray(raw.notebooks) || !Array.isArray(raw.notes)) return null;
  const notebooks = raw.notebooks
    .filter(nb => nb && typeof nb.id === 'string' && typeof nb.name === 'string')
    .map(nb => ({ id: nb.id, name: nb.name || 'Sổ tay', createdAt: Number(nb.createdAt) || Date.now() }));
  if (!notebooks.length) return null;
  const notebookIds = new Set(notebooks.map(nb => nb.id));
  const notes = [];
  const trash = [];
  const ids = new Set();
  for (const item of [...raw.notes, ...(Array.isArray(raw.trash) ? raw.trash : [])]) {
    if (!item || typeof item.id !== 'string' || !item.id || ids.has(item.id)) return null;
    ids.add(item.id);
    const normalized = normalizeNote(item);
    const notebookId = notebookIds.has(item.notebookId) ? item.notebookId : notebooks[0].id;
    const removed = !raw.notes.includes(item);
    const deletedAt = Number(item.deletedAt);
    (removed ? trash : notes).push({
      ...(removed ? { deletedAt: Number.isFinite(deletedAt) && deletedAt > 0 ? deletedAt : Date.now(), oldBook: item.oldBook } : {}),
      id: item.id,
      notebookId,
      title: normalized.title,
      pages: normalized.pages,
      pageIndex: normalized.pageIndex,
      updatedAt: Number(item.updatedAt) || Date.now(),
      favorite: Boolean(item.favorite),
      subject: typeof item.subject === 'string' ? item.subject : '',
      chapter: typeof item.chapter === 'string' ? item.chapter : '',
      tags: typeof item.tags === 'string' ? item.tags : '',
    });
  }
  if (!notes.length) {
    const noteId = uid('note');
    notes.push({
      id: noteId,
      notebookId: notebooks[0].id,
      title: 'Ghi chú mới',
      pages: [blankPage()],
      pageIndex: 0,
      updatedAt: Date.now(),
    });
  }
  let activeNoteId = typeof raw.activeNoteId === 'string' ? raw.activeNoteId : notes[0].id;
  if (!notes.some(n => n.id === activeNoteId)) activeNoteId = notes[0].id;
  const cameras = {};
  for (const [id, cam] of Object.entries(raw.cameras || {})) {
    if (ids.has(id) && [cam?.x, cam?.y, cam?.z].every(Number.isFinite)) {
      cameras[id] = { x: cam.x, y: cam.y, z: clamp(cam.z, 0.22, 5), viewport: cam.viewport,
        inset: Number.isFinite(cam.inset) ? clamp(cam.inset,0,300) : undefined };
    }
  }
  return { version: 1, notebooks, notes, trash, activeNoteId, cameras };
}

function loadLibrarySync() {
  try {
    const parsed = JSON.parse(localStorage.getItem(libraryKey));
    const ok = sanitizeLibrary(parsed);
    if (ok) return { lib: ok, fromStorage: true };
  } catch {
  }
  const legacy = loadNote();
  const lib = defaultLibrary();
  if (legacy?.note) {
    const note = lib.notes[0];
    lib.notes[0] = {
      ...note,
      title: legacy.note.title,
      pages: legacy.note.pages,
      pageIndex: legacy.note.pageIndex,
      updatedAt: Date.now(),
    };
    if (legacy.camera) lib.cameras[note.id] = legacy.camera;
    return { lib, fromStorage: true };
  }
  return { lib, fromStorage: false };
}

// Resolve storage before the first edit, PWA shortcut or external file import.
export async function openLibraryState() {
  try {
    const raw = await idbGetLibrary();
    if (raw) {
      const lib = sanitizeLibrary(raw);
      if (!lib) throw new Error('Không đọc được dữ liệu cũ.');
      return { lib, revision: raw.revision || 0, persisted: raw.splitNotes ? lib : null };
    }
    const { lib } = loadLibrarySync();
    const revision = await idbSetLibrary(lib, null, 0);
    return { lib, revision, persisted: lib };
  } catch (error) {
    if (error.name === 'VersionError') {
      const raw = await idbGetLibrary();
      const lib = sanitizeLibrary(raw);
      if (lib) return { lib, revision: raw.revision || 0, persisted: raw.splitNotes ? lib : null };
    }
    console.warn('Ink Study storage:', error);
    const { lib } = loadLibrarySync();
    return { lib, unavailable: true };
  }
}

function rectangle(a, b) {
  return {
    left: Math.min(a.x, b.x), right: Math.max(a.x, b.x),
    top: Math.min(a.y, b.y), bottom: Math.max(a.y, b.y),
  };
}

function inflate(rect, margin) {
  return {
    left: rect.left - margin, right: rect.right + margin,
    top: rect.top - margin, bottom: rect.bottom + margin,
  };
}

function overlaps(a, b) {
  return a.left <= b.right && a.right >= b.left && a.top <= b.bottom && a.bottom >= b.top;
}

function contains(rect, point) {
  return overlaps(rect, rectangle(point, point));
}

function distanceToSegment(point, start, end) {
  const delta = subtract(end, start);
  const t = clamp(dot(subtract(point, start), delta) / (dot(delta, delta) || 1), 0, 1);
  return length(subtract(point, lerp(start, end, t)));
}

function ruleWidth(mark) {
  if (mark.type === 'image' || mark.type === 'text') return 0;
  return mark.w * (mark.type === 'marker' ? 3 : mark.type === 'pencil' ? 0.85 : 1);
}

function dashPattern(mark) {
  return [Math.max(4, mark.w * 3), Math.max(3, mark.w * 2)];
}

function hiddenEdgeDashPattern(mark) {
  const w = Math.max(1.2, ruleWidth(mark));
  return [Math.max(7, w * 3.1), Math.max(5, w * 2.3)];
}

function inkLerp(a, b, t) {
  const point = lerp(a, b, t);
  if (a.weight !== undefined && b.weight !== undefined) {
    point.weight = a.weight + (b.weight - a.weight) * t;
  }
  if (a.p !== undefined && b.p !== undefined) {
    point.p = a.p + (b.p - a.p) * t;
  }
  return point;
}

function arrowHead(from, to, size = 14) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  return [
    {
      x: to.x - size * Math.cos(angle - Math.PI / 6),
      y: to.y - size * Math.sin(angle - Math.PI / 6),
    },
    to,
    {
      x: to.x - size * Math.cos(angle + Math.PI / 6),
      y: to.y - size * Math.sin(angle + Math.PI / 6),
    },
  ];
}

const MAX_LINKS = 96;
function spatialGeometrySpec(mark) {
  const start = mark.pts[0];
  const end = mark.pts.at(-1);
  if (!start || !end) return { silhouette: [], solidPolylines: [], dashedPolylines: [] };
  const left = Math.min(start.x, end.x);
  const right = Math.max(start.x, end.x);
  const top = Math.min(start.y, end.y);
  const bottom = Math.max(start.y, end.y);
  const w = right - left;
  const h = bottom - top;
  const center = { x: (left + right) / 2, y: (top + bottom) / 2 };
  const rx = w / 2;
  const ry = h / 2;
  const type = mark.type;

  if (type === 'cube') {
    const dx = w * 0.26;
    const dy = h * 0.20;
    const f1 = { x: left, y: top + dy };
    const f2 = { x: right - dx, y: top + dy };
    const f3 = { x: right - dx, y: bottom };
    const f4 = { x: left, y: bottom };
    const b1 = { x: left + dx, y: top };
    const b2 = { x: right, y: top };
    const b3 = { x: right, y: bottom - dy };
    const b4 = { x: left + dx, y: bottom - dy };
    return {
      vertices: [f1,f2,f3,f4,b1,b2,b3,b4],
      silhouette: [f1, b1, b2, b3, f3, f4, f1],
      solidPolylines: [
        [f1, f2, f3, f4, f1],
        [f1, b1, b2, b3, f3],
        [f2, b2],
      ],
      dashedPolylines: [
        [b1, b4, b3],
        [f4, b4],
      ],
    };
  }

  if (type === 'pyramid') {
    const apex = { x: center.x, y: top };
    const d = { x: left, y: bottom };
    const c = { x: left + w * 0.72, y: bottom };
    const b = { x: right, y: bottom - h * 0.24 };
    const a = { x: left + w * 0.28, y: bottom - h * 0.24 };
    return {
      vertices: [a,b,c,d,apex],
      silhouette: [apex, b, c, d, apex],
      solidPolylines: [
        [d, c, b, apex, d],
        [apex, c],
      ],
      dashedPolylines: [
        [d, a, b],
        [apex, a],
      ],
    };
  }

  if (type === 'tetrahedron') {
    const apex = { x: center.x, y: top };
    const a = { x: left, y: bottom - h * 0.14 };
    const b = { x: left + w * 0.42, y: bottom };
    const c = { x: right, y: bottom - h * 0.16 };
    return {
      silhouette: [apex, c, b, a, apex],
      vertices: [a,b,c,apex],
      solidPolylines: [
        [apex, a, b, c, apex],
        [apex, b],
      ],
      dashedPolylines: [
        [a, c],
      ],
    };
  }

  if (type === 'prism') {
    const a1 = { x: left, y: top + h * 0.14 };
    const b1 = { x: left + w * 0.42, y: top + h * 0.28 };
    const c1 = { x: right, y: top + h * 0.10 };
    const a2 = { x: left, y: bottom - h * 0.14 };
    const b2 = { x: left + w * 0.42, y: bottom };
    const c2 = { x: right, y: bottom - h * 0.18 };
    return {
      vertices: [a1,b1,c1,a2,b2,c2],
      silhouette: [a1, c1, c2, b2, a2, a1],
      solidPolylines: [
        [a1, b1, c1, a1],
        [a1, a2, b2, c2, c1],
        [b1, b2],
      ],
      dashedPolylines: [
        [a2, c2],
      ],
    };
  }

  if (type === 'cylinder') {
    const steps = clamp(Math.ceil(Math.PI * (rx + ry * 0.25) / 5), 24, 64);
    const ryCap = Math.min(ry * 0.24, Math.max(4, rx * 0.42));
    const topY = top + ryCap;
    const botY = bottom - ryCap;
    const topOval = [];
    const topBack = [];
    const botFront = [];
    const botBack = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * 2 * Math.PI;
      topOval.push({ x: center.x + Math.cos(t) * rx, y: topY + Math.sin(t) * ryCap });
    }
    for (let i = 0; i <= steps; i++) {
      const t = Math.PI + (i / steps) * Math.PI;
      topBack.push({ x: center.x + Math.cos(t) * rx, y: topY + Math.sin(t) * ryCap });
    }
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI;
      botFront.push({ x: center.x + Math.cos(t) * rx, y: botY + Math.sin(t) * ryCap });
    }
    for (let i = 0; i <= steps; i++) {
      const t = Math.PI + (i / steps) * Math.PI;
      botBack.push({ x: center.x + Math.cos(t) * rx, y: botY + Math.sin(t) * ryCap });
    }
    return {
      silhouette: [...topBack, ...botFront, topBack[0]],
      solidPolylines: [
        topOval,
        botFront,
        [{ x: left, y: topY }, { x: left, y: botY }],
        [{ x: right, y: topY }, { x: right, y: botY }],
      ],
      dashedPolylines: [
        botBack,
      ],
    };
  }

  if (type === 'cone') {
    const steps = clamp(Math.ceil(Math.PI * (rx + ry * 0.25) / 5), 24, 64);
    const ryCap = Math.min(ry * 0.24, Math.max(4, rx * 0.42));
    const botY = bottom - ryCap;
    const apex = { x: center.x, y: top };
    const botFront = [];
    const botBack = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI;
      botFront.push({ x: center.x + Math.cos(t) * rx, y: botY + Math.sin(t) * ryCap });
    }
    for (let i = 0; i <= steps; i++) {
      const t = Math.PI + (i / steps) * Math.PI;
      botBack.push({ x: center.x + Math.cos(t) * rx, y: botY + Math.sin(t) * ryCap });
    }
    return {
      silhouette: [apex, ...botFront, apex],
      solidPolylines: [
        [{ x: left, y: botY }, apex, { x: right, y: botY }],
        botFront,
      ],
      dashedPolylines: [
        botBack,
      ],
    };
  }

  if (type === 'sphere') {
    const steps = clamp(Math.ceil(Math.PI * (rx + ry) / 5), 28, 96);
    const outer = [];
    const eqFront = [];
    const eqBack = [];
    const eqRy = ry * 0.32;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * 2 * Math.PI;
      outer.push({ x: center.x + Math.cos(t) * rx, y: center.y + Math.sin(t) * ry });
    }
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI;
      eqFront.push({ x: center.x + Math.cos(t) * rx, y: center.y + Math.sin(t) * eqRy });
    }
    for (let i = 0; i <= steps; i++) {
      const t = Math.PI + (i / steps) * Math.PI;
      eqBack.push({ x: center.x + Math.cos(t) * rx, y: center.y + Math.sin(t) * eqRy });
    }
    return {
      silhouette: outer,
      solidPolylines: [outer, eqFront],
      dashedPolylines: [eqBack],
    };
  }

  return { silhouette: [], solidPolylines: [], dashedPolylines: [] };
}

function pointsForShape(mark) {
  const start = mark.pts[0];
  const end = mark.pts.at(-1);
  if (!start || !end) return [];
  const type = mark.type;
  if (type === 'line' || type === 'arrow' || type === 'double_arrow') {
    return [start, end];
  }
  if (spatialTypes.has(type)) {
    return spatialGeometrySpec(mark).silhouette;
  }
  let left = Math.min(start.x, end.x);
  let right = Math.max(start.x, end.x);
  let top = Math.min(start.y, end.y);
  let bottom = Math.max(start.y, end.y);
  if (type === 'square' || type === 'circle') {
    const side = Math.max(right - left, bottom - top);
    if (end.x < start.x) left = start.x - side;
    else right = start.x + side;
    if (end.y < start.y) top = start.y - side;
    else bottom = start.y + side;
  }
  const a = { x: left, y: top };
  const b = { x: right, y: top };
  const c = { x: right, y: bottom };
  const d = { x: left, y: bottom };
  const center = { x: (left + right) / 2, y: (top + bottom) / 2 };
  const rx = (right - left) / 2;
  const ry = (bottom - top) / 2;
  if (type === 'rect' || type === 'square') return [a, b, c, d, a];
  if (type === 'parallelogram') {
    const skew = (right - left) * 0.28;
    return [
      { x: left + skew, y: top },
      { x: right, y: top },
      { x: right - skew, y: bottom },
      { x: left, y: bottom },
      { x: left + skew, y: top },
    ];
  }
  if (type === 'triangle') return [{ x: center.x, y: top }, c, d, { x: center.x, y: top }];
  if (type === 'right_triangle') return [a, c, d, a];
  if (type === 'diamond') {
    return [
      { x: center.x, y: top },
      { x: right, y: center.y },
      { x: center.x, y: bottom },
      { x: left, y: center.y },
      { x: center.x, y: top },
    ];
  }

  const steps = clamp(Math.ceil(Math.PI * (rx + ry) / 5), 24, 160);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const theta = i / steps * 2 * Math.PI;
    return { x: center.x + Math.cos(theta) * rx, y: center.y + Math.sin(theta) * ry };
  });
}

function shapeCenter(mark) {
  const s = mark.pts[0];
  const e = mark.pts.at(-1);
  if (!s || !e) return { x: 0, y: 0 };
  if (mark.type === 'square' || mark.type === 'circle') {
    const w = Math.abs(e.x - s.x);
    const h = Math.abs(e.y - s.y);
    const side = Math.max(w, h);
    const left = e.x < s.x ? s.x - side : s.x;
    const top = e.y < s.y ? s.y - side : s.y;
    return { x: left + side / 2, y: top + side / 2 };
  }
  return { x: (s.x + e.x) / 2, y: (s.y + e.y) / 2 };
}

function traceSmooth(points, curve, line, interpolate = lerp) {
  let last = points[0];
  for (let index = 1; index < points.length - 1; index++) {
    const control = points[index];
    const end = interpolate(control, points[index + 1], 0.5);
    curve(last, control, end);
    last = end;
  }
  line(last, points.at(-1));
}

function smoothPoints(points, interpolate = lerp) {
  if (points.length < 3) return points.slice();
  const result = [points[0]];
  traceSmooth(
    points,
    (start, control, end) => {
      const deviation = distanceToSegment(control, start, end);
      const steps = clamp(Math.ceil(Math.sqrt(deviation / 0.18)), 1, 28);
      for (let step = 1; step <= steps; step++) {
        const t = step / steps;
        result.push(interpolate(
          interpolate(start, control, t),
          interpolate(control, end, t),
          t,
        ));
      }
    },
    (_, end) => result.push(end),
    interpolate,
  );
  return result;
}

function fountainPoints(samples, fast = false) {
  let prevWeight = 0.7;
  const n = samples.length;
  const weighted = samples.map((sample, index) => {
    const before = samples[Math.max(0, index - 1)];
    const after = samples[Math.min(n - 1, index + 1)];
    const direction = subtract(after, before);
    const span = length(direction);
    const across = span > pointEpsilon
      ? Math.min(1, Math.abs(0.5 * direction.x + 0.866 * direction.y) / span)
      : 0.7;
    const pressure = sample.pressure ?? 0.72;
    let rawWeight = (0.28 + 0.72 * across) * (0.45 + 0.55 * pressure);
    if (!fast && n >= 4) {
      if (index === 0) rawWeight *= 0.82;
      else if (index === n - 1) rawWeight *= 0.68;
      else if (index === n - 2) rawWeight *= 0.86;
    }
    const weight = index === 0 ? rawWeight : (prevWeight * 0.35 + rawWeight * 0.65);
    prevWeight = weight;
    return {
      x: sample.x,
      y: sample.y,
      weight,
    };
  });
  return fast ? weighted : smoothPoints(weighted, inkLerp);
}

function addInkDisk(path, point, radius) {
  path.moveTo(point.x + radius, point.y);
  path.arc(point.x, point.y, radius, 0, 2 * Math.PI);
  path.closePath();
}

function hasVariableStroke(mark) {
  return (mark.type === 'pen' || mark.type === 'pencil') &&
    !mark.dashed &&
    (!mark.strokeStyle || mark.strokeStyle === 'solid') &&
    mark.pts?.some(pt => Number.isFinite(pt.p));
}

function buildRibbonPath(points, radiusAt) {
  const path = new Path2D();
  if (!points?.length) return path;
  const clean = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const pt = points[i];
    if (i === points.length - 1 || length(subtract(pt, clean.at(-1))) >= 0.08) {
      clean.push(pt);
    }
  }
  const n = clean.length;
  if (n === 1) {
    addInkDisk(path, clean[0], Math.max(0.25, radiusAt(clean[0])));
    return path;
  }
  const rawNorm = new Array(n);
  const rad = new Array(n);
  let lastNorm = { x: 0, y: 1 };
  for (let i = 0; i < n; i++) {
    const prevPt = clean[Math.max(0, i - 1)];
    const nextPt = clean[Math.min(n - 1, i + 1)];
    const dx = nextPt.x - prevPt.x;
    const dy = nextPt.y - prevPt.y;
    const span = Math.hypot(dx, dy);
    const nVec = span > 1e-4 ? { x: -dy / span, y: dx / span } : lastNorm;
    lastNorm = nVec;
    rawNorm[i] = nVec;
    rad[i] = Math.max(0.25, radiusAt(clean[i]));
  }
  const left = new Array(n);
  const right = new Array(n);
  const norm = new Array(n);
  for (let i = 0; i < n; i++) {
    let nVec = rawNorm[i];
    if (i > 0 && i < n - 1) {
      const a = rawNorm[i - 1];
      const b = rawNorm[i + 1];
      if ((a.x * nVec.x + a.y * nVec.y) >= 0.35 && (b.x * nVec.x + b.y * nVec.y) >= 0.35) {
        const sx = a.x * 0.25 + nVec.x * 0.5 + b.x * 0.25;
        const sy = a.y * 0.25 + nVec.y * 0.5 + b.y * 0.25;
        const sl = Math.hypot(sx, sy);
        if (sl > 1e-4) nVec = { x: sx / sl, y: sy / sl };
      }
    }
    norm[i] = nVec;
    const r = rad[i];
    left[i] = { x: clean[i].x + nVec.x * r, y: clean[i].y + nVec.y * r };
    right[i] = { x: clean[i].x - nVec.x * r, y: clean[i].y - nVec.y * r };
  }
  path.moveTo(left[0].x, left[0].y);
  if (n === 2) {
    path.lineTo(left[1].x, left[1].y);
  } else {
    traceSmooth(left,
      (_, c, e) => path.quadraticCurveTo(c.x, c.y, e.x, e.y),
      (_, e) => path.lineTo(e.x, e.y));
  }
  const thetaEnd = Math.atan2(norm[n - 1].y, norm[n - 1].x);
  path.arc(clean[n - 1].x, clean[n - 1].y, rad[n - 1], thetaEnd, thetaEnd - Math.PI, true);
  if (n === 2) {
    path.lineTo(right[0].x, right[0].y);
  } else {
    const revRight = right.slice().reverse();
    traceSmooth(revRight,
      (_, c, e) => path.quadraticCurveTo(c.x, c.y, e.x, e.y),
      (_, e) => path.lineTo(e.x, e.y));
  }
  const thetaStart = Math.atan2(norm[0].y, norm[0].x);
  path.arc(clean[0].x, clean[0].y, rad[0], thetaStart - Math.PI, thetaStart, true);
  path.closePath();
  return path;
}

function variableStrokePath(points, mark, fast = false) {
  const smoothed = points.length >= 3 ? smoothPoints(points, inkLerp) : points;
  const baseR = ruleWidth(mark) / 2;
  return buildRibbonPath(smoothed, pt => baseR * (pt.p ?? 1));
}

function taperStrokeEnds(points) {
  const n = points.length;
  if (n < 4) return points;
  const out = points.map(pt => ({ ...pt }));
  out[0].p = clamp((out[0].p ?? 1) * 0.86, 0.62, 1.2);
  out[1].p = clamp((out[1].p ?? 1) * 0.94, 0.68, 1.2);
  out[n - 2].p = clamp((out[n - 2].p ?? 1) * 0.93, 0.66, 1.2);
  out[n - 1].p = clamp((out[n - 1].p ?? 1) * 0.80, 0.58, 1.2);
  return out;
}

function fountainPath(points, mark) {
  if (!mark.dashed) {
    return buildRibbonPath(points, point => mark.w * (point.weight ?? 0.7) / 2);
  }
  const path = new Path2D();
  const radius = (point) => mark.w * (point.weight ?? 0.7) / 2;
  if (points.length === 1) {
    addInkDisk(path, points[0], radius(points[0]));
    return path;
  }
  const [dash, gap] = dashPattern(mark);
  const cycle = dash + gap;
  const position = mark.phase || 0;
  let phase = ((position % cycle) + cycle) % cycle;

  for (let index = 1; index < points.length; index++) {
    const a = points[index - 1];
    const b = points[index];
    const delta = subtract(b, a);
    const span = length(delta);
    if (span < pointEpsilon) continue;
    const normal = { x: -delta.y / span, y: delta.x / span };
    let start = 0;
    while (start < span - pointEpsilon) {
      const painted = !mark.dashed || phase < dash - pointEpsilon;
      const remaining = painted ? dash - phase : cycle - phase;
      const end = mark.dashed ? Math.min(span, start + remaining) : span;
      if (painted) {
        const first = inkLerp(a, b, start / span);
        const last = inkLerp(a, b, end / span);
        const firstRadius = radius(first);
        const lastRadius = radius(last);
        path.moveTo(first.x + normal.x * firstRadius, first.y + normal.y * firstRadius);
        path.lineTo(first.x - normal.x * firstRadius, first.y - normal.y * firstRadius);
        path.lineTo(last.x - normal.x * lastRadius, last.y - normal.y * lastRadius);
        path.lineTo(last.x + normal.x * lastRadius, last.y + normal.y * lastRadius);
        path.closePath();
        addInkDisk(path, first, firstRadius);
        addInkDisk(path, last, lastRadius);
      }
      phase += end - start;
      if (phase >= cycle - pointEpsilon) phase = 0;
      start = end;
    }
  }
  return path;
}

function fountainPressure(event, fallback = 0.72, prevPt = null, prevTime = 0, worldPt = null, camZ = 1) {
  if (event.pointerType === 'pen' && event.pressure > 0) {
    return clamp(event.pressure, 0.18, 1);
  }
  if (prevPt && worldPt && prevTime) {
    const now = event.timeStamp || performance.now();
    const dt = Math.max(4, Math.min(64, now - prevTime));
    const speed = (length(subtract(worldPt, prevPt)) * camZ) / dt;
    const target = clamp(0.86 - speed * 0.16, 0.45, 0.92);
    return fallback * 0.68 + target * 0.32;
  }
  return fallback;
}

function dynamicSampleWeight(sample, world, prevPt, prevTime, toolType, camZ) {
  const prevP = prevPt?.p ?? 1;
  let speed = 0;
  if (prevPt && prevTime) {
    const dt = Math.max(4, Math.min(64, (sample.timeStamp || performance.now()) - prevTime));
    speed = (length(subtract(world, prevPt)) * camZ) / dt;
  }
  const velFactor = clamp(1.06 - speed * 0.11, 0.80, 1.10);
  let target = velFactor;
  if (sample.pointerType === 'pen' && sample.pressure > 0 && sample.pressure <= 1) {
    const pressureFactor = clamp(0.72 + sample.pressure * 0.48, 0.76, 1.18);
    target = pressureFactor * 0.7 + velFactor * 0.3;
  }
  const minW = toolType === 'pencil' ? 0.78 : 0.80;
  const maxW = toolType === 'pencil' ? 1.12 : 1.18;
  return prevPt ? clamp(prevP * 0.70 + target * 0.30, minW, maxW) : clamp(target, minW, maxW);
}

function brushAlpha(type) {
  if (type === 'marker') return 0.68;
  if (type === 'pencil') return 0.84;
  return 1;
}

function textFontSpec(mark) {
  const style = mark.italic ? 'italic ' : '';
  const weight = mark.bold ? '700 ' : '500 ';
  return `${style}${weight}${mark.fontSize || 20}px "Segoe UI", Inter, system-ui, sans-serif`;
}

function wrapTextLines(context, text, maxWidth) {
  const lines = [];
  const paragraphs = String(text || '').split(/\r?\n/);
  const limit = Math.max(24, maxWidth);
  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    const words = para.split(/(\s+)/);
    let current = '';
    for (const part of words) {
      const candidate = current + part;
      if (!current || context.measureText(candidate).width <= limit) {
        current = candidate;
      } else {
        if (current.trimEnd()) lines.push(current.trimEnd());
        const trimmed = part.trimStart();
        if (context.measureText(trimmed).width > limit) {
          let chunk = '';
          for (const ch of trimmed) {
            if (chunk && context.measureText(chunk + ch).width > limit) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = trimmed;
        }
      }
    }
    lines.push(current);
  }
  return lines.length ? lines : [''];
}

export function paintBrushPreview(canvas, mark) {
  const context = canvas.getContext('2d');
  context.setTransform(2, 0, 0, 2, 0, 0);
  const width = canvas.width / 2;
  const height = canvas.height / 2;
  context.clearRect(0, 0, width, height);
  const lineWidth = ruleWidth(mark);
  const inset = Math.max(22, lineWidth / 2 + 5);
  const amplitude = clamp((height - lineWidth) / 2 - 2, 0, 10);
  const points = Array.from({ length: 49 }, (_, index) => {
    const t = index / 48;
    const taper = 0.78 + 0.34 * Math.sin(t * Math.PI);
    return {
      x: inset + t * (width - 2 * inset),
      y: height / 2 - amplitude * Math.sin(t * 3 * Math.PI),
      p: taper,
    };
  });
  context.globalAlpha = brushAlpha(mark.type);
  if (mark.type === 'fountain') {
    context.fillStyle = mark.color;
    context.fill(fountainPath(fountainPoints(points), mark));
  } else if ((mark.type === 'pen' || mark.type === 'pencil') && !mark.dashed) {
    context.fillStyle = mark.color;
    context.fill(variableStrokePath(points, mark, true));
  } else {
    context.beginPath();
    context.lineWidth = lineWidth;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = mark.color;
    context.setLineDash(mark.dashed ? dashPattern(mark) : []);
    context.moveTo(points[0].x, points[0].y);
    for (const point of points.slice(1)) context.lineTo(point.x, point.y);
    context.stroke();
  }
  context.globalAlpha = 1;
}

export function parsePageSelection(spec, totalPages) {
  const raw = String(spec || '').trim().toLowerCase();
  if (!raw) return [];
  if (raw === 'all' || raw === 'tất cả') {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const picked = new Set();
  for (const token of raw.replace(/\s*[-–—]\s*/g, '-').split(/[,;\s]+/)) {
    if (!token) continue;
    const range = token.match(/^(\d+)\s*-\s*(\d+)$/);
    if (range) {
      let a = Number(range[1]);
      let b = Number(range[2]);
      if (a > b) [a, b] = [b, a];
      for (let p = Math.max(1, a); p <= Math.min(totalPages, b); p++) picked.add(p);
    } else if (/^\d+$/.test(token)) {
      const p = Number(token);
      if (p >= 1 && p <= totalPages) picked.add(p);
    }
  }
  return [...picked].sort((a, b) => a - b);
}

function loadNote() {
  try {
    const record = JSON.parse(localStorage.getItem(storageKey));
    if (!record?.doc) return null;
    const document = record.doc;
    const hasPages = Array.isArray(document.pages);
    const hasMarks = Array.isArray(document.marks);
    if (!hasPages && !hasMarks) return null;
    const camera = record.cam;
    const base = normalizeNote(document);
    return {
      note: base,
      camera: Number.isFinite(camera?.x) && Number.isFinite(camera?.y) && Number.isFinite(camera?.z)
        ? { x: camera.x, y: camera.y, z: clamp(camera.z, 0.22, 4) }
        : null,
    };
  } catch {
    return null;
  }
}

function segmentRangeInRect(start, delta, rect) {
  let from = 0;
  let to = 1;
  for (const [position, speed, minimum, maximum] of [
    [start.x, delta.x, rect.left, rect.right],
    [start.y, delta.y, rect.top, rect.bottom],
  ]) {
    if (Math.abs(speed) < pointEpsilon) {
      if (position < minimum || position > maximum) return null;
      continue;
    }
    const first = (minimum - position) / speed;
    const last = (maximum - position) / speed;
    from = Math.max(from, Math.min(first, last));
    to = Math.min(to, Math.max(first, last));
    if (to < from) return null;
  }
  return [from, to];
}

function segmentRangeInDisk(start, delta, center, radius) {
  const offset = subtract(start, center);
  const quadratic = dot(delta, delta);
  if (quadratic < pointEpsilon) {
    return dot(offset, offset) <= radius * radius ? [0, 1] : null;
  }
  const linear = 2 * dot(offset, delta);
  const constant = dot(offset, offset) - radius * radius;
  const discriminant = linear * linear - 4 * quadratic * constant;
  if (discriminant <= 0) return null;
  const signedRoot = Math.sqrt(discriminant) * (linear < 0 ? -1 : 1);
  const stable = -0.5 * (linear + signedRoot);
  const first = stable / quadratic;
  const second = constant / stable;
  const from = Math.max(0, Math.min(first, second));
  const to = Math.min(1, Math.max(first, second));
  return to > from ? [from, to] : null;
}

function segmentRangeInSweep(start, delta, sweep, radius) {
  const ranges = [segmentRangeInDisk(start, delta, sweep.start, radius)];
  if (sweep.span > pointEpsilon) {
    ranges.push(segmentRangeInDisk(start, delta, sweep.end, radius));
    const relative = subtract(start, sweep.start);
    const origin = { x: dot(relative, sweep.axis), y: dot(relative, sweep.normal) };
    const travel = { x: dot(delta, sweep.axis), y: dot(delta, sweep.normal) };
    ranges.push(segmentRangeInRect(origin, travel, {
      left: 0, right: sweep.span, top: -radius, bottom: radius,
    }));
  }
  const hits = ranges.filter(Boolean);
  if (!hits.length) return null;
  const from = Math.min(...hits.map(range => range[0]));
  const to = Math.max(...hits.map(range => range[1]));
  return to - from > pointEpsilon ? [from, to] : null;
}

function makeSweep(start, end) {
  const travel = subtract(end, start);
  const span = length(travel);
  const axis = span ? scale(travel, 1 / span) : { x: 0, y: 0 };
  return { start, end, span, axis, normal: { x: -axis.y, y: axis.x } };
}

export function createEditor(canvas, { initial, onChange = () => { }, onEditText = () => { }, onPalmAutoEnabled = () => { }, onHoldSnap = () => { }, onMessage = () => { } } = {}) {
  const ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
  const stage = canvas.parentElement;
  const liveCanvas = stage?.querySelector('#live-canvas') || null;
  const liveCtx = liveCanvas ? liveCanvas.getContext('2d') : null;
  let trashTimer, scheduledTrash;
  let library = initial.lib;
  let persisted = initial.persisted;
  let diskRevision = initial.revision;
  let saveQueue = Promise.resolve();
  let conflict = false;

  function activeEntry() {
    return library.notes.find(n => n.id === library.activeNoteId) || library.notes[0];
  }
  function noteFromEntry(entry) {
    return {
      title: entry.title,
      pages: entry.pages,
      pageIndex: entry.pageIndex,
    };
  }
  const entry0 = activeEntry();
  let noteId = entry0.id;
  let note = noteFromEntry(entry0);
  let camera = library.cameras?.[noteId] ?? { x: 0, y: 24, z: 1 };
  let placeInitialCamera = !library.cameras?.[noteId];
  const ribbon = document.querySelector('.ribbon');
  let pageTop = Math.round(ribbon?.getBoundingClientRect().bottom || 0);
  let tool = 'pen';
  let brush = { color: '#26364c', width: 3, dashed: false, strokeStyle: 'solid', shapeFill: null };
  let eraserSize = eraserSizes.initial;
  let palmRejection = false;
  let palmAutoPrompted = false;
  let holdSnapTimer = 0;
  let holdSnapAnchor = null;
  let selection = new Set();
  let undoStack = [];
  let redoStack = [];
  let gesture = null;
  let pointerGroup = new Map();
  let pinch = null;
  let lasers = [];
  let activeLaser = null;
  let editingTextMark = null;
  let width = 1;
  let height = 1;
  let pixelRatio = 1;
  let frame = 0;
  let saveTimer = 0;
  let cameraTimer = 0;
  let pendingSave = false;
  let saveRevision = 0;
  let saved = !initial.unavailable;
  let saveError = Boolean(initial.unavailable);
  let libraryDirty = true;
  let gapControls = [];
  let transformHandles = [];
  const geometry = new WeakMap();

  const sceneCache = document.createElement('canvas');
  const sceneCacheCtx = sceneCache.getContext('2d', { alpha: false }) || sceneCache.getContext('2d');
  let sceneCacheValid = false;
  let cachedCamera = { ...camera };
  let cachePadX = 0;
  let cachePadY = 0;
  let mainCanvasSynced = false;
  let sceneReflowTimer = 0;
  let canvasBox = { left: 0, top: 0, width: 1, height: 1 };

  function syncCanvasBox() {
    const box = canvas.getBoundingClientRect();
    if (box.width >= 1 && box.height >= 1) canvasBox = box;
    return canvasBox;
  }

  // High-DPI PDF deep zoom caches & outline cache
  const pdfDocCache = new Map();
  const pdfOutlineCache = new Map();
  const hiResPdfCache = new Map(); // key: `${pdfId}:${layerIdx}:${mul}` -> HTMLCanvasElement
  const hiResPending = new Set();
  const hiResQueue = [];
  let hiResRunning = false;

  function invalidateScene() {
    sceneCacheValid = false;
    mainCanvasSynced = false;
  }

  function page() {
    return note.pages[note.pageIndex];
  }

  function withPage(mutator) {
    const pages = note.pages.map((p, i) => i === note.pageIndex ? mutator(p) : p);
    return { ...note, pages };
  }

  function sortedGaps(bg = page()?.bg) {
    if (!bg?.gaps?.length) return [];
    return [...bg.gaps].filter(g => g.amount > 0).sort((a, b) => a.at - b.at);
  }

  // PDF sheets share one continuous canvas. Count them without rebuilding thumbnails.
  function activePdfLayer(bg) {
    return pdfLayerAt(bg, (pageTop + Math.min(32, (height-pageTop)*.25) - camera.y) / camera.z);
  }

  function pdfLayerAt(bg, anchor) {
    if (!bg?.layers?.length) return -1;
    const gaps = bg.gaps?.length ? sortedGaps(bg) : [];
    let y = bg.y || 0, gap = 0, source = 0;
    for (let i = 0; i < bg.layers.length; i++) {
      source += bg.layers[i].h * (bg.scaleY || 1);
      while (gap < gaps.length && gaps[gap].at < source) y += gaps[gap++].amount;
      if (y + source > anchor) return i;
    }
    return bg.layers.length - 1;
  }

  function readingPosition() {
    let sheetCount = 0, sheetIndex = 0;
    for (const [i,p] of note.pages.entries()) {
      const count = p.bg?.layers?.length || 1;
      if (i < note.pageIndex) sheetIndex += count;
      sheetCount += count;
    }
    sheetIndex += Math.max(0, activePdfLayer(page().bg));
    return { sheetIndex, sheetCount, groupSize: page().bg?.layers?.length || 1 };
  }

  function getState(includeLibrary = libraryDirty) {
    const p = page();
    const entry = library.notes.find(n => n.id === noteId);
    const out = {
      title: note.title,
      paper: p.paper,
      paperColor: p.paperColor || defaultPaperColor,
      lineColor: p.lineColor || defaultLineColor,
      zoom: camera.z,
      pageIndex: note.pageIndex,
      pageCount: note.pages.length,
      canUndo: Boolean(undoStack.length),
      canRedo: Boolean(redoStack.length),
      selectedCount: selection.size,
      palmRejection,
      saved,
      saveError,
      conflict,
      ...readingPosition(),
      hasBackground: Boolean(p.bg),
      hasPdf: note.pages.some(pg => Boolean(pg.bg)),
      bgScaleY: p.bg?.scaleY || 1,
      gaps: sortedGaps(p.bg).map((g, index) => ({
        index,
        at: g.at,
        amount: Math.round(g.amount),
        visualY: p.bg ? Math.round(visualYFromSource(p.bg, g.at)) : 0,
      })),
      noteId,
      notebookId: entry?.notebookId || library.notebooks[0]?.id,
    };
    if (includeLibrary) {
      libraryDirty = false;
      out.library = {
        trash: (library.trash || []).map(n => ({ id: n.id, title: n.title, deletedAt: n.deletedAt })),
        notebooks: library.notebooks.map(nb => ({ id: nb.id, name: nb.name })),
        notes: library.notes
          .map(n => ({
            id: n.id,
            notebookId: n.notebookId,
            title: n.id === noteId ? note.title : n.title,
            updatedAt: n.updatedAt,
            pageCount: n.id === noteId ? note.pages.length : (n.pages?.length || 1),
            active: n.id === noteId,
          }))
          .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)),
      };
    }
    return out;
  }

  function notify(includeLibrary = libraryDirty) {
    onChange(getState(includeLibrary));
  }

  function writeLibraryAsync(snapshot) {
    if (snapshot.trash !== scheduledTrash) scheduleTrashCheck();
    const ticket = ++saveRevision;
    saved = false;
    const keep = new Set();
    for (const h of [...undoStack, ...redoStack]) {
      for (const pg of h.pages) if (pg.bg?.pdfId) keep.add(pg.bg.pdfId);
    }
    saveQueue = saveQueue.then(async () => {
      if (conflict || initial.unavailable) return false;
      try {
        diskRevision = await idbSetLibrary(snapshot, persisted, diskRevision, keep);
        persisted = snapshot;
        return true;
      } catch (err) {
        conflict = err.name === 'VersionError';
        console.warn('Ink Study save:', err);
        return false;
      }
    });
    saveQueue.then(ok => {
      if (ticket !== saveRevision) return;
      saved = ok && !pendingSave;
      saveError = !ok;
      notify();
    });
    return saveQueue;
  }

  window.addEventListener('beforeunload', event => {
    if (pendingSave) persist();
    if (saveError || !saved) {
      event.preventDefault();
      event.returnValue = true;
    }
  });

  function persistCameraOnly() {
    clearTimeout(cameraTimer);
    cameraTimer = 0;
    if (pendingSave) return;
    library = {
      ...library,
      cameras: { ...library.cameras, [noteId]: { ...camera, viewport: width, inset: pageTop } },
      activeNoteId: noteId,
    };
    writeLibraryAsync(library);
  }

  function persist() {
    clearTimeout(saveTimer);
    if (!pendingSave) {
      if (cameraTimer) persistCameraOnly();
      return;
    }
    clearTimeout(cameraTimer);
    cameraTimer = 0;
    pendingSave = false;
    const pages = note.pages;
    const snapshot = {
      ...library,
      cameras: { ...library.cameras, [noteId]: { ...camera, viewport: width, inset: pageTop } },
      activeNoteId: noteId,
      notes: library.notes.map(n => n.id === noteId ? {
        ...n,
        title: note.title,
        pages,
        pageIndex: note.pageIndex,
        updatedAt: Date.now(),
      } : n),
    };
    library = snapshot;
    libraryDirty = true;
    writeLibraryAsync(snapshot);
  }

  function changed({ save = false, scene = true, lib = false } = {}) {
    if (scene) invalidateScene();
    if (lib) libraryDirty = true;
    if (save) {
      clearTimeout(saveTimer);
      saved = false;
      pendingSave = true;
      saveTimer = setTimeout(persist, 180);
    }
    notify();
    requestDraw();
  }

  function pushHistory() {
    undoStack.push(note);
    if (undoStack.length > 45) undoStack.shift();
    redoStack = [];
  }

  function commit(next) {
    if (next === note) return;
    pushHistory();
    note = next;
    extendPaper();
    changed({ save: true, scene: true, lib: true });
  }

  function restore(history, opposite) {
    if (!history.length) return;
    cancelInteraction();
    opposite.push(note);
    note = { ...history.pop(), title: note.title };
    selection = new Set();
    extendPaper();
    changed({ save: true, scene: true, lib: true });
  }

  function extendPaper(bottom = 0) {
    const p = page();
    const needed = Math.max(bottom, (height - camera.y) / camera.z + 280);
    if (needed > p.height) {
      note = withPage(pg => ({ ...pg, height: Math.ceil(needed / 1000) * 1000 }));
      invalidateScene();
    }
  }

  function viewForScreen(stored) {
    const view = fittedCamera();
    if (!stored) return view;
    // The saved Y coordinate includes the toolbar. Preserve the first visible point
    // on the page across devices, and recognize the old centered 900px layout.
    const legacy = !Number.isFinite(stored.inset);
    const oldInset = legacy ? (page().bg ? 44 : 24) : clamp(stored.inset, 0, 300);
    const top = Math.max(0, (oldInset - stored.y) / stored.z);
    const oldZoom = Math.min(1, (width - (width < 600 ? 16 : 56)) / paperWidth);
    const oldFit = legacy && !page().bg && Math.abs(stored.z - oldZoom) < .001 &&
      Math.abs(stored.x - (width - paperWidth * oldZoom)/2) < 1;
    if (!oldFit && (!stored.viewport || Math.abs(stored.viewport-width)<=1) &&
        stored.x <= width/2 && stored.x + paperWidth*stored.z >= width/2) {
      view.x = stored.x;
      view.z = stored.z;
    }
    view.y = pageTop - top * view.z;
    return view;
  }

  function resize() {
    const box = syncCanvasBox();
    if (box.width < 1 || box.height < 1) return;
    const previousWidth = width;
    const previousTop = pageTop;
    pageTop = Math.round(ribbon?.getBoundingClientRect().bottom || 0);
    width = box.width;
    height = box.height;
    pixelRatio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    if (liveCanvas) {
      liveCanvas.width = canvas.width;
      liveCanvas.height = canvas.height;
    }
    cachePadX = Math.min(Math.round(width * 0.3), 240);
    cachePadY = Math.min(Math.round(height * 0.55), 480);
    sceneCache.width = Math.round((width + cachePadX * 2) * pixelRatio);
    sceneCache.height = Math.round((height + cachePadY * 2) * pixelRatio);
    invalidateScene();
    if (previousWidth === 1) {
      camera = viewForScreen(placeInitialCamera ? null : camera);
      placeInitialCamera = false;
    } else if (placeInitialCamera || Math.abs(previousWidth - width) > 1 ||
        (camera.viewport && Math.abs(camera.viewport - width) > 1) ||
        camera.x > width * 0.5 || camera.x + paperWidth * camera.z < width * 0.5) {
      const top = placeInitialCamera ? 0 : Math.max(0, (previousTop-camera.y)/camera.z);
      camera = fittedCamera();
      if (top) camera.y = pageTop - top * camera.z;
      placeInitialCamera = false;
    } else if (pageTop !== previousTop) {
      camera.y += pageTop - previousTop;
    }
    extendPaper();
    requestDraw();
    queueMicrotask(() => notify());
  }

  function requestDraw() {
    if (!frame) frame = requestAnimationFrame(now => {
      frame = 0;
      scrollSelectionAtEdge(now);
      draw(ctx, now);
    });
  }

  function local(event) {
    const box = canvasBox.width >= 1 ? canvasBox : syncCanvasBox();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  function screenFromWorld(pt) {
    const box = canvasBox.width >= 1 ? canvasBox : syncCanvasBox();
    return {
      x: box.left + pt.x * camera.z + camera.x,
      y: box.top + pt.y * camera.z + camera.y,
    };
  }

  function model(point) {
    return { x: (point.x - camera.x) / camera.z, y: (point.y - camera.y) / camera.z };
  }

  function paperPoint(point) {
    return { x: clamp(point.x, 0, paperWidth), y: Math.max(0, point.y) };
  }

  function setCamera(next, notifyNow = true, fast = false) {
    const previousLayer = page().bg ? activePdfLayer(page().bg) : -1;
    camera = {
      x: clamp(next.x, -paperWidth * next.z + 36, Math.max(36, width - 36)),
      y: Math.min(pageTop, next.y),
      z: next.z,
    };
    if (fast && sceneCacheValid) {
      mainCanvasSynced = false;
      const zoomed = Math.abs(camera.z - cachedCamera.z) > 1e-4;
      if (zoomed) {
        clearTimeout(sceneReflowTimer);
        sceneReflowTimer = setTimeout(() => {
          sceneReflowTimer = 0;
          if (Math.abs(camera.z - cachedCamera.z) > 1e-4) {
            invalidateScene();
            requestDraw();
          }
          notify(false);
        }, 85);
      }
    } else {
      clearTimeout(sceneReflowTimer);
      sceneReflowTimer = 0;
      invalidateScene();
    }
    extendPaper();
    clearTimeout(cameraTimer);
    cameraTimer = setTimeout(persistCameraOnly, 600);
    if (notifyNow || (page().bg && activePdfLayer(page().bg) !== previousLayer)) notify(false);
    requestDraw();
  }

  function fittedCamera() {
    // Fit notebook paper edge to edge. PDFs keep their original scale and gutters.
    const margin = page().bg ? (width < 600 ? 16 : 56) : 0;
    const zoom = clamp((width - margin) / paperWidth, 0.22, page().bg ? 1 : 4);
    return { x: (width - paperWidth * zoom) / 2, y: pageTop, z: zoom };
  }

  function zoomAt(factor, point, fast = false) {
    const world = model(point);
    const zoom = clamp(camera.z * factor, 0.22, 5);
    setCamera({ x: point.x - world.x * zoom, y: point.y - world.y * zoom, z: zoom }, !fast, fast);
  }

  function markGeometry(mark) {
    let result = geometry.get(mark);
    if (result) return result;
    if (mark.type === 'image' || mark.type === 'text') {
      const center = { x: mark.x + mark.w / 2, y: mark.y + mark.h / 2 };
      const rot = mark.rot || 0;
      const corners = [
        rotatePoint({ x: mark.x, y: mark.y }, center, rot),
        rotatePoint({ x: mark.x + mark.w, y: mark.y }, center, rot),
        rotatePoint({ x: mark.x + mark.w, y: mark.y + mark.h }, center, rot),
        rotatePoint({ x: mark.x, y: mark.y + mark.h }, center, rot),
      ];
      let bounds = rectangle(corners[0], corners[0]);
      for (const c of corners.slice(1)) {
        bounds.left = Math.min(bounds.left, c.x);
        bounds.right = Math.max(bounds.right, c.x);
        bounds.top = Math.min(bounds.top, c.y);
        bounds.bottom = Math.max(bounds.bottom, c.y);
      }
      result = { points: [...corners, corners[0]], bounds, path: null, box: true };
      geometry.set(mark, result);
      return result;
    }
    const rawPoints = shapeKinds.has(mark.type) ? pointsForShape(mark) : mark.pts;
    if (!rawPoints.length) {
      result = { points: [], bounds: { left: 0, right: 0, top: 0, bottom: 0 }, path: new Path2D() };
      geometry.set(mark, result);
      return result;
    }
    const rot = shapeKinds.has(mark.type) ? (mark.rot || 0) : 0;
    const center = rot ? shapeCenter(mark) : null;
    const points = rot ? rawPoints.map(pt => rotatePoint(pt, center, rot)) : rawPoints;

    const bounds = rectangle(points[0], points[0]);
    const fountain = mark.type === 'fountain';
    const isShape = shapeKinds.has(mark.type);
    const variable = !isShape && hasVariableStroke(mark);
    const path = fountain
      ? fountainPath(points, mark)
      : variable
        ? variableStrokePath(points, mark, false)
        : new Path2D();
    for (const point of points.slice(1)) {
      bounds.left = Math.min(bounds.left, point.x);
      bounds.right = Math.max(bounds.right, point.x);
      bounds.top = Math.min(bounds.top, point.y);
      bounds.bottom = Math.max(bounds.bottom, point.y);
    }
    if (!fountain && !variable) {
      path.moveTo(points[0].x, points[0].y);
      if (points.length === 1) {
        path.lineTo(points[0].x + 0.01, points[0].y);
      } else if (isShape) {
        for (const point of points.slice(1)) path.lineTo(point.x, point.y);
      } else {
        traceSmooth(points,
          (_, control, end) => path.quadraticCurveTo(control.x, control.y, end.x, end.y),
          (_, end) => path.lineTo(end.x, end.y),
        );
      }
    }
    const hitPoints = (!fountain && !isShape && points.length >= 3) ? smoothPoints(points, inkLerp) : points;
    const pressure = variable ? points.reduce((max, point) => Math.max(max, point.p ?? 1), 1) : 1;
    result = { points: hitPoints, bounds: inflate(bounds, ruleWidth(mark) * pressure / 2), path };
    geometry.set(mark, result);
    return result;
  }

  function contentHeight(bg) {
    const scaleY = bg.scaleY || 1;
    if (Array.isArray(bg.layers) && bg.layers.length) {
      return bg.layers.reduce((s, l) => s + (l.h || 0) * scaleY, 0);
    }
    return (bg.h || 1) * scaleY;
  }

  function rememberPdf(id, doc) {
    pdfDocCache.set(id, doc);
    if (pdfDocCache.size > 4) {
      const oldest = pdfDocCache.keys().next().value;
      pdfDocCache.get(oldest)?.cleanup().catch(() => {});
      pdfDocCache.delete(oldest);
      pdfOutlineCache.delete(oldest);
    }
  }

  async function getPdfDocById(pdfId) {
    if (!pdfId) return null;
    if (pdfDocCache.has(pdfId)) return pdfDocCache.get(pdfId);
    const buffer = await idbLoadPdf(pdfId);
    if (!buffer) return null;
    const pdfjs = await loadPdfjs();
    const doc = await pdfjs.getDocument(pdfOptions(buffer)).promise;
    rememberPdf(pdfId, doc);
    return doc;
  }

  async function loadPdfOutline(pdfId) {
    if (!pdfId) return [];
    if (pdfOutlineCache.has(pdfId)) return pdfOutlineCache.get(pdfId);
    try {
      const doc = await getPdfDocById(pdfId);
      if (!doc) return [];
      const raw = await doc.getOutline().catch(() => null);
      if (!Array.isArray(raw) || !raw.length) {
        pdfOutlineCache.set(pdfId, []);
        return [];
      }
      const items = [];
      async function walk(list, level) {
        for (const node of list) {
          if (items.length >= 120) return;
          let pageNumber = null;
          try {
            let dest = node.dest;
            if (typeof dest === 'string') dest = await doc.getDestination(dest);
            if (Array.isArray(dest) && dest[0]) {
              const idx = await doc.getPageIndex(dest[0]);
              if (Number.isInteger(idx)) pageNumber = idx + 1;
            }
          } catch {
            // Skip unresolvable outline destination
          }
          if (node.title) {
            items.push({ title: String(node.title).trim(), level, pageNumber });
          }
          if (Array.isArray(node.items) && node.items.length) {
            await walk(node.items, Math.min(3, level + 1));
          }
        }
      }
      await walk(raw, 0);
      pdfOutlineCache.set(pdfId, items);
      notify(false);
      return items;
    } catch {
      return [];
    }
  }

  function getBestHiResCanvas(pdfId, layerIdx, targetMul) {
    const exact = hiResPdfCache.get(`${pdfId}:${layerIdx}:${targetMul}`);
    if (exact) return { canvas: exact, exact: true };
    const prefix = `${pdfId}:${layerIdx}:`;
    let best = null;
    let bestMul = 0;
    for (const [k, c] of hiResPdfCache.entries()) {
      if (!k.startsWith(prefix)) continue;
      const m = Number(k.slice(prefix.length)) || 0;
      if (m > bestMul) {
        bestMul = m;
        best = c;
      }
    }
    return { canvas: best, exact: false };
  }

  function pumpHiResQueue() {
    if (hiResRunning || !hiResQueue.length) return;
    hiResRunning = true;
    (async () => {
      try {
        while (hiResQueue.length) {
          const job = hiResQueue.pop(); // LIFO: prioritize the most recently viewed PDF page
          hiResPending.delete(job.key);
          if (hiResPdfCache.has(job.key)) continue;
          try {
            const doc = await getPdfDocById(job.pdfId);
            if (!doc) continue;
            const pdfPage = await doc.getPage(job.pageNumber);
            const unscaled = pdfPage.getViewport({ scale: 1 });
            const pdfScale = (job.maxWidth || (paperWidth - 40)) / unscaled.width;
            const rawViewport = pdfPage.getViewport({ scale: pdfScale * job.targetMul });
            const cap = 3200;
            const shrink = Math.min(1, cap / Math.max(1, rawViewport.width), cap / Math.max(1, rawViewport.height));
            const viewport = shrink < 1
              ? pdfPage.getViewport({ scale: pdfScale * job.targetMul * shrink })
              : rawViewport;
            const outCanvas = document.createElement('canvas');
            outCanvas.width = Math.max(1, Math.floor(viewport.width));
            outCanvas.height = Math.max(1, Math.floor(viewport.height));
            const c = outCanvas.getContext('2d', { alpha: false });
            await pdfPage.render({ canvasContext: c, viewport }).promise;
            hiResPdfCache.set(job.key, outCanvas);
            if (hiResPdfCache.size > 12) {
              const oldest = hiResPdfCache.keys().next().value;
              hiResPdfCache.delete(oldest);
            }
            invalidateScene();
            requestDraw();
          } catch {
            // Keep base image on transient error
          }
        }
      } finally {
        hiResRunning = false;
      }
    })();
  }

  function scheduleHiResLayer(pdfId, pageNumber, layerIdx, targetMul, maxWidth) {
    const key = `${pdfId}:${layerIdx}:${targetMul}`;
    if (hiResPdfCache.has(key) || hiResPending.has(key)) return;
    hiResPending.add(key);
    hiResQueue.push({ key, pdfId, pageNumber, layerIdx, targetMul, maxWidth });
    if (hiResQueue.length > 8) {
      const dropped = hiResQueue.shift();
      hiResPending.delete(dropped.key);
    }
    pumpHiResQueue();
  }

  function paintBackground(context, bg, view, renderScale = camera.z * pixelRatio) {
    const scaleX = bg.scaleX || 1;
    const scaleY = bg.scaleY || 1;
    const gaps = sortedGaps(bg);
    const x = bg.x || 0;
    const viewTop = view ? view.top - 40 : -Infinity;
    const viewBottom = view ? view.bottom + 40 : Infinity;
    const effScale = renderScale * scaleX;
    const needHiRes = Boolean(bg.pdfId && effScale > 1.2);
    const targetMul = !needHiRes ? 1.2 : effScale <= 2.1 ? 2 : effScale <= 3.3 ? 3 : 4.5;

    if (Array.isArray(bg.layers) && bg.layers.length) {
      let dest = bg.y || 0;
      let contentY = 0;
      let gapIdx = 0;
      context.save();
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      for (let layerIdx = 0; layerIdx < bg.layers.length; layerIdx++) {
        const layer = bg.layers[layerIdx];
        const layerH = (layer.h || 0) * scaleY;
        if (dest > viewBottom) break;
        if (dest + layerH < viewTop && (gapIdx >= gaps.length || gaps[gapIdx].at > contentY + layerH)) {
          dest += layerH;
          contentY += layerH;
          continue;
        }
        const baseImg = getImage(layer.src);
        const layerStart = contentY;
        const layerEnd = contentY + layerH;
        const baseReady = baseImg.complete && baseImg.naturalWidth;
        if (!baseReady) baseImg.onload = () => { invalidateScene(); requestDraw(); };

        const hiMatch = needHiRes ? getBestHiResCanvas(bg.pdfId, bg.pdfPages?.[layerIdx] ?? (layerIdx + 1), targetMul) : { canvas: null, exact: false };
        const hiCanvas = hiMatch.canvas;
        const drawSource = hiCanvas || baseImg;
        const srcW = hiCanvas ? hiCanvas.width : baseImg.naturalWidth;
        const srcH = hiCanvas ? hiCanvas.height : baseImg.naturalHeight;
        const ready = Boolean(hiCanvas || baseReady);
        const fullW = ready ? (layer.w || srcW) * scaleX : 0;

        let srcInLayer = 0;
        let layerVisible = false;
        while (gapIdx < gaps.length && gaps[gapIdx].at <= layerEnd + 0.5) {
          const gap = gaps[gapIdx];
          if (gap.at < layerStart - 0.5) { gapIdx++; continue; }
          const cutInLayer = clamp(gap.at - layerStart, 0, layerH);
          if (cutInLayer > srcInLayer + 0.5) {
            const slice = cutInLayer - srcInLayer;
            if (ready && dest + slice >= viewTop && dest <= viewBottom) {
              layerVisible = true;
              context.drawImage(
                drawSource,
                0, (srcInLayer / Math.max(layerH, 1)) * srcH,
                srcW, (slice / Math.max(layerH, 1)) * srcH,
                x, dest, fullW, slice,
              );
            }
            dest += slice;
          }
          dest += gap.amount;
          srcInLayer = cutInLayer;
          gapIdx++;
        }
        if (layerH > srcInLayer + 0.5) {
          const slice = layerH - srcInLayer;
          if (ready && dest + slice >= viewTop && dest <= viewBottom) {
            layerVisible = true;
            context.drawImage(
              drawSource,
              0, (srcInLayer / Math.max(layerH, 1)) * srcH,
              srcW, (slice / Math.max(layerH, 1)) * srcH,
              x, dest, fullW, slice,
            );
          }
          dest += slice;
        }
        if (needHiRes && !hiMatch.exact && layerVisible && !view?.exporting) {
          const pdfPageNum = bg.pdfPages?.[layerIdx] ?? (layerIdx + 1);
          scheduleHiResLayer(bg.pdfId, pdfPageNum, pdfPageNum, targetMul, layer.w);
        }
        contentY = layerEnd;
      }
      context.restore();
      return dest;
    }

    const img = getImage(bg.src);
    if (!(img.complete && img.naturalWidth)) {
      img.onload = () => { invalidateScene(); requestDraw(); };
      return 0;
    }
    const fullW = (bg.w || img.naturalWidth) * scaleX;
    const fullH = (bg.h || img.naturalHeight) * scaleY;
    let src = 0;
    let dest = bg.y || 0;
    context.save();
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    for (const gap of gaps) {
      const cut = clamp(gap.at, 0, fullH);
      if (cut > src + 0.5) {
        const slice = cut - src;
        if (dest + slice >= viewTop && dest <= viewBottom) {
          context.drawImage(
            img,
            0, (src / fullH) * img.naturalHeight,
            img.naturalWidth, (slice / fullH) * img.naturalHeight,
            x, dest, fullW, slice,
          );
        }
        dest += slice;
      }
      dest += gap.amount;
      src = cut;
    }
    if (fullH > src + 0.5) {
      const slice = fullH - src;
      if (dest + slice >= viewTop && dest <= viewBottom) {
        context.drawImage(
          img,
          0, (src / fullH) * img.naturalHeight,
          img.naturalWidth, (slice / fullH) * img.naturalHeight,
          x, dest, fullW, slice,
        );
      }
      dest += slice;
    }
    context.restore();
    return dest;
  }

  function sourceYFromVisual(bg, visualY) {
    const fullH = contentHeight(bg);
    const gaps = sortedGaps(bg);
    let src = 0;
    let dest = bg.y || 0;
    for (const gap of gaps) {
      const cut = clamp(gap.at, 0, fullH);
      if (cut > src) {
        const slice = cut - src;
        if (visualY <= dest + slice) return clamp(src + (visualY - dest), 0, fullH);
        dest += slice;
      }
      if (visualY <= dest + gap.amount) return cut;
      dest += gap.amount;
      src = cut;
    }
    return clamp(src + (visualY - dest), 0, fullH);
  }

  function visualYFromSource(bg, sourceY) {
    const fullH = contentHeight(bg);
    const gaps = sortedGaps(bg);
    let src = 0;
    let dest = bg.y || 0;
    const target = clamp(sourceY, 0, fullH);
    for (const gap of gaps) {
      const cut = clamp(gap.at, 0, fullH);
      if (target <= cut) return dest + (target - src);
      dest += (cut - src) + gap.amount;
      src = cut;
    }
    return dest + (target - src);
  }

  function paintPageSurface(context, pg, view, renderScale = camera.z * pixelRatio) {
    const paperColor = pg.paperColor || defaultPaperColor;
    const lineColor = pg.lineColor || defaultLineColor;
    context.fillStyle = paperColor;
    context.fillRect(0, 0, paperWidth, pg.height);
    if (pg.bg?.src) {
      paintBackground(context, pg.bg, view, renderScale);
    }
    if (pg.paper === 'blank') return;

    const notebook = pg.paper === 'lines' && pg.notebookRules;
    const step = notebook ? 27 : 28;
    const start = Math.max(0, Math.floor(view.top / step) * step);
    const end = Math.min(pg.height, view.bottom + step);
    context.fillStyle = lineColor;
    context.strokeStyle = lineColor;
    context.lineWidth = Math.max(0.9, 0.85 / Math.max(0.25, renderScale));
    context.beginPath();
    if (pg.paper === 'grid') {
      for (let x = 0; x <= paperWidth; x += step) {
        context.moveTo(x, start);
        context.lineTo(x, end);
      }
    }
    if (pg.paper === 'lines' || pg.paper === 'grid') {
      const first = notebook ? 38 + Math.max(0, Math.floor((view.top-38)/step))*step : start;
      for (let y = first; y <= end; y += step) {
        context.moveTo(0, y);
        context.lineTo(paperWidth, y);
      }
      context.stroke();
    }
    if (pg.paper === 'lines') {
      const isDefault = paperColor.toLowerCase() === defaultPaperColor && lineColor.toLowerCase() === defaultLineColor;
      context.save();
      context.strokeStyle = isDefault ? '#f28b93' : (isDarkColor(paperColor) ? '#e07a8b66' : '#d96b7e77');
      context.lineWidth = Math.max(1.1, 1.0 / Math.max(0.25, renderScale));
      context.beginPath();
      const margin = notebook ? paperWidth/12 : 88;
      context.moveTo(margin, start);
      context.lineTo(margin, end);
      context.stroke();
      context.restore();
    }
    if (pg.paper === 'dots') {
      const dotR = Math.max(1.25, 0.85 / Math.max(0.3, renderScale));
      const tileScale = clamp(Math.ceil(renderScale), 1, 4);
      const tilePx = step * tileScale;
      const key = `${lineColor}:${tileScale}:${dotR.toFixed(2)}`;
      if (!paintPageSurface.dotTile || paintPageSurface.dotKey !== key) {
        const tile = document.createElement('canvas');
        tile.width = tilePx;
        tile.height = tilePx;
        const tc = tile.getContext('2d');
        tc.scale(tileScale, tileScale);
        tc.fillStyle = lineColor;
        tc.beginPath();
        tc.arc(step / 2, step / 2, dotR, 0, 2 * Math.PI);
        tc.fill();
        paintPageSurface.dotTile = tile;
        paintPageSurface.dotKey = key;
      }
      const pat = context.createPattern(paintPageSurface.dotTile, 'repeat');
      if (pat) {
        context.save();
        if (pat.setTransform) {
          pat.setTransform(new DOMMatrix().translate(-step / 2, -step / 2).scale(1 / tileScale));
        }
        context.fillStyle = pat;
        context.fillRect(0, start, paperWidth, Math.max(0, end - start));
        context.restore();
      }
    }
  }

  const imageCache = new Map();
  function trimImageCache() {
    while (imageCache.size > 40) imageCache.delete(imageCache.keys().next().value);
  }
  function getImage(src) {
    let img = imageCache.get(src);
    if (img) return img;
    img = new Image();
    img.src = src;
    imageCache.set(src, img);
    // Eviction happens between exports, never while decoding a slice.
    return img;
  }

  function tracePolyline(context, poly) {
    if (!poly?.length) return;
    context.moveTo(poly[0].x, poly[0].y);
    for (let i = 1; i < poly.length; i++) context.lineTo(poly[i].x, poly[i].y);
  }

  function paintMark(context, mark, { live = false, opacity = 1, predicted = null, paper = page() } = {}) {
    if (mark === editingTextMark) return;
    context.save();
    if (mark.type === 'image') {
      const img = getImage(mark.src);
      context.globalAlpha = opacity;
      if (mark.rot) {
        const cx = mark.x + mark.w / 2;
        const cy = mark.y + mark.h / 2;
        context.translate(cx, cy);
        context.rotate(mark.rot);
        context.translate(-cx, -cy);
      }
      if (img.complete && img.naturalWidth) {
        context.drawImage(img, mark.x, mark.y, mark.w, mark.h);
      } else {
        context.fillStyle = '#e8eef3';
        context.fillRect(mark.x, mark.y, mark.w, mark.h);
        img.onload = () => { invalidateScene(); requestDraw(); };
      }
      context.restore();
      return;
    }
    if (mark.type === 'text') {
      context.globalAlpha = opacity;
      if (mark.rot) {
        const cx = mark.x + mark.w / 2;
        const cy = mark.y + mark.h / 2;
        context.translate(cx, cy);
        context.rotate(mark.rot);
        context.translate(-cx, -cy);
      }
      const fontSize = mark.fontSize || 20;
      const lineHeight = fontSize * 1.32;
      context.font = textFontSpec(mark);
      context.fillStyle = mark.color || '#1e3a8a';
      context.textBaseline = 'top';
      context.textAlign = 'left';
      const pad = 6;
      const lines = wrapTextLines(context, mark.text, mark.w - pad * 2);
      for (let i = 0; i < lines.length; i++) {
        context.fillText(lines[i], mark.x + pad, mark.y + pad + i * lineHeight);
      }
      context.restore();
      return;
    }
    // Keep dark lettering readable through bright ink on light sheets.
    if (mark.type === 'marker' && !isDarkColor(paper.paperColor || defaultPaperColor)) {
      context.globalCompositeOperation = 'multiply';
    }
    const points = predicted?.length ? [...mark.pts, ...predicted] : mark.pts;
    if (mark.type === 'fountain') {
      context.fillStyle = mark.color;
      context.globalAlpha = opacity;
      context.fill(live ? fountainPath(fountainPoints(points, true), mark) : markGeometry(mark).path);
      context.restore();
      return;
    }
    const isShape = shapeKinds.has(mark.type);
    if (!isShape && hasVariableStroke(mark)) {
      context.fillStyle = mark.color;
      context.globalAlpha = opacity * brushAlpha(mark.type);
      context.fill(live ? variableStrokePath(points, mark, true) : markGeometry(mark).path);
      context.restore();
      return;
    }
    context.strokeStyle = mark.color;
    context.lineWidth = ruleWidth(mark);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.globalAlpha = opacity * brushAlpha(mark.type);
    const strokeStyle = mark.strokeStyle || (mark.dashed ? 'dashed' : 'solid');
    if (strokeStyle === 'dashed' || (mark.dashed && strokeStyle === 'solid')) {
      context.setLineDash(dashPattern(mark));
      context.lineDashOffset = mark.phase || 0;
    } else if (strokeStyle === 'dotted') {
      const w = Math.max(1, ruleWidth(mark));
      context.setLineDash([w * 0.35, w * 1.4]);
      context.lineCap = 'round';
      context.lineDashOffset = mark.phase || 0;
    }
    if (isShape && mark.rot) {
      const c = shapeCenter(mark);
      context.translate(c.x, c.y);
      context.rotate(mark.rot);
      context.translate(-c.x, -c.y);
    }
    if (live && !isShape) {
      context.beginPath();
      context.moveTo(points[0].x, points[0].y);
      if (points.length === 1) context.lineTo(points[0].x + 0.01, points[0].y);
      else {
        traceSmooth(points,
          (_, control, end) => context.quadraticCurveTo(control.x, control.y, end.x, end.y),
          (_, end) => context.lineTo(end.x, end.y),
        );
      }
      context.stroke();
    } else if (isShape) {
      if (spatialTypes.has(mark.type)) {
        const { vertices, silhouette, solidPolylines, dashedPolylines } = spatialGeometrySpec(mark);
        if (mark.fill && silhouette.length >= 3) {
          context.beginPath();
          tracePolyline(context, silhouette);
          context.closePath();
          context.fillStyle = mark.fill;
          context.globalAlpha = opacity * 0.28;
          context.fill();
        }
        if (dashedPolylines.length) {
          context.save();
          context.lineCap = 'butt';
          context.lineJoin = 'round';
          context.lineWidth = Math.max(1, ruleWidth(mark) * 0.92);
          context.globalAlpha = opacity * brushAlpha(mark.type) * 0.78;
          context.setLineDash(hiddenEdgeDashPattern(mark));
          context.beginPath();
          for (const poly of dashedPolylines) tracePolyline(context, poly);
          context.stroke();
          context.restore();
        }
        if (solidPolylines.length) {
          context.save();
          context.lineCap = 'round';
          context.lineJoin = 'round';
          context.globalAlpha = opacity * brushAlpha(mark.type);
          context.setLineDash([]);
          context.beginPath();
          for (const poly of solidPolylines) tracePolyline(context, poly);
          context.stroke();
          context.restore();
        }
        if (mark.links?.length) {
          const resolve=linkResolver(mark,vertices);
          for (const line of mark.links) drawJoin(context,resolve(line.a),resolve(line.b),line,mark);
        }
      } else {
        const outline = pointsForShape(mark);
        if (outline.length) {
          context.beginPath();
          context.moveTo(outline[0].x, outline[0].y);
          for (const point of outline.slice(1)) context.lineTo(point.x, point.y);
          const closed = mark.type !== 'line' && mark.type !== 'arrow' && mark.type !== 'double_arrow';
          if (closed && mark.fill) {
            context.fillStyle = mark.fill;
            context.fill();
          }
          context.stroke();
          if (mark.type === 'arrow' || mark.type === 'double_arrow') {
            const startPt = mark.pts[0];
            const endPt = mark.pts.at(-1);
            const head = arrowHead(startPt, endPt, Math.max(12, ruleWidth(mark) * 3));
            context.setLineDash([]);
            context.beginPath();
            context.moveTo(head[0].x, head[0].y);
            context.lineTo(head[1].x, head[1].y);
            context.lineTo(head[2].x, head[2].y);
            context.stroke();
            if (mark.type === 'double_arrow') {
              const head2 = arrowHead(endPt, startPt, Math.max(12, ruleWidth(mark) * 3));
              context.beginPath();
              context.moveTo(head2[0].x, head2[0].y);
              context.lineTo(head2[1].x, head2[1].y);
              context.lineTo(head2[2].x, head2[2].y);
              context.stroke();
            }
          }
        }
      }
    } else {
      context.stroke(markGeometry(mark).path);
    }
    context.restore();
  }

  function effectiveBoundsOf(setOrMarks) {
    let bounds = null;
    for (const mark of setOrMarks) {
      const other = markGeometry(mark).bounds;
      if (bounds === null) bounds = { ...other };
      else {
        bounds.left = Math.min(bounds.left, other.left);
        bounds.right = Math.max(bounds.right, other.right);
        bounds.top = Math.min(bounds.top, other.top);
        bounds.bottom = Math.max(bounds.bottom, other.bottom);
      }
    }
    return bounds;
  }

  function selectionBounds() {
    if (gesture?.previewMap?.size) {
      const list = [...selection].map(m => gesture.previewMap.get(m) || m);
      return effectiveBoundsOf(list);
    }
    return effectiveBoundsOf(selection);
  }

  function transformMarkScale(mark, anchor, sx, sy) {
    const avgS = clamp((Math.abs(sx) + Math.abs(sy)) / 2, 0.25, 4);
    if (mark.type === 'image' || mark.type === 'text') {
      const x1 = anchor.x + (mark.x - anchor.x) * sx;
      const y1 = anchor.y + (mark.y - anchor.y) * sy;
      const x2 = anchor.x + (mark.x + mark.w - anchor.x) * sx;
      const y2 = anchor.y + (mark.y + mark.h - anchor.y) * sy;
      const left = Math.min(x1, x2);
      const top = Math.min(y1, y2);
      const w = Math.max(24, Math.abs(x2 - x1));
      const h = Math.max(20, Math.abs(y2 - y1));
      if (mark.type === 'text') {
        const nextFont = clamp((mark.fontSize || 20) * avgS, 10, 96);
        return { ...mark, x: left, y: top, w, h, fontSize: Math.round(nextFont * 10) / 10 };
      }
      return { ...mark, x: left, y: top, w, h };
    }
    return {
      ...mark,
      w: clamp(mark.w * avgS, 0.4, 60),
      pts: mark.pts.map(pt => ({
        ...pt,
        x: anchor.x + (pt.x - anchor.x) * sx,
        y: anchor.y + (pt.y - anchor.y) * sy,
      })),
    };
  }

  function transformMarkRotate(mark, center, angle) {
    if (mark.type === 'image' || mark.type === 'text') {
      const mc = { x: mark.x + mark.w / 2, y: mark.y + mark.h / 2 };
      const rc = rotatePoint(mc, center, angle);
      return {
        ...mark,
        x: rc.x - mark.w / 2,
        y: rc.y - mark.h / 2,
        rot: (mark.rot || 0) + angle,
      };
    }
    if (shapeKinds.has(mark.type)) {
      const mc = shapeCenter(mark);
      const rc = rotatePoint(mc, center, angle);
      const delta = subtract(rc, mc);
      return {
        ...mark,
        pts: mark.pts.map(pt => ({ ...pt, x: pt.x + delta.x, y: pt.y + delta.y })),
        rot: (mark.rot || 0) + angle,
      };
    }
    return {
      ...mark,
      pts: mark.pts.map(pt => rotatePoint(pt, center, angle)),
    };
  }

  function selectionOutline(context, bounds, offset, marquee) {
    const x = bounds.left + offset.x;
    const y = bounds.top + offset.y;
    const w = bounds.right - bounds.left;
    const h = bounds.bottom - bounds.top;
    context.save();
    context.strokeStyle = '#0f6cbd';
    context.fillStyle = 'rgba(15, 108, 189, 0.08)';
    context.lineWidth = 1.25 / camera.z;
    context.setLineDash([5 / camera.z, 3 / camera.z]);
    if (marquee) context.fillRect(x, y, w, h);
    context.strokeRect(x, y, w, h);
    context.restore();
  }

  function drawSelectionHandles(context, bounds, offset) {
    transformHandles = [];
    const x1 = (bounds.left + offset.x) * camera.z + camera.x;
    const y1 = (bounds.top + offset.y) * camera.z + camera.y;
    const x2 = (bounds.right + offset.x) * camera.z + camera.x;
    const y2 = (bounds.bottom + offset.y) * camera.z + camera.y;
    const xm = (x1 + x2) / 2;
    const ym = (y1 + y2) / 2;
    const rotY = y1 - 26;

    context.save();
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    // Stem to rotate handle
    context.strokeStyle = '#0f6cbd';
    context.lineWidth = 1.4;
    context.beginPath();
    context.moveTo(xm, y1);
    context.lineTo(xm, rotY);
    context.stroke();

    // Rotate handle
    context.beginPath();
    context.arc(xm, rotY, 7, 0, 2 * Math.PI);
    context.fillStyle = '#fff';
    context.fill();
    context.lineWidth = 1.8;
    context.stroke();
    context.beginPath();
    context.arc(xm, rotY, 3.3, 0.3, Math.PI * 1.7);
    context.stroke();
    transformHandles.push({
      kind: 'rotate',
      dir: 'rotate',
      cursor: 'grab',
      rect: { left: xm - 11, right: xm + 11, top: rotY - 11, bottom: rotY + 11 },
    });

    // 8 resize handles
    const points = [
      { dir: 'nw', x: x1, y: y1, cursor: 'nwse-resize' },
      { dir: 'n', x: xm, y: y1, cursor: 'ns-resize' },
      { dir: 'ne', x: x2, y: y1, cursor: 'nesw-resize' },
      { dir: 'e', x: x2, y: ym, cursor: 'ew-resize' },
      { dir: 'se', x: x2, y: y2, cursor: 'nwse-resize' },
      { dir: 's', x: xm, y: y2, cursor: 'ns-resize' },
      { dir: 'sw', x: x1, y: y2, cursor: 'nesw-resize' },
      { dir: 'w', x: x1, y: ym, cursor: 'ew-resize' },
    ];
    for (const h of points) {
      context.beginPath();
      context.arc(h.x, h.y, 5.2, 0, 2 * Math.PI);
      context.fillStyle = '#fff';
      context.fill();
      context.lineWidth = 1.8;
      context.strokeStyle = '#0f6cbd';
      context.stroke();
      transformHandles.push({
        kind: 'scale',
        dir: h.dir,
        cursor: h.cursor,
        rect: { left: h.x - 10, right: h.x + 10, top: h.y - 10, bottom: h.y + 10 },
      });
    }

    // Live angle badge during rotation
    if (gesture?.kind === 'rotate') {
      const deg = Math.round(((gesture.angle || 0) * 180) / Math.PI);
      drawRoundedRect(context, xm - 24, rotY - 30, 48, 20, 10);
      context.fillStyle = '#0f6cbd';
      context.fill();
      context.fillStyle = '#fff';
      context.font = '600 11px "Segoe UI", system-ui, sans-serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(`${deg}°`, xm, rotY - 20);
    }
    context.restore();
  }

  function renderStaticSceneTo(targetCtx, cacheView) {
    const pg = page();
    const cacheW = width + cachePadX * 2;
    const cacheH = height + cachePadY * 2;
    targetCtx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    targetCtx.fillStyle = '#e8edf2';
    targetCtx.fillRect(0, 0, cacheW, cacheH);
    targetCtx.save();
    targetCtx.translate(camera.x + cachePadX, camera.y + cachePadY);
    targetCtx.scale(camera.z, camera.z);
    targetCtx.strokeStyle = '#d3dce6';
    targetCtx.lineWidth = 1 / camera.z;
    targetCtx.strokeRect(0, 0, paperWidth, pg.height);
    targetCtx.beginPath();
    targetCtx.rect(0, 0, paperWidth, pg.height);
    targetCtx.clip();
    paintPageSurface(targetCtx, pg, cacheView);
    for (const mark of pg.marks) {
      if (overlaps(markGeometry(mark).bounds, cacheView)) paintMark(targetCtx, mark);
    }
    targetCtx.restore();
  }

  function drawRoundedRect(context, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + w, y, x + w, y + h, radius);
    context.arcTo(x + w, y + h, x, y + h, radius);
    context.arcTo(x, y + h, x, y, radius);
    context.arcTo(x, y, x + w, y, radius);
    context.closePath();
  }

  function draw(context, now, overlays = true) {
    const view = rectangle(model({ x: 0, y: 0 }), model({ x: width, y: height }));
    const dynamicCommitted = overlays && (
      gesture?.kind === 'move' ||
      gesture?.kind === 'erase' ||
      gesture?.kind === 'scale' ||
      gesture?.kind === 'rotate' ||
      Boolean(editingTextMark)
    );

    if (!dynamicCommitted) {
      let scaleRel = camera.z / cachedCamera.z;
      let covLeft = camera.x - (cachedCamera.x + cachePadX) * scaleRel;
      let covTop = camera.y - (cachedCamera.y + cachePadY) * scaleRel;
      let covW = (width + cachePadX * 2) * scaleRel;
      let covH = (height + cachePadY * 2) * scaleRel;
      const canFastBlit = sceneCacheValid &&
        scaleRel >= 0.55 && scaleRel <= 1.85 &&
        covLeft <= 0 && covTop <= 0 &&
        covLeft + covW >= width && covTop + covH >= height;
      if (!canFastBlit && sceneCacheValid) {
        sceneCacheValid = false;
        mainCanvasSynced = false;
      }
      if (!sceneCacheValid) {
        const cacheView = rectangle(
          { x: (-cachePadX - camera.x) / camera.z, y: (-cachePadY - camera.y) / camera.z },
          { x: (width + cachePadX - camera.x) / camera.z, y: (height + cachePadY - camera.y) / camera.z },
        );
        renderStaticSceneTo(sceneCacheCtx, cacheView);
        cachedCamera = { ...camera };
        sceneCacheValid = true;
        mainCanvasSynced = false;
        scaleRel = 1;
        covLeft = -cachePadX;
        covTop = -cachePadY;
        covW = width + cachePadX * 2;
        covH = height + cachePadY * 2;
      }
      if (!liveCtx || !mainCanvasSynced) {
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.imageSmoothingEnabled = scaleRel !== 1;
        context.imageSmoothingQuality = 'medium';
        if (scaleRel === 1) {
          const sx = clamp(Math.round(-covLeft * pixelRatio), 0, Math.max(0, sceneCache.width - canvas.width));
          const sy = clamp(Math.round(-covTop * pixelRatio), 0, Math.max(0, sceneCache.height - canvas.height));
          context.drawImage(
            sceneCache,
            sx,
            sy,
            canvas.width,
            canvas.height,
            0,
            0,
            canvas.width,
            canvas.height,
          );
        } else {
          context.drawImage(
            sceneCache,
            covLeft * pixelRatio,
            covTop * pixelRatio,
            covW * pixelRatio,
            covH * pixelRatio,
          );
        }
        mainCanvasSynced = Boolean(liveCtx);
      }
    } else {
      mainCanvasSynced = false;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      context.fillStyle = '#e8edf2';
      context.fillRect(0, 0, width, height);
      context.save();
      context.translate(camera.x, camera.y);
      context.scale(camera.z, camera.z);
      const pg = page();
      context.strokeStyle = '#d3dce6';
      context.lineWidth = 1 / camera.z;
      context.strokeRect(0, 0, paperWidth, pg.height);
      context.beginPath();
      context.rect(0, 0, paperWidth, pg.height);
      context.clip();
      paintPageSurface(context, pg, view);
      const moveOffset = gesture?.kind === 'move' ? gesture.delta : { x: 0, y: 0 };
      const marks = gesture?.kind === 'erase' ? gesture.marks : pg.marks;
      for (const origMark of marks) {
        const mark = gesture?.previewMap?.get(origMark) || origMark;
        const bounds = markGeometry(mark).bounds;
        if (gesture?.kind === 'move' && selection.has(origMark)) {
          context.save();
          context.translate(moveOffset.x, moveOffset.y);
          paintMark(context, mark);
          context.restore();
        } else if (overlaps(bounds, view)) {
          paintMark(context, mark);
        }
      }
      context.restore();
    }

    if (liveCtx) {
      liveCtx.setTransform(1, 0, 0, 1, 0, 0);
      liveCtx.clearRect(0, 0, liveCanvas.width, liveCanvas.height);
    }

    gapControls = [];
    transformHandles = [];
    if (overlays) {
      const overlayCtx = liveCtx || context;
      overlayCtx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      overlayCtx.save();
      overlayCtx.translate(camera.x, camera.y);
      overlayCtx.scale(camera.z, camera.z);

      if (tool === 'join') drawJoinHandles(overlayCtx, view);
      if (gesture?.kind === 'draw' || lasers.length) {
        overlayCtx.save();
        overlayCtx.beginPath();
        overlayCtx.rect(0, 0, paperWidth, page().height);
        overlayCtx.clip();
        if (gesture?.kind === 'draw') {
          paintMark(overlayCtx, gesture.mark, { live: true, predicted: gesture.predictedPts });
        }
        if (lasers.length) {
          for (const lm of lasers) paintMark(overlayCtx, lm, { live: true });
        }
        overlayCtx.restore();
      }
      if (gesture?.kind === 'text-box') {
        const box = rectangle(gesture.start, gesture.end);
        selectionOutline(overlayCtx, box, { x: 0, y: 0 }, true);
      }

      const moveOffset = gesture?.kind === 'move' ? gesture.delta : { x: 0, y: 0 };
      const bounds = selectionBounds();
      if (bounds) {
        const inflated = inflate(bounds, 6 / camera.z);
        selectionOutline(overlayCtx, inflated, moveOffset, false);
        if (gesture?.kind !== 'move') {
          drawSelectionHandles(overlayCtx, inflated, moveOffset);
        }
      }
      if (gesture?.kind === 'marquee') {
        selectionOutline(overlayCtx, rectangle(gesture.start, gesture.end), { x: 0, y: 0 }, true);
      }

      if (tool === 'bg-stretch' && page().bg) {
        const bg = page().bg;
        const activeGaps = sortedGaps(bg);
        overlayCtx.save();
        overlayCtx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        const paperLeft = clamp(camera.x, 8, Math.max(8, width - 160));
        const paperRight = clamp(camera.x + paperWidth * camera.z, paperLeft + 140, width - 8);

        activeGaps.forEach((gap, index) => {
          const y0 = visualYFromSource(bg, gap.at);
          const y1 = y0 + gap.amount;
          const screenY0 = y0 * camera.z + camera.y;
          const screenY1 = y1 * camera.z + camera.y;
          const bandH = Math.max(12, screenY1 - screenY0);
          if (screenY1 < -40 || screenY0 > height + 40) return;

          const isActive = gesture?.kind === 'bg-stretch' && Math.abs(gap.at - gesture.cut) <= 6;
          overlayCtx.fillStyle = isActive ? 'rgba(245, 158, 11, 0.20)' : 'rgba(13, 148, 136, 0.12)';
          overlayCtx.fillRect(paperLeft, screenY0, paperRight - paperLeft, bandH);

          overlayCtx.strokeStyle = isActive ? '#d97706' : '#0f766e';
          overlayCtx.lineWidth = isActive ? 2.5 : 1.75;
          overlayCtx.setLineDash([]);
          overlayCtx.beginPath();
          overlayCtx.moveTo(paperLeft, screenY0);
          overlayCtx.lineTo(paperRight, screenY0);
          overlayCtx.stroke();

          overlayCtx.setLineDash([5, 4]);
          overlayCtx.beginPath();
          overlayCtx.moveTo(paperLeft, screenY0 + bandH);
          overlayCtx.lineTo(paperRight, screenY0 + bandH);
          overlayCtx.stroke();
          overlayCtx.setLineDash([]);

          const pillY = screenY0 + Math.min(bandH / 2, 22);
          const labelW = 104;
          const labelX = (paperLeft + paperRight) / 2 - labelW / 2;
          drawRoundedRect(overlayCtx, labelX, pillY - 12, labelW, 24, 12);
          overlayCtx.fillStyle = isActive ? '#d97706' : '#0f766e';
          overlayCtx.fill();
          overlayCtx.fillStyle = '#fff';
          overlayCtx.font = '600 11px "Segoe UI", system-ui, sans-serif';
          overlayCtx.textAlign = 'center';
          overlayCtx.textBaseline = 'middle';
          overlayCtx.fillText(`↕ Khoảng #${index + 1}`, (paperLeft + paperRight) / 2, pillY);

          const delW = 68;
          const delH = 24;
          const delX = paperRight - delW - 8;
          const delY = pillY - delH / 2;
          drawRoundedRect(overlayCtx, delX, delY, delW, delH, 12);
          overlayCtx.fillStyle = '#dc2626';
          overlayCtx.fill();
          overlayCtx.fillStyle = '#fff';
          overlayCtx.fillText('✕ Xóa', delX + delW / 2, pillY);

          gapControls.push({
            index,
            gap,
            bandTop: screenY0,
            bandBottom: screenY0 + bandH,
            deleteRect: { left: delX, right: delX + delW, top: delY, bottom: delY + delH },
          });
        });

        overlayCtx.restore();
      }
      overlayCtx.restore();
    }
  }

  function eraseAcross(marks, start, end) {
    const sweep = makeSweep(start, end);
    const eraserRadius = eraserSize / (2 * camera.z);
    const region = inflate(rectangle(start, end), eraserRadius);
    let erased = false;
    const result = marks.flatMap(mark => {
      const { bounds, points } = markGeometry(mark);
      if (!overlaps(bounds, region)) return [mark];
      if (mark.type === 'image' || mark.type === 'text') {
        erased = true;
        return [];
      }
      const inkRadius = ruleWidth(mark) / 2;
      if (points.length === 1) {
        if (distanceToSegment(points[0], start, end) >
          eraserRadius + inkRadius * (points[0].weight ?? points[0].p ?? 1)) return [mark];
        erased = true;
        return [];
      }
      const fragments = [];
      let ink = [];
      let phase = mark.phase || 0;
      let travelled = phase;
      let changedMark = false;
      function keep(a, b, from, to, segmentLength) {
        if (to - from <= pointEpsilon) return;
        if (!ink.length) {
          phase = travelled + from * segmentLength;
          ink.push(inkLerp(a, b, from));
        }
        ink.push(inkLerp(a, b, to));
      }
      function finish() {
        if (ink.length) fragments.push({ ...mark, pts: ink, smooth: true, phase });
        ink = [];
      }
      for (let index = 1; index < points.length; index++) {
        const a = points[index - 1];
        const b = points[index];
        const delta = subtract(b, a);
        const segmentLength = length(delta);
        const radius = inkRadius * Math.max(a.weight ?? a.p ?? 1, b.weight ?? b.p ?? 1);
        const cut = overlaps(inflate(rectangle(a, b), radius), region)
          ? segmentRangeInSweep(a, delta, sweep, eraserRadius + radius)
          : null;
        if (cut) {
          erased = true;
          changedMark = true;
          if (shapeKinds.has(mark.type)) return [];
          keep(a, b, 0, cut[0], segmentLength);
          finish();
          keep(a, b, cut[1], 1, segmentLength);
        } else keep(a, b, 0, 1, segmentLength);
        travelled += segmentLength;
      }
      if (!changedMark) return [mark];
      finish();
      return fragments;
    });
    return erased ? result : marks;
  }

  function hitsRectangle(mark, box) {
    const { bounds, points } = markGeometry(mark);
    if (!overlaps(bounds, box)) return false;
    if ((mark.type === 'text' || mark.type === 'image') && box.right - box.left < 20 / camera.z) {
      const center = { x: mark.x + mark.w / 2, y: mark.y + mark.h / 2 };
      const hit = rotatePoint({ x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 }, center, -mark.rot);
      if (contains({ left: mark.x, right: mark.x + mark.w, top: mark.y, bottom: mark.y + mark.h }, hit)) return true;
    }
    const target = inflate(box, ruleWidth(mark) / 2);
    if (points.some(point => contains(target, point))) return true;
    return points.slice(1).some((point, index) =>
      segmentRangeInRect(points[index], subtract(point, points[index]), target));
  }

  function pointerSamples(event) {
    const list = event.getCoalescedEvents?.() ?? [];
    if (!list.length) return [event];
    const last = list.at(-1);
    return last.clientX === event.clientX && last.clientY === event.clientY ? list : [...list, event];
  }

  function updateHoverCursor(event) {
    if (gesture || pointerGroup.size) return;
    const pt = local(event);
    for (const h of transformHandles) {
      if (contains(h.rect, pt)) {
        canvas.style.cursor = h.cursor;
        return;
      }
    }
    if (tool === 'select' && selection.size) {
      const bounds = selectionBounds();
      if (bounds && contains(inflate(bounds, 6 / camera.z), model(pt))) {
        canvas.style.cursor = 'move';
        return;
      }
    }
    canvas.style.cursor = '';
  }

  function updateSelectionDrag(point) {
    const clamped = { x: clamp(point.x, 0, width), y: clamp(point.y, 0, height) };
    const world = model(clamped);
    if (gesture.kind === 'marquee') {
      gesture.end = paperPoint(world);
    } else {
      const delta = subtract(world, gesture.start);
      const { left, right, top } = gesture.bounds;
      gesture.delta = {
        x: clamp(delta.x, Math.min(0, -left), Math.max(0, paperWidth - right)),
        y: Math.max(Math.min(0, -top), delta.y),
      };
    }
  }

  function scrollSelectionAtEdge(now) {
    if (!gesture?.edgeScroll || (gesture.kind !== 'marquee' && gesture.kind !== 'move')) return;
    const point = pointerGroup.get(gesture.pointer)?.point;
    if (!point) return;
    const edgeTop = Math.min(82, height / 4);
    const edgeBottom = Math.min(76, height / 4);
    const edgeX = Math.min(56, width / 5);

    const proxDown = clamp((point.y - (height - edgeBottom)) / edgeBottom, 0, 1);
    const proxUp = clamp((edgeTop - point.y) / edgeTop, 0, 1);
    const proxRight = clamp((point.x - (width - edgeX)) / edgeX, 0, 1);
    const proxLeft = clamp((edgeX - point.x) / edgeX, 0, 1);

    const dirY = proxUp > 0 ? proxUp ** 2 : -(proxDown ** 2);
    const dirX = proxLeft > 0 ? proxLeft ** 2 : -(proxRight ** 2);

    if (dirX === 0 && dirY === 0) {
      gesture.scrollTime = undefined;
      return;
    }
    const elapsed = Math.min(64, now - (gesture.scrollTime ?? now - 16));
    gesture.scrollTime = now;
    const nextX = clamp(camera.x + 0.85 * dirX * elapsed, -paperWidth * camera.z + 36, Math.max(36, width - 36));
    const nextY = Math.min(pageTop, camera.y + 0.95 * dirY * elapsed);
    if (nextX === camera.x && nextY === camera.y) return;

    setCamera({ ...camera, x: nextX, y: nextY }, false, true);
    updateSelectionDrag(point);
  }

  function updatePointer(event) {
    const point = local(event);
    pointerGroup.set(event.pointerId, { point, type: event.pointerType });
    if (pinch) {
      if (pointerGroup.size < 2) return;
      const [first, second] = [...pointerGroup.values()].map(pointer => pointer.point);
      const center = lerp(first, second, 0.5);
      const zoom = clamp(pinch.camera.z * length(subtract(first, second)) / pinch.span, 0.22, 5);
      setCamera({ x: center.x - pinch.anchor.x * zoom, y: center.y - pinch.anchor.y * zoom, z: zoom }, false, true);
      return;
    }
    if (!gesture || gesture.pointer !== event.pointerId) return;
    if (gesture.kind === 'join') {
      gesture.end = model(point);
      if (gesture.remove == null) gesture.b = nearestCorner(gesture.points, gesture.end);
      requestDraw();
      return;
    }
    if (gesture.kind === 'pan') {
      const delta = subtract(point, gesture.start);
      setCamera({ ...gesture.camera, x: gesture.camera.x + delta.x, y: gesture.camera.y + delta.y }, false, true);
      return;
    }
    if (gesture.kind === 'bg-pan' || gesture.kind === 'bg-stretch') {
      const now = model(point);
      const delta = subtract(now, gesture.origin);
      const src = gesture.bg;
      let bg;
      let nextHeight = page().height;
      if (gesture.kind === 'bg-pan') {
        bg = { ...src, x: src.x + delta.x, y: src.y + delta.y };
      } else {
        const cut = gesture.cut;
        const amount = Math.max(0, (gesture.baseAmount || 0) + delta.y);
        const gaps = (src.gaps || []).filter(g => g.at !== cut);
        if (amount >= 4) gaps.push({ at: cut, amount });
        gaps.sort((a, b) => a.at - b.at);
        bg = { ...src, gaps };
        const gapSum = gaps.reduce((sum, g) => sum + g.amount, 0);
        nextHeight = Math.max(nextHeight, (src.y || 0) + contentHeight(src) + gapSum + 320);
      }
      const original = gesture.beforeNote.pages[gesture.beforeNote.pageIndex];
      const marks = gesture.kind === 'bg-stretch' ? repositionInk(original, bg) : original.marks;
      note = withPage(p => ({ ...p, bg, marks, height: nextHeight }));
      invalidateScene();
      requestDraw();
      return;
    }
    if (gesture.kind === 'text-box') {
      gesture.end = paperPoint(model(point));
      requestDraw();
      return;
    }
    if (gesture.kind === 'marquee' || gesture.kind === 'move') {
      if (length(subtract(model(point), gesture.start)) > 3 / camera.z) gesture.edgeScroll = true;
      updateSelectionDrag(point);
      requestDraw();
      return;
    }
    if (gesture.kind === 'rotate') {
      const world = model(point);
      let angle = Math.atan2(world.y - gesture.center.y, world.x - gesture.center.x) - gesture.startAngle;
      if (event.shiftKey) {
        const step = Math.PI / 12;
        angle = Math.round(angle / step) * step;
      }
      gesture.angle = angle;
      gesture.previewMap = new Map();
      for (const orig of selection) {
        gesture.previewMap.set(orig, transformMarkRotate(orig, gesture.center, angle));
      }
      requestDraw();
      return;
    }
    if (gesture.kind === 'scale') {
      const world = model(point);
      const b = gesture.startBounds;
      const bw = Math.max(12, b.right - b.left);
      const bh = Math.max(12, b.bottom - b.top);
      const dir = gesture.dir;
      let sx = 1;
      let sy = 1;
      if (dir.includes('e')) sx = clamp((world.x - gesture.anchor.x) / bw, 0.15, 6);
      if (dir.includes('w')) sx = clamp((gesture.anchor.x - world.x) / bw, 0.15, 6);
      if (dir.includes('s')) sy = clamp((world.y - gesture.anchor.y) / bh, 0.15, 6);
      if (dir.includes('n')) sy = clamp((gesture.anchor.y - world.y) / bh, 0.15, 6);
      if ((dir.length === 2 && event.shiftKey) || (selection.size === 1 && [...selection][0].rot)) {
        const u = dir.length === 2 ? Math.max(sx, sy) : (dir === 'e' || dir === 'w' ? sx : sy);
        if (dir.includes('e') || dir.includes('w')) sx = u;
        if (dir.includes('s') || dir.includes('n')) sy = u;
        if (dir.length === 2) { sx = u; sy = u; }
      }
      gesture.previewMap = new Map();
      for (const orig of selection) {
        gesture.previewMap.set(orig, transformMarkScale(orig, gesture.anchor, sx, sy));
      }
      requestDraw();
      return;
    }
    for (const sample of pointerSamples(event)) {
      const world = paperPoint(model(local(sample)));
      if (gesture.kind === 'erase') {
        if (length(subtract(world, gesture.last)) > pointEpsilon) {
          gesture.marks = eraseAcross(gesture.marks, gesture.last, world);
          gesture.last = world;
        }
      } else {
        const mark = gesture.kind === 'laser' ? activeLaser : gesture.mark;
        if (gesture.lineRatios) {
          straightenInk(gesture, world);
        } else if (shapeKinds.has(mark.type)) {
          if (!gesture.snapped) mark.pts[1] = world;
        } else {
          const prev = mark.pts.at(-1);
          const dist = length(subtract(world, prev));
          const minStep = mark.pts.length < 2 ? 0.8 / camera.z : 1.3 / camera.z;
          if (dist >= minStep) {
            let stabilized;
            if (mark.pts.length < 2) {
              stabilized = { x: world.x, y: world.y };
            } else {
              const prev2 = mark.pts.at(-2);
              const d1 = subtract(prev, prev2);
              const d2 = subtract(world, prev);
              const l1 = length(d1);
              let cornerSharpness = 0;
              const minCornerSeg = 3.5 / camera.z;
              if (l1 >= minCornerSeg && dist >= minCornerSeg) {
                const cosAngle = (d1.x * d2.x + d1.y * d2.y) / (l1 * dist);
                if (cosAngle < 0.35) cornerSharpness = clamp((0.35 - cosAngle) / 1.35, 0, 1);
              }
              const baseBlend = clamp(dist / (5.5 / camera.z), 0.42, 0.88);
              const blend = Math.max(baseBlend, 0.42 + cornerSharpness * 0.46);
              stabilized = lerp(prev, world, blend);
            }
            const sampleTime = sample.timeStamp || performance.now();
            if (mark.type === 'fountain') {
              stabilized.pressure = fountainPressure(
                sample, prev.pressure, prev, gesture.lastSampleTime, world, camera.z,
              );
            } else if ((mark.type === 'pen' || mark.type === 'pencil') && !mark.dashed) {
              stabilized.p = dynamicSampleWeight(
                sample, world, prev, gesture.lastSampleTime, mark.type, camera.z,
              );
            }
            gesture.lastSampleTime = sampleTime;
            mark.pts.push(stabilized);
          }
          if (gesture.kind === 'draw' && brushKinds.has(mark.type)) {
            if (!holdSnapAnchor || length(subtract(world, holdSnapAnchor)) >= 5 / camera.z) {
              scheduleHoldSnap(world);
            }
          }
        }
      }
    }
    requestDraw();
  }

  function clearHoldSnap() {
    clearTimeout(holdSnapTimer);
    holdSnapTimer = 0;
    holdSnapAnchor = null;
  }

  function recognizeFreehandShape(pts) {
    if (!pts || pts.length < 2) return null;
    const start = pts[0];
    const end = pts.at(-1);
    const span = length(subtract(end, start));
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (const pt of pts) {
      left = Math.min(left, pt.x);
      right = Math.max(right, pt.x);
      top = Math.min(top, pt.y);
      bottom = Math.max(bottom, pt.y);
    }
    const w = right - left;
    const h = bottom - top;
    const diag = Math.hypot(w, h);

    // 1. Check straight line
    if (span >= 24 / camera.z) {
      let maxDev = 0;
      for (const pt of pts) {
        maxDev = Math.max(maxDev, distanceToSegment(pt, start, end));
      }
      if (maxDev <= Math.max(11 / camera.z, span * 0.085)) {
        return { type: 'line', pts: [{ x: start.x, y: start.y }, { x: end.x, y: end.y }] };
      }
    }

    // 2. Check closed circle / ellipse
    if (pts.length >= 8 && w >= 20 / camera.z && h >= 20 / camera.z &&
      length(subtract(end, start)) <= Math.max(30 / camera.z, diag * 0.30)) {
      const cx = (left + right) / 2;
      const cy = (top + bottom) / 2;
      const rx = Math.max(1, w / 2);
      const ry = Math.max(1, h / 2);
      let errSum = 0;
      for (const pt of pts) {
        const norm = Math.hypot((pt.x - cx) / rx, (pt.y - cy) / ry);
        errSum += Math.abs(norm - 1);
      }
      if (errSum / pts.length <= 0.24) {
        if (Math.abs(w - h) <= Math.max(w, h) * 0.22) {
          const side = (w + h) / 2;
          const half = side / 2;
          return { type: 'circle', pts: [{ x: cx - half, y: cy - half }, { x: cx + half, y: cy + half }] };
        }
        return { type: 'ellipse', pts: [{ x: left, y: top }, { x: right, y: bottom }] };
      }
    }
    return null;
  }

  // Keep the brush's pressure samples and spacing while moving them onto one segment.
  function straightenInk(stroke, end) {
    const points = stroke.mark.pts;
    const start = points[0];
    const dx = end.x - start.x, dy = end.y - start.y;
    for (let i = 1; i < points.length; i++) {
      points[i].x = start.x + dx * stroke.lineRatios[i];
      points[i].y = start.y + dy * stroke.lineRatios[i];
    }
    stroke.predictedPts = [];
  }

  function scheduleHoldSnap(anchor) {
    clearTimeout(holdSnapTimer);
    holdSnapAnchor = anchor;
    holdSnapTimer = setTimeout(() => {
      holdSnapTimer = 0;
      if (!gesture || gesture.kind !== 'draw' || gesture.snapped) return;
      const m = gesture.mark;
      if (!brushKinds.has(m.type)) return;
      const rec = recognizeFreehandShape(m.pts);
      if (!rec || (m.type === 'marker' && rec.type !== 'line')) return;
      gesture.snapped = true;
      gesture.predictedPts = [];
      if (rec.type === 'line') {
        let distance = 0;
        const offsets = m.pts.map((pt, i) => {
          if (i) distance += length(subtract(pt, m.pts[i - 1]));
          return distance;
        });
        gesture.lineRatios = offsets.map(offset => offset / distance);
        straightenInk(gesture, anchor);
      } else {
        m.type = rec.type;
        m.pts = rec.pts;
        m.strokeStyle = m.dashed ? 'dashed' : 'solid';
      }
      requestDraw();
      onHoldSnap(rec.type);
    }, 1500);
  }

  function startPinch() {
    if (gesture?.beforeNote) { note = gesture.beforeNote; invalidateScene(); }
    clearHoldSnap();
    gesture = null;
    activeLaser = null;
    const [first, second] = [...pointerGroup.values()].map(pointer => pointer.point);
    pinch = {
      camera: { ...camera },
      anchor: model(lerp(first, second, 0.5)),
      span: Math.max(1, length(subtract(first, second))),
    };
    requestDraw();
  }

  // Shift each object once, using its original centre as the anchor.
  // Writing inside a gap stays at its offset when the gap grows.
  function repositionInk(pg, nextBg) {
    const old = sortedGaps(pg.bg);
    const next = sortedGaps(nextBg);
    const cuts = [...new Set([...old, ...next].map(g => g.at))].sort((a, b) => a - b);
    let preceding = pg.bg.y || 0;
    const shifts = cuts.map(at => {
      const before = old.find(g => g.at === at)?.amount || 0;
      const after = next.find(g => g.at === at)?.amount || 0;
      const top = preceding + at;
      preceding += before;
      return { top, bottom: top + before, diff: after - before };
    });
    return pg.marks.map(mark => {
      const bounds = markGeometry(mark).bounds;
      const y = (bounds.top + bounds.bottom) / 2;
      let dy = 0;
      for (const cut of shifts) {
        if (y < cut.bottom) break;
        dy += cut.diff;
      }
      if (!dy) return mark;
      if (mark.pts) return { ...mark, pts: mark.pts.map(pt => ({ ...pt, y: pt.y + dy })) };
      return { ...mark, y: mark.y + dy };
    });
  }

  function canShrinkGaps(pg, nextBg) {
    let top = pg.bg.y || 0;
    for (const gap of sortedGaps(pg.bg)) {
      const amount = nextBg.gaps.find(g => g.at === gap.at)?.amount || 0;
      const start = top + gap.at + amount;
      const end = top + gap.at + gap.amount;
      if (amount < gap.amount && pg.marks.some(mark => {
        const b = markGeometry(mark).bounds;
        return b.bottom > start && b.top < end;
      })) {
        return confirm('Khoảng này có bài viết. Thu hẹp có thể làm chồng chữ lên đề. Vẫn tiếp tục?');
      }
      top += gap.amount;
    }
    return true;
  }

  function changeGaps(gaps) {
    const bg = { ...page().bg, gaps };
    if (!canShrinkGaps(page(), bg)) return false;
    commit(withPage(p => ({ ...p, bg, marks: repositionInk(p, bg) })));
    return true;
  }

  function removeGap(index) {
    const bg = page().bg;
    if (!bg) return false;
    const gaps = sortedGaps(bg);
    if (index < 0 || index >= gaps.length) return false;
    const nextGaps = gaps.filter((_, i) => i !== index);
    return changeGaps(nextGaps);
  }

  function focusGap(index) {
    const bg = page().bg;
    if (!bg) return false;
    const gaps = sortedGaps(bg);
    const gap = gaps[index];
    if (!gap) return false;
    const visualY = visualYFromSource(bg, gap.at);
    setCamera({ ...camera, y: Math.min(pageTop, height * 0.32 - visualY * camera.z) });
    return true;
  }

  function clearAllGaps() {
    if (!page().bg?.gaps?.length) return false;
    return changeGaps([]);
  }

  function openTextEditorFor(mark, isNew = false) {
    editingTextMark = mark;
    invalidateScene();
    requestDraw();
    const topLeft = screenFromWorld({ x: mark.x, y: mark.y });
    onEditText(mark, {
      left: topLeft.x,
      top: topLeft.y,
      width: mark.w * camera.z,
      height: mark.h * camera.z,
      zoom: camera.z,
      isNew,
    });
  }

  function finishTextEdit(targetMark, nextProps) {
    const wasEditing = editingTextMark === targetMark;
    editingTextMark = null;
    const cleanText = String(nextProps?.text ?? '').replace(/\r\n/g, '\n');
    if (!cleanText.trim()) {
      if (page().marks.includes(targetMark)) {
        selection = new Set();
        commit(withPage(p => ({ ...p, marks: p.marks.filter(m => m !== targetMark) })));
      } else {
        invalidateScene();
        requestDraw();
      }
      return;
    }

    const w = Math.max(60, Number.isFinite(nextProps.w) ? nextProps.w : targetMark.w);
    const fontSize = clamp(Number.isFinite(nextProps.fontSize) ? nextProps.fontSize : (targetMark.fontSize || 20), 10, 96);
    const bold = Boolean(nextProps.bold ?? targetMark.bold);
    const italic = Boolean(nextProps.italic ?? targetMark.italic);
    const color = typeof nextProps.color === 'string' ? nextProps.color : targetMark.color;

    // Measure wrapped height accurately
    ctx.save();
    ctx.font = textFontSpec({ fontSize, bold, italic });
    const lines = wrapTextLines(ctx, cleanText, w - 12);
    ctx.restore();
    const measuredH = Math.max(fontSize * 1.32 + 14, lines.length * (fontSize * 1.32) + 14);

    const updated = {
      ...targetMark,
      text: cleanText,
      w,
      h: Math.max(measuredH, Number.isFinite(nextProps.h) ? nextProps.h : 0),
      fontSize,
      bold,
      italic,
      color,
    };
    const exists = page().marks.includes(targetMark);
    selection = new Set([updated]);
    commit(withPage(p => ({
      ...p,
      marks: exists ? p.marks.map(m => m === targetMark ? updated : m) : [...p.marks, updated],
      height: Math.max(p.height, updated.y + updated.h + 280),
    })));
    if (wasEditing) notify(false);
  }

  canvas.addEventListener('contextmenu', event => {
    if (brushKinds.has(tool)) event.preventDefault();
  });
  function pointerDown(event) {
    const temporaryErase = (event.pointerType === 'pen' &&
      (event.button === 5 || (event.buttons & 32) !== 0)) ||
      (event.pointerType === 'mouse' && event.button === 2 && brushKinds.has(tool));
    if (event.button !== 0 && event.button !== 1 && !temporaryErase) return;
    // A resting hand can arrive before the stylus. Discard only the ongoing touch gesture.
    if (event.pointerType === 'pen' && (palmRejection || !palmAutoPrompted) &&
        pointerGroup.size && [...pointerGroup.values()].every(p => p.type === 'touch')) {
      cancelInteraction();
      requestDraw();
    }
    if (pointerGroup.size && !(event.pointerType === 'touch' &&
      [...pointerGroup.values()].every(pointer => pointer.type === 'touch'))) return;
    event.preventDefault();
    syncCanvasBox();
    const point = local(event);
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic pointer errors
    }
    pointerGroup.set(event.pointerId, { point, type: event.pointerType });
    if (pointerGroup.size >= 2) {
      if (pointerGroup.size === 2) startPinch();
      return;
    }

    if (event.pointerType === 'pen' && !palmRejection && !palmAutoPrompted) {
      palmRejection = true;
      palmAutoPrompted = true;
      notify(false);
      onPalmAutoEnabled();
    }

    if (palmRejection && event.pointerType === 'touch' && tool !== 'bg-stretch') {
      gesture = { pointer: event.pointerId, kind: 'pan', start: point, camera: { ...camera } };
      return;
    }

    const base = { pointer: event.pointerId };
    if (tool === 'pan' || event.button === 1 || spaceHeld) {
      gesture = { ...base, kind: 'pan', start: point, camera: { ...camera } };
      return;
    }
    if (tool === 'join' && !temporaryErase) {
      startJoin(base, model(point));
      return;
    }
    if ((tool === 'bg' || tool === 'bg-stretch') && !page().bg) {
      pointerGroup.delete(event.pointerId);
      return;
    }
    if ((tool === 'bg' || tool === 'bg-stretch') && page().bg) {
      if (tool === 'bg-stretch') {
        for (const ctrl of gapControls) {
          if (contains(inflate(ctrl.deleteRect, 8), point)) {
            pointerGroup.delete(event.pointerId);
            removeGap(ctrl.index);
            return;
          }
        }
        for (const ctrl of gapControls) {
          if (point.y >= ctrl.bandTop - 10 && point.y <= ctrl.bandBottom + 10) {
            gesture = {
              ...base,
              kind: 'bg-stretch',
              start: point,
              origin: model(point),
              cut: ctrl.gap.at,
              baseAmount: ctrl.gap.amount,
              beforeNote: note,
              bg: { ...page().bg, gaps: sortedGaps(page().bg) },
            };
            requestDraw();
            return;
          }
        }
      }

      const bg = page().bg;
      const origin = model(point);
      const cut = sourceYFromVisual(bg, origin.y);
      gesture = {
        ...base,
        kind: tool === 'bg-stretch' ? 'bg-stretch' : 'bg-pan',
        start: point,
        origin,
        cut,
        baseAmount: 0,
        beforeNote: note,
        bg: { ...bg, gaps: sortedGaps(bg) },
      };
      return;
    }

    // Check scale/rotate handles first whenever selection is active
    if (selection.size && !temporaryErase && tool !== 'eraser') {
      for (const h of transformHandles) {
        if (contains(h.rect, point)) {
          const b = effectiveBoundsOf(selection);
          if (h.kind === 'rotate') {
            const center = { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 };
            const wPt = model(point);
            gesture = {
              ...base,
              kind: 'rotate',
              center,
              startAngle: Math.atan2(wPt.y - center.y, wPt.x - center.x),
              angle: 0,
              previewMap: new Map(),
            };
            return;
          }
          if (h.kind === 'scale') {
            const dir = h.dir;
            const anchor = {
              x: dir.includes('w') ? b.right : dir.includes('e') ? b.left : (b.left + b.right) / 2,
              y: dir.includes('n') ? b.bottom : dir.includes('s') ? b.top : (b.top + b.bottom) / 2,
            };
            gesture = {
              ...base,
              kind: 'scale',
              dir,
              anchor,
              startBounds: b,
              previewMap: new Map(),
            };
            return;
          }
        }
      }
    }

    const start = model(point);
    if (start.x < 0 || start.x > paperWidth || start.y < 0) return;
    if (tool === 'text') {
      selection = new Set();
      const hitPt = inflate(rectangle(start, start), 4 / camera.z);
      const hitText = page().marks.findLast(m => m.type === 'text' && hitsRectangle(m, hitPt));
      if (hitText) {
        pointerGroup.delete(event.pointerId);
        openTextEditorFor(hitText, false);
        return;
      }
      gesture = { ...base, kind: 'text-box', start, end: start };
      requestDraw();
      return;
    }
    if (tool === 'select' || event.shiftKey) {
      const bounds = selectionBounds();
      if (bounds && contains(inflate(bounds, 6 / camera.z), start)) {
        gesture = { ...base, kind: 'move', start, bounds, delta: { x: 0, y: 0 } };
      } else {
        gesture = { ...base, kind: 'marquee', start, end: start };
      }
    } else if (tool === 'eraser' || temporaryErase) {
      selection = new Set();
      gesture = { ...base, kind: 'erase', last: start, marks: eraseAcross(page().marks, start, start) };
    } else {
      selection = new Set();
      const mark = {
        type: tool, color: tool === 'laser' ? '#ee3858' : brush.color, w: brush.width,
        dashed: tool !== 'laser' && brush.dashed, phase: 0, pts: [start],
      };
      if (shapeKinds.has(tool)) {
        mark.strokeStyle = brush.strokeStyle || (brush.dashed ? 'dashed' : 'solid');
        mark.dashed = mark.strokeStyle === 'dashed';
        if (brush.shapeFill) mark.fill = brush.shapeFill;
      }
      if (tool === 'fountain') {
        start.pressure = fountainPressure(event);
      } else if ((tool === 'pen' || tool === 'pencil') && !mark.dashed) {
        start.p = dynamicSampleWeight(event, start, null, 0, tool, camera.z);
      }
      if (tool === 'laser') {
        activeLaser = mark;
        lasers.push(mark);
        gesture = { ...base, kind: 'laser', lastSampleTime: event.timeStamp || performance.now() };
      } else {
        if (shapeKinds.has(tool)) mark.pts.push(start);
        gesture = {
          ...base,
          kind: 'draw',
          mark,
          lastSampleTime: event.timeStamp || performance.now(),
          predictedPts: [],
        };
        if (brushKinds.has(tool)) {
          scheduleHoldSnap(start);
        }
      }
    }
    requestDraw();
  }

  function pointerEnd(event, canceled) {
    if (!pointerGroup.has(event.pointerId)) return;
    if (!canceled && !pinch) updatePointer(event);
    pointerGroup.delete(event.pointerId);
    if (pinch) {
      if (pointerGroup.size >= 2) startPinch();
      else if (!pointerGroup.size) {
        pinch = null;
        if (sceneReflowTimer) {
          clearTimeout(sceneReflowTimer);
          sceneReflowTimer = 0;
          invalidateScene();
        }
      }
      notify(false);
      requestDraw();
      return;
    }
    if (!gesture || gesture.pointer !== event.pointerId) return;
    clearHoldSnap();
    const finished = gesture;
    finished.predictedPts = [];
    gesture = null;
    if (finished.kind === 'join') {
      if (!canceled) finishJoin(finished);
      requestDraw();
      return;
    }
    if (finished.kind === 'pan') {
      if (sceneReflowTimer) {
        clearTimeout(sceneReflowTimer);
        sceneReflowTimer = 0;
        invalidateScene();
      }
      notify(false);
      requestDraw();
      return;
    }
    if (finished.kind === 'laser') {
      activeLaser = null;
      requestDraw();
      return;
    }
    if (canceled) {
      if (finished.beforeNote) {
        note = finished.beforeNote;
        invalidateScene();
      }
      notify(false);
      requestDraw();
      return;
    }
    if (finished.kind === 'bg-pan' || finished.kind === 'bg-stretch') {
      if (finished.kind === 'bg-stretch' &&
          !canShrinkGaps(finished.beforeNote.pages[finished.beforeNote.pageIndex], page().bg)) {
        note = finished.beforeNote;
        changed();
        return;
      }
      if (finished.beforeNote && finished.beforeNote !== note) {
        undoStack.push(finished.beforeNote);
        if (undoStack.length > 45) undoStack.shift();
        redoStack = [];
      }
      changed({ save: true, scene: true, lib: false });
      return;
    }
    if (finished.kind === 'text-box') {
      const box = rectangle(finished.start, finished.end);
      const dragW = box.right - box.left;
      const dragH = box.bottom - box.top;
      const w = dragW > 36 ? clamp(dragW, 80, paperWidth - box.left - 12) : Math.min(260, paperWidth - box.left - 16);
      const h = dragH > 28 ? dragH : 46;
      const newMark = {
        type: 'text',
        text: '',
        x: clamp(box.left, 8, paperWidth - 80),
        y: Math.max(8, box.top),
        w: Math.max(80, w),
        h,
        fontSize: Math.round(clamp(brush.width * 3 + 12, 16, 36)),
        color: brush.color || '#1e3a8a',
        bold: false,
        italic: false,
        rot: 0,
      };
      openTextEditorFor(newMark, true);
      return;
    }
    if ((finished.kind === 'scale' || finished.kind === 'rotate') && finished.previewMap?.size) {
      const nextSelection = new Set();
      const marks = page().marks.map(m => {
        if (!finished.previewMap.has(m)) return m;
        const transformed = finished.previewMap.get(m);
        nextSelection.add(transformed);
        return transformed;
      });
      selection = nextSelection;
      commit(withPage(p => ({
        ...p,
        marks,
        height: Math.max(p.height, (effectiveBoundsOf(nextSelection)?.bottom ?? 0) + 280),
      })));
      return;
    }
    if (finished.kind === 'draw') {
      const mark = finished.mark;
      const shape = shapeKinds.has(mark.type);
      if (!shape || length(subtract(mark.pts[0], mark.pts.at(-1))) > 1 / camera.z) {
        const pts = shape ? mark.pts
          : mark.type === 'fountain'
            ? fountainPoints(mark.pts, false)
            : hasVariableStroke(mark) ? taperStrokeEnds(mark.pts) : mark.pts;
        const complete = { ...mark, pts, smooth: true };
        commit(withPage(p => ({
          ...p,
          marks: [...p.marks, complete],
          height: Math.max(p.height, markGeometry(complete).bounds.bottom + 280),
        })));
        return;
      }
    }
    if (finished.kind === 'erase' && finished.marks !== page().marks) {
      commit(withPage(p => ({ ...p, marks: finished.marks })));
      return;
    }
    if (finished.kind === 'marquee') {
      const box = rectangle(finished.start, finished.end);
      if (length(subtract(finished.start, finished.end)) < 3 / camera.z) {
        const point = inflate(box, 5 / camera.z);
        const mark = page().marks.findLast(m => hitsRectangle(m, point));
        selection = new Set(mark ? [mark] : []);
      } else {
        selection = new Set(page().marks.filter(m => hitsRectangle(m, box)));
      }
      changed({ save: false, scene: false, lib: false });
      return;
    }
    if (finished.kind === 'move' && length(finished.delta) > 0.5 / camera.z) {
      const moved = new Set();
      const marks = page().marks.map(mark => {
        if (!selection.has(mark)) return mark;
        const result = (mark.type === 'image' || mark.type === 'text')
          ? { ...mark, x: mark.x + finished.delta.x, y: mark.y + finished.delta.y }
          : {
            ...mark,
            pts: mark.pts.map(point => ({ ...point, ...add(point, finished.delta) })),
          };
        moved.add(result);
        return result;
      });
      selection = moved;
      commit(withPage(p => ({
        ...p,
        marks,
        height: Math.max(p.height, (selectionBounds()?.bottom ?? 0) + 280),
      })));
      return;
    }
    requestDraw();
  }

  function cancelInteraction() {
    if (gesture?.beforeNote) { note = gesture.beforeNote; invalidateScene(); }
    clearHoldSnap();
    activeLaser = null;
    gesture = null;
    pointerGroup.clear();
    pinch = null;
  }

  function clearSelection() {
    cancelInteraction();
    selection = new Set();
    changed({ scene: false });
  }

  function deleteSelection() {
    if (!selection.size) return false;
    cancelInteraction();
    const marks = page().marks.filter(mark => !selection.has(mark));
    selection = new Set();
    commit(withPage(p => ({ ...p, marks })));
    return true;
  }

  function duplicateSelection() {
    if (!selection.size) return false;
    cancelInteraction();
    const offset = { x: 24, y: 24 };
    const clones = [];
    const marks = page().marks.map(mark => {
      if (!selection.has(mark)) return mark;
      const clone = (mark.type === 'image' || mark.type === 'text')
        ? { ...mark, x: mark.x + offset.x, y: mark.y + offset.y }
        : {
          ...mark,
          pts: mark.pts.map(point => ({ ...point, ...add(point, offset) })),
        };
      clones.push(clone);
      return mark;
    });
    const nextMarks = [...marks, ...clones];
    selection = new Set(clones);
    commit(withPage(p => ({
      ...p,
      marks: nextMarks,
      height: Math.max(p.height, (selectionBounds()?.bottom ?? 0) + 280),
    })));
    return true;
  }

  function restyleSelection({ color, width: size } = {}) {
    if (!selection.size) return false;
    const nextColor = typeof color === 'string' && color ? color : null;
    const nextWidth = Number.isFinite(size) ? clamp(size, 0.4, 60) : null;
    if (!nextColor && nextWidth === null) return false;
    let changedAny = false;
    const nextSelection = new Set();
    const marks = page().marks.map(mark => {
      if (!selection.has(mark)) return mark;
      if (mark.type === 'image') {
        nextSelection.add(mark);
        return mark;
      }
      const patch = {};
      if (nextColor && mark.color !== nextColor) patch.color = nextColor;
      if (nextWidth !== null && mark.type !== 'text' && mark.w !== nextWidth) patch.w = nextWidth;
      if (!Object.keys(patch).length) {
        nextSelection.add(mark);
        return mark;
      }
      changedAny = true;
      const updated = { ...mark, ...patch };
      nextSelection.add(updated);
      return updated;
    });
    if (!changedAny) return false;
    selection = nextSelection;
    commit(withPage(p => ({ ...p, marks })));
    return true;
  }

  function addPage(after = true) {
    cancelInteraction();
    selection = new Set();
    const cur = page();
    const insertAt = after ? note.pageIndex + 1 : note.pageIndex;
    const pages = [...note.pages];
    pages.splice(insertAt, 0, blankPage(cur.paper, cur.paperColor, cur.lineColor));
    pushHistory();
    note = { ...note, pages, pageIndex: insertAt };
    camera = fittedCamera();
    changed({ save: true, scene: true, lib: true });
  }

  function deletePage() {
    if (note.pages.length <= 1) return false;
    cancelInteraction();
    selection = new Set();
    const pages = note.pages.filter((_, i) => i !== note.pageIndex);
    const pageIndex = Math.min(note.pageIndex, pages.length - 1);
    pushHistory();
    note = { ...note, pages, pageIndex };
    camera = fittedCamera();
    changed({ save: true, scene: true, lib: true });
    return true;
  }

  function goToPage(index) {
    if (!Number.isInteger(index) || index < 0 || index >= note.pages.length) return;
    if (index === note.pageIndex) return;
    cancelInteraction();
    selection = new Set();
    note = { ...note, pageIndex: index };
    camera = fittedCamera();
    changed({ save: true, scene: true, lib: false });
  }

  function insertImageFile(file, { at } = {}) {
    const isImg = file && (file.type?.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(file.name || ''));
    if (!isImg) return Promise.reject(new Error('Không phải ảnh'));
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Không đọc được ảnh'));
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxW = paperWidth - 80;
          const imgScale = Math.min(1, maxW / img.width, 600 / img.height);
          const w = Math.round(img.width * imgScale);
          const h = Math.round(img.height * imgScale);
          const visTop = Math.max(40, -camera.y / camera.z + 40);
          const x = at?.x !== undefined
            ? clamp(at.x - w / 2, 20, paperWidth - w - 20)
            : Math.round((paperWidth - w) / 2);
          const y = at?.y !== undefined ? Math.max(20, at.y - h / 2) : visTop;
          const mark = {
            type: 'image',
            src: reader.result,
            x,
            y,
            w, h, rot: 0,
          };
          selection = new Set([mark]);
          commit(withPage(p => ({
            ...p,
            marks: [...p.marks, mark],
            height: Math.max(p.height, mark.y + mark.h + 280),
          })));
          resolve(mark);
        };
        img.onerror = () => reject(new Error('Ảnh không hợp lệ'));
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function safeFilename() {
    return note.title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').trim() || 'InkStudy';
  }

  function pageUsedHeight(p) {
    let maxBottom = Math.round(paperWidth * 1.4142);
    for (const mark of p.marks) {
      const b = markGeometry(mark).bounds;
      if (Number.isFinite(b?.bottom)) maxBottom = Math.max(maxBottom, b.bottom + 60);
    }
    if (p.bg?.src) {
      const gapSum = sortedGaps(p.bg).reduce((s, g) => s + g.amount, 0);
      maxBottom = Math.max(maxBottom, (p.bg.y || 0) + contentHeight(p.bg) + gapSum + 40);
    }
    return Math.min(p.height, Math.ceil(maxBottom));
  }

  function backgroundLayerBounds(bg) {
    if (!bg?.src) return [];
    const layers = bg.layers?.length ? bg.layers : [bg];
    const gaps = sortedGaps(bg);
    let offset = bg.y || 0;
    let sourceY = 0;
    let gapIndex = 0;
    return layers.map(layer => {
      // A gap exactly between two source pages belongs to neither page.
      while (gapIndex < gaps.length && gaps[gapIndex].at <= sourceY) {
        offset += gaps[gapIndex++].amount;
      }
      const top = sourceY + offset;
      sourceY += (layer.h || getImage(layer.src).naturalHeight) * (bg.scaleY || 1);
      while (gapIndex < gaps.length && gaps[gapIndex].at < sourceY) {
        offset += gaps[gapIndex++].amount;
      }
      return { top, bottom: sourceY + offset };
    });
  }

  function pdfPageSlices(p, a4Height, layers) {
    const occupied = [];
    for (const mark of p.marks) {
      const { left, right, top, bottom } = markGeometry(mark).bounds;
      if (bottom < 0 || right < 0 || left > paperWidth) continue;
      // Leave clearance for antialiasing and the ends of nearby pen strokes.
      occupied.push({ top: Math.max(0, Math.floor(top - 4)), bottom: Math.ceil(bottom + 4) });
    }
    for (const { top, bottom } of layers) {
      if (bottom > Math.max(0, top)) occupied.push({ top: Math.max(0, top), bottom });
    }

    occupied.sort((a, b) => a.top - b.top);
    const spans = [];
    for (const span of occupied) {
      const previous = spans[spans.length - 1];
      if (previous && span.top < previous.bottom) {
        previous.bottom = Math.max(previous.bottom, span.bottom);
      } else {
        spans.push(span);
      }
    }

    // The PDF page begins and ends at content bounds. Empty space at a break
    // belongs to neither page, while spacing within a slice stays intact.
    const slices = [];
    for (const span of spans) {
      const current = slices[slices.length - 1];
      if (current && span.bottom - current.top <= a4Height + 80) {
        current.bottom = span.bottom;
      } else {
        slices.push({ ...span });
      }
    }
    return slices.length ? slices : [{ top: 0, bottom: Math.min(p.height, a4Height) }];
  }

  async function warmPdfForExport(p, outScale, start, end) {
    if (!p.bg?.pdfId || !p.bg.layers?.length || start >= end) return;
    const effectiveScale = outScale * (p.bg.scaleX || 1);
    if (effectiveScale <= 1.2) return;
    const targetMul = effectiveScale <= 2.1 ? 2 : effectiveScale <= 3.3 ? 3 : 4.5;
    const doc = await getPdfDocById(p.bg.pdfId);
    if (!doc) return;
    for (let idx = start; idx < end; idx++) {
      const key = `${p.bg.pdfId}:${p.bg.pdfPages?.[idx] ?? (idx + 1)}:${targetMul}`;
      if (hiResPdfCache.has(key)) continue;
      const pageNum = p.bg.pdfPages?.[idx] ?? (idx + 1);
      const pdfPage = await doc.getPage(pageNum);
      const unscaled = pdfPage.getViewport({ scale: 1 });
      const pdfScale = (p.bg.layers[idx].w || (paperWidth - 40)) / unscaled.width;
      const rawViewport = pdfPage.getViewport({ scale: pdfScale * targetMul });
      const shrink = Math.min(1, 4096 / Math.max(rawViewport.width, rawViewport.height));
      const viewport = shrink < 1
        ? pdfPage.getViewport({ scale: pdfScale * targetMul * shrink })
        : rawViewport;
      const outCanvas = document.createElement('canvas');
      outCanvas.width = Math.ceil(viewport.width);
      outCanvas.height = Math.ceil(viewport.height);
      const c = outCanvas.getContext('2d', { alpha: false });
      await pdfPage.render({ canvasContext: c, viewport }).promise;
      hiResPdfCache.set(key, outCanvas);
      if (hiResPdfCache.size > 14) {
        const oldest = hiResPdfCache.keys().next().value;
        hiResPdfCache.delete(oldest);
      }
    }
  }

  function renderPageSliceToCanvas(p, sliceTop, sliceHeight, outScale = 1.5) {
    const out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(paperWidth * outScale));
    out.height = Math.max(1, Math.round(sliceHeight * outScale));
    const c = out.getContext('2d', { alpha: false });
    c.fillStyle = p.paperColor || defaultPaperColor;
    c.fillRect(0, 0, out.width, out.height);
    c.setTransform(out.width / paperWidth, 0, 0, out.height / sliceHeight, 0, 0);
    c.translate(0, -sliceTop);
    const sliceView = { left: 0, right: paperWidth, top: sliceTop, bottom: sliceTop + sliceHeight, exporting: true };
    paintPageSurface(c, p, sliceView, outScale);
    for (const mark of p.marks) {
      if (overlaps(markGeometry(mark).bounds, sliceView)) paintMark(c, mark, { paper: p });
    }
    return out;
  }

  function buildPdfBlob(slides, a4) {
    const enc = new TextEncoder();
    const chunks = [];
    let offset = 0;
    const pushBytes = (bytes) => {
      chunks.push(bytes);
      offset += bytes.length;
    };
    const pushStr = (str) => pushBytes(enc.encode(str));

    pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

    const offsets = [0];
    const totalPages = slides.length;
    const pageIds = [];
    for (let i = 0; i < totalPages; i++) pageIds.push(3 + i * 3);

    const writeObj = (id, bodyStr, streamBytes = null) => {
      offsets[id] = offset;
      pushStr(`${id} 0 obj\n${bodyStr}`);
      if (streamBytes) {
        pushStr('\nstream\n');
        pushBytes(streamBytes);
        pushStr('\nendstream');
      }
      pushStr('\nendobj\n');
    };

    writeObj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    writeObj(2, `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${totalPages} >>`);

    for (let i = 0; i < totalPages; i++) {
      const { bytes, width: pxW, height: pxH } = slides[i];
      const ptW = 595.28;
      const naturalH = Math.round((pxH / pxW) * ptW * 100) / 100;
      const ptH = a4 ? 841.89 : naturalH;
      const imageH = Math.min(naturalH, ptH);
      const imageW = ptW * imageH / naturalH;
      const pageId = 3 + i * 3;
      const contentId = 4 + i * 3;
      const imgId = 5 + i * 3;
      const contentStream = `q ${imageW} 0 0 ${imageH} ${(ptW - imageW) / 2} ${ptH - imageH} cm /Im0 Do Q`;

      writeObj(
        pageId,
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>`,
      );
      writeObj(contentId, `<< /Length ${contentStream.length} >>`, enc.encode(contentStream));
      writeObj(
        imgId,
        `<< /Type /XObject /Subtype /Image /Width ${pxW} /Height ${pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>`,
        bytes,
      );
    }

    const xrefOffset = offset;
    const totalObjs = 2 + totalPages * 3 + 1;
    pushStr(`xref\n0 ${totalObjs}\n0000000000 65535 f\r\n`);
    for (let id = 1; id < totalObjs; id++) {
      pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n\r\n`);
    }
    pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);
    return new Blob(chunks, { type: 'application/pdf' });
  }

  async function prepareExportImages(p, start = 0, end, top = 0, bottom = Infinity) {
    const images = p.marks.filter(mark => {
      if (mark.type !== 'image') return false;
      const bounds = markGeometry(mark).bounds;
      return bounds.bottom >= top && bounds.top <= bottom;
    });
    if (p.bg?.src) images.push(...(p.bg.layers?.length ? p.bg.layers.slice(start, end) : [p.bg]));
    await Promise.all(images.map(async ({ src }) => {
      const img = getImage(src);
      if (img.complete && img.naturalWidth) return;
      try {
        await img.decode();
      } catch {
        throw new Error('Không thể tải ảnh trong ghi chú. Hãy kiểm tra ảnh rồi xuất lại.');
      }
    }));
  }

  async function collectExportSlides(outScale = 1.6, jpegQuality = 0.9, { needBytes = true, needDataUrl = false } = {}) {
    const a4SliceH = Math.round(paperWidth * 1.4142);
    const slides = [];
    async function encodeSlice(outCanvas) {
      const slide = { width: outCanvas.width, height: outCanvas.height };
      if (needBytes) {
        const blob = await new Promise(resolve => outCanvas.toBlob(resolve, 'image/jpeg', jpegQuality));
        if (!blob) throw new Error('Không thể tạo ảnh trang PDF.');
        slide.bytes = new Uint8Array(await blob.arrayBuffer());
      }
      if (needDataUrl) {
        slide.dataUrl = outCanvas.toDataURL('image/jpeg', jpegQuality);
      }
      trimImageCache();
      return slide;
    }
    for (const p of note.pages) {
      const layers = backgroundLayerBounds(p.bg);
      let layerIndex = 0;
      const slices = pdfPageSlices(p, a4SliceH, layers);
      for (const { top, bottom } of slices) {
        const sliceHeight = bottom - top;
        const scale = Math.min(outScale, 4096 / sliceHeight);
        while (layerIndex < layers.length && layers[layerIndex].bottom <= top) layerIndex++;
        const firstLayer = layerIndex;
        while (layerIndex < layers.length && layers[layerIndex].top < bottom) layerIndex++;
        // Keep the current slice in the bounded high-resolution cache until it is encoded.
        await warmPdfForExport(p, scale, firstLayer, layerIndex).catch(() => {});
        await prepareExportImages(p, firstLayer, layerIndex, top, bottom);
        slides.push(await encodeSlice(renderPageSliceToCanvas(p, top, sliceHeight, scale)));
      }
    }
    return slides;
  }

  async function exportPng() {
    const p = page();
    const filename = `${safeFilename()}-trang${note.pageIndex + 1}.png`;
    const usedHeight = pageUsedHeight(p);
    const outScale = Math.min(2, (pixelRatio || 1) * 1.5, 16000 / usedHeight);
    if (outScale < 0.5) throw new Error('Trang quá dài để xuất một ảnh rõ nét. Hãy chọn Xuất PDF để giữ đủ nội dung.');
    await prepareExportImages(p);
    await warmPdfForExport(p, outScale, 0, p.bg?.layers?.length || 0).catch(() => {});
    const out = renderPageSliceToCanvas(p, 0, pageUsedHeight(p), outScale);
    trimImageCache();
    const blob = await new Promise(resolve => out.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Không thể tạo ảnh PNG.');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = filename;
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return blob;
  }

  async function exportPdf({ a4 = true } = {}) {
    const filename = `${safeFilename()}.pdf`;
    const slides = await collectExportSlides(1.8, 0.9, { needBytes: true, needDataUrl: false });
    const pdfBlob = buildPdfBlob(slides, a4);
    const url = URL.createObjectURL(pdfBlob);
    const link = document.createElement('a');
    link.download = filename;
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return pdfBlob;
  }

  async function printPdf() {
    const title = safeFilename();
    const printWin = window.open('', '_blank');
    if (!printWin) throw new Error('Trình duyệt chặn cửa sổ in. Hãy cho phép popup để in.');
    let slides;
    try {
      slides = await collectExportSlides(1.5, 0.92, { needBytes: false, needDataUrl: true });
    } catch (error) {
      printWin.close();
      throw error;
    }
    const body = slides.map(s => `<div class="print-page"><img src="${s.dataUrl}" alt=""></div>`).join('');
    printWin.document.write(`<!doctype html><html><head><title></title>
      <style>@page{size:A4;margin:10mm} body{margin:0} .print-page{break-inside:avoid}
      .print-page + .print-page{break-before:page}
      img{width:100%;max-height:275mm;object-fit:contain;object-position:center top;display:block}</style></head>
      <body>${body}<script>onload=()=>{print();setTimeout(()=>close(),800)}<\/script></body></html>`);
    printWin.document.title = title;
    printWin.document.close();
    return true;
  }

  let spaceHeld = false;
  function spaceDown(event) {
    if (event.code !== 'Space' || event.defaultPrevented) return;
    if (event.target instanceof Element && event.target.closest('input, textarea, select, button, [contenteditable=true]')) return;
    if (tool === 'laser' && lasers.length) {
      event.preventDefault();
      lasers = [];
      activeLaser = null;
      requestDraw();
      return;
    }
    if (event.target instanceof Element &&
      (event.target === document.body || stage.contains(event.target))) {
      event.preventDefault();
      spaceHeld = true;
    }
  }

  canvas.addEventListener('pointerdown', pointerDown);
  canvas.addEventListener('pointermove', event => {
    if (pointerGroup.has(event.pointerId)) updatePointer(event);
    else updateHoverCursor(event);
  });
  canvas.addEventListener('dblclick', event => {
    if (editingTextMark) return;
    const world = model(local(event));
    const box = inflate(rectangle(world, world), 5 / camera.z);
    const hitText = page().marks.findLast(m => m.type === 'text' && hitsRectangle(m, box));
    if (hitText) openTextEditorFor(hitText, false);
  });
  canvas.addEventListener('pointerup', event => pointerEnd(event, false));
  canvas.addEventListener('pointercancel', event => pointerEnd(event, true));
  canvas.addEventListener('lostpointercapture', event => pointerEnd(event, true));
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    if (gesture && gesture.kind !== 'pan') return;
    syncCanvasBox();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1;
    if (event.ctrlKey || event.metaKey) {
      zoomAt(Math.exp(-event.deltaY * unit * 0.002), local(event), true);
    } else {
      setCamera({ ...camera, x: camera.x - event.deltaX * unit, y: camera.y - event.deltaY * unit }, false, true);
    }
  }, { passive: false });
  window.addEventListener('scroll', syncCanvasBox, { passive: true });
  window.addEventListener('keydown', spaceDown);
  window.addEventListener('keyup', event => {
    if (event.code === 'Space') spaceHeld = false;
  });
  window.addEventListener('blur', () => {
    spaceHeld = false;
    cancelInteraction();
    requestDraw();
  });
  window.addEventListener('pagehide', persist);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') persist();
  });
  const layoutObserver = new ResizeObserver(resize);
  layoutObserver.observe(stage);
  if (ribbon) layoutObserver.observe(ribbon, { box: 'border-box' });
  resize();

  const pdfRoot = new URL('./vendor/pdfjs-5.6.205/', import.meta.url).href;
  function pdfOptions(buffer) {
    return { data: buffer.slice(0), cMapUrl: pdfRoot + 'cmaps/', cMapPacked: true,
      standardFontDataUrl: pdfRoot + 'standard_fonts/', wasmUrl: pdfRoot + 'wasm/' };
  }

  async function loadPdfjs() {
    if (window.__inkPdfjs) return window.__inkPdfjs;
    const pdfjs = await import(pdfRoot + 'pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = pdfRoot + 'pdf.worker.min.mjs';
    window.__inkPdfjs = pdfjs;
    return pdfjs;
  }

  async function renderPdfPage(pdf, pageNumber, maxWidth = paperWidth - 40, signal) {
    const pdfPage = await pdf.getPage(pageNumber);
    const unscaled = pdfPage.getViewport({ scale: 1 });
    const pdfScale = maxWidth / unscaled.width;
    const viewport = pdfPage.getViewport({ scale: pdfScale * 1.2 });
    const outCanvas = document.createElement('canvas');
    outCanvas.width = Math.floor(viewport.width);
    outCanvas.height = Math.floor(viewport.height);
    const c = outCanvas.getContext('2d', { alpha: false });
    signal?.throwIfAborted();
    const task = pdfPage.render({ canvasContext: c, viewport });
    const cancel = () => task.cancel();
    signal?.addEventListener('abort', cancel, { once: true });
    try { await task.promise; }
    finally { signal?.removeEventListener('abort', cancel); }
    return {
      src: outCanvas.toDataURL('image/jpeg', 0.76),
      w: maxWidth,
      h: unscaled.height * pdfScale,
    };
  }

  async function inspectPdfFile(file) {
    if (!file || (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name || ''))) {
      throw new Error('Vui lòng chọn file PDF.');
    }
    const pdfjs = await loadPdfjs();
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjs.getDocument(pdfOptions(buffer)).promise;
    return {
      pdf,
      buffer,
      numPages: pdf.numPages,
      name: (file.name || 'PDF').replace(/\.pdf$/i, '') || 'PDF',
    };
  }

  async function importPdfPages(pdf, name, pageNumbers, { target = 'new-note', buffer = null, onProgress, signal } = {}) {
    const selected = Array.isArray(pageNumbers) ? [...new Set(pageNumbers)] : [];
    if (selected.some(n => !Number.isInteger(n) || n < 1 || n > pdf.numPages)) throw new Error('Số trang PDF không hợp lệ.');
    const sourceId = noteId;
    const sourcePage = page();
    const layers = [];
    let totalH = 0;
    let pageW = paperWidth - 40;
    for (let idx = 0; idx < selected.length; idx++) {
      const pageNum = selected[idx];
      if (typeof onProgress === 'function') onProgress(idx + 1, selected.length, pageNum);
      signal?.throwIfAborted();
      const rendered = await renderPdfPage(pdf, pageNum, pageW, signal);
      layers.push({ src: rendered.src, w: rendered.w, h: rendered.h });
      pageW = rendered.w;
      totalH += rendered.h;
      if (idx % 2 === 1) await new Promise(r => setTimeout(r, 0));
    }
    if (!layers.length) throw new Error('Không có trang PDF nào được chọn.');

    signal?.throwIfAborted();
    let pdfId = null;
    if (buffer) {
      pdfId = uid('pdf');
      await idbSavePdf(pdfId, buffer);
      if (signal?.aborted || noteId !== sourceId || (target === 'current-page' && page() !== sourcePage)) {
        await idbDeletePdf(pdfId);
        signal?.throwIfAborted();
        throw new Error('Trang đã thay đổi. Vui lòng chèn lại PDF.');
      }
      rememberPdf(pdfId, pdf);
    }

    const margin = 20;
    const continuousHeight = Math.max(3200, margin + totalH + 280);
    const bgData = {
      src: layers[0].src,
      layers,
      pdfId,
      pdfPages: selected,
      x: margin,
      y: margin,
      scaleX: 1,
      scaleY: 1,
      w: pageW,
      h: totalH,
      gaps: [],
    };

    if (target === 'new-note') {
      const nbId = library.notes.find(n => n.id === noteId)?.notebookId || library.notebooks[0].id;
      cancelInteraction();
      persist();
      const id = uid('note');
      const cur = page();
      const newPage = {
        paper: 'blank',
        paperColor: cur.paperColor || defaultPaperColor,
        lineColor: cur.lineColor || defaultLineColor,
        height: continuousHeight,
        marks: [],
        bg: bgData,
      };
      const entry = {
        id,
        notebookId: nbId,
        title: name || 'PDF',
        pages: [newPage],
        pageIndex: 0,
        updatedAt: Date.now(),
      };
      library = {
        ...library,
        notes: [...library.notes, entry],
        activeNoteId: id,
      };
      noteId = id;
      note = noteFromEntry(entry);
      camera = fittedCamera();
      placeInitialCamera = true;
      selection = new Set();
      undoStack = [];
      redoStack = [];
      pendingSave = true;
      persist();
      invalidateScene();
      notify(true);
      requestDraw();
    } else {
      commit(withPage(p => ({
        ...p,
        paper: 'blank',
        height: Math.max(p.height, continuousHeight),
        bg: bgData,
      })));
    }
    return { pageCount: layers.length };
  }

  async function importPdfFile(file, options = {}) {
    const info = await inspectPdfFile(file);
    const pages = options.pages || Array.from({ length: Math.min(info.numPages, 30) }, (_, i) => i + 1);
    return importPdfPages(info.pdf, info.name, pages, { ...options, buffer: info.buffer });
  }

  function setBackgroundTransform() {
    if (!page().bg) return false;
    commit(withPage(p => ({ ...p, bg: { ...p.bg, scaleX: 1, scaleY: 1, x: 20, y: 20, gaps: [] }, height: Math.max(p.height, (p.bg.h || 0) + 220) })));
    return true;
  }

  function clearBackground() {
    if (!page().bg) return false;
    commit(withPage(p => ({ ...p, bg: null })));
    return true;
  }

  function switchToNote(id) {
    if (id === noteId) return false;
    const target = library.notes.find(n => n.id === id);
    if (!target) return false;
    cancelInteraction();
    if (library.notes.some(n => n.id === noteId)) {
      persist();
    } else {
      clearTimeout(saveTimer);
      clearTimeout(cameraTimer);
      cameraTimer = 0;
      pendingSave = false;
    }
    noteId = target.id;
    note = noteFromEntry(target);
    trimImageCache();
    camera = viewForScreen(library.cameras?.[noteId]);
    placeInitialCamera = !library.cameras?.[noteId];
    selection = new Set();
    undoStack = [];
    redoStack = [];
    library = { ...library, activeNoteId: noteId };
    writeLibraryAsync(library);
    libraryDirty = true;
    invalidateScene();
    notify(true);
    requestDraw();
    return true;
  }

  function createNotebook(name = 'Sổ mới', { empty = false } = {}) {
    const nb = { id: uid('nb'), name: String(name || 'Sổ mới').trim() || 'Sổ mới', createdAt: Date.now() };
    library = { ...library, notebooks: [...library.notebooks, nb] };
    if (empty) {
      persist();
      writeLibraryAsync(library);
      notify(true);
    } else createNote(nb.id);
    return nb;
  }

  function renameNotebook(id, name) {
    const next = String(name || '').trim();
    if (!next) return false;
    library = {
      ...library,
      notebooks: library.notebooks.map(nb => nb.id === id ? { ...nb, name: next } : nb),
    };
    writeLibraryAsync(library);
    libraryDirty = true;
    notify(true);
    return true;
  }

  function deleteNotebook(id) {
    if (!library.notebooks.some(nb => nb.id === id)) return false;
    persist();
    const notebooks = library.notebooks.filter(nb => nb.id !== id);
    const remainingNotes = library.notes.filter(n => n.notebookId !== id);
    // Keep a valid writing target even when deleting the last populated notebook.
    if (!notebooks.length) notebooks.push({ id: uid('nb'), name: 'Sổ mới', createdAt: Date.now() });
    if (!remainingNotes.length) remainingNotes.push({
      ...blankNote(), id: uid('note'), notebookId: notebooks[0].id, updatedAt: Date.now()
    });
    let activeNoteId = library.activeNoteId;
    if (!remainingNotes.some(n => n.id === activeNoteId)) activeNoteId = remainingNotes[0].id;
    const cameras = { ...library.cameras };
    for (const entry of library.notes) {
      if (entry.notebookId === id) delete cameras[entry.id];
    }
    const trash = moveToTrash(library.notes.filter(n => n.notebookId === id));
    library = { ...library, notebooks, notes: remainingNotes, activeNoteId, cameras, trash };
    writeLibraryAsync(library);
    libraryDirty = true;
    if (activeNoteId !== noteId) switchToNote(activeNoteId);
    else notify(true);
    return true;
  }

  function createNote(notebookId) {
    const nbId = library.notebooks.some(nb => nb.id === notebookId)
      ? notebookId
      : (library.notes.find(n => n.id === noteId)?.notebookId || library.notebooks[0].id);
    cancelInteraction();
    persist();
    const id = uid('note');
    const blank = blankNote();
    const entry = {
      id,
      notebookId: nbId,
      title: blank.title,
      pages: blank.pages,
      pageIndex: 0,
      updatedAt: Date.now(),
    };
    library = {
      ...library,
      notes: [...library.notes, entry],
      activeNoteId: id,
    };
    writeLibraryAsync(library);
    noteId = id;
    note = noteFromEntry(entry);
    camera = fittedCamera();
    placeInitialCamera = true;
    selection = new Set();
    undoStack = [];
    redoStack = [];
    libraryDirty = true;
    invalidateScene();
    notify(true);
    requestDraw();
    return entry;
  }

  function moveToTrash(entries) {
    return [...entries.map(n => ({ ...n, deletedAt: Date.now(),
      oldBook: library.notebooks.find(nb => nb.id === n.notebookId)?.name })), ...(library.trash || [])];
  }

  function scheduleTrashCheck() {
    clearTimeout(trashTimer);
    scheduledTrash = library.trash;
    if (!scheduledTrash?.length) return;
    const first = scheduledTrash.reduce((time, entry) => Math.min(time, trashDeadline(entry)), Infinity);
    trashTimer = setTimeout(checkTrash, Math.max(0, Math.min(86400000, first - Date.now())));
  }

  // Retain the original snapshot for IndexedDB to remove unreferenced pages and PDF data.
  async function removeFromTrash(matches) {
    const original = library.trash || [];
    const remaining = original.filter(item => !matches(item));
    if (remaining.length === original.length) return false;
    library = { ...library, trash: remaining };
    const savedTrash = writeLibraryAsync(library);
    notify(true);
    window.dispatchEvent(new Event('ink-trash-changed'));
    const ok = await savedTrash;
    if (!ok && library.trash === remaining) {
      library = { ...library, trash: original };
      scheduledTrash = original;
      clearTimeout(trashTimer);
      if (!conflict) trashTimer = setTimeout(checkTrash, 60000);
      notify(true);
      window.dispatchEvent(new Event('ink-trash-changed'));
    }
    return ok;
  }

  function checkTrash() {
    if (conflict || initial.unavailable) return;
    const now = Date.now();
    if (library.trash?.some(item => trashDeadline(item) <= now)) {
      void removeFromTrash(item => trashDeadline(item) <= now);
    } else scheduleTrashCheck();
  }

  window.addEventListener('pageshow', checkTrash);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkTrash();
  });
  queueMicrotask(checkTrash);

  function restoreDeleted(id) {
    checkTrash();
    const removed = library.trash?.find(n => n.id === id);
    if (!removed) return;
    persist();
    const { deletedAt, oldBook, ...entry } = removed;
    if (!library.notebooks.some(nb => nb.id === entry.notebookId)) entry.notebookId = library.notebooks[0].id;
    library = { ...library, notes: [...library.notes, entry], trash: library.trash.filter(n => n.id !== id) };
    switchToNote(id);
    return true;
  }

  function emptyTrash() {
    return removeFromTrash(() => true);
  }

  function deleteNote(id) {
    if (library.notes.length <= 1) return false;
    persist();
    const nextNotes = library.notes.filter(n => n.id !== id);
    const cameras = { ...library.cameras };
    delete cameras[id];
    const activeNoteId = library.activeNoteId === id ? nextNotes[0].id : library.activeNoteId;
    const trash = moveToTrash(library.notes.filter(n => n.id === id));
    library = { ...library, notes: nextNotes, cameras, activeNoteId, trash };
    writeLibraryAsync(library);
    libraryDirty = true;
    if (id === noteId) switchToNote(activeNoteId);
    else notify(true);
    return true;
  }

  function renameNote(id, title) {
    const next = String(title || '').trim();
    if (!next) return false;
    library = {
      ...library,
      notes: library.notes.map(n => n.id === id ? { ...n, title: next, updatedAt: Date.now() } : n),
    };
    if (id === noteId) note = { ...note, title: next };
    writeLibraryAsync(library);
    libraryDirty = true;
    notify(true);
    return true;
  }

  async function collectPdfBlobs(pagesList) {
    const pdfBlobs = {};
    for (const p of pagesList) {
      const pdfId = p.bg?.pdfId;
      if (pdfId && !pdfBlobs[pdfId]) {
        const buf = await idbLoadPdf(pdfId).catch(() => null);
        if (buf) pdfBlobs[pdfId] = arrayBufferToBase64(buf);
      }
    }
    return pdfBlobs;
  }

  async function restorePdfBlobs(pdfBlobs, pagesList) {
    if (!pdfBlobs || typeof pdfBlobs !== 'object') pdfBlobs = {};
    const idMap = new Map();
    for (const [oldId, b64] of Object.entries(pdfBlobs)) {
      if (typeof b64 === 'string' && b64 && pagesList.some(p => p.bg?.pdfId === oldId)) {
        const newId = uid('pdf');
        await idbSavePdf(newId, base64ToArrayBuffer(b64));
        idMap.set(oldId, newId);
      }
    }
    for (const p of pagesList) {
      if (!p.bg?.pdfId) continue;
      if (idMap.has(p.bg.pdfId)) p.bg.pdfId = idMap.get(p.bg.pdfId);
      else delete p.bg.pdfId;
    }
  }

  async function exportBackup() {
    checkTrash();
    persist();
    const snapshot = library;
    const allPages = [...snapshot.notes, ...(snapshot.trash || [])].flatMap(n => n.pages);
    const pdfBlobs = await collectPdfBlobs(allPages);
    const payload = Object.keys(pdfBlobs).length ? { ...snapshot, pdfBlobs } : snapshot;
    return JSON.stringify(payload);
  }

  async function importBackup(jsonText, merge = false) {
    const parsed = JSON.parse(jsonText);
    let ok = sanitizeLibrary(parsed);
    if (!ok) throw new Error('File sao lưu không hợp lệ.');
    const now = Date.now();
    ok.trash = ok.trash.filter(item => trashDeadline(item) > now);
    await restorePdfBlobs(
      parsed?.pdfBlobs,
      [...ok.notes, ...ok.trash].flatMap(n => n.pages),
    );
    persist();
    if (merge) {
      const books = new Map(ok.notebooks.map(n => [n.id, uid('nb')]));
      const notes = ok.notes.map(n => ({ ...n, id: uid('note'), notebookId: books.get(n.notebookId) }));
      ok = { ...library, activeNoteId: notes[0].id,
        notebooks: [...library.notebooks, ...ok.notebooks.map(n => ({ ...n, id: books.get(n.id) }))],
        notes: [...library.notes, ...notes],
        trash: [...(library.trash || []), ...ok.trash.map(n => ({ ...n, id: uid('note'), notebookId: books.get(n.notebookId) }))] };
    }
    cancelInteraction();
    clearTimeout(saveTimer);
    clearTimeout(cameraTimer);
    cameraTimer = 0;
    pendingSave = false;
    library = ok;
    const writing = writeLibraryAsync(library);
    const target = activeEntry();
    noteId = target.id;
    note = noteFromEntry(target);
    camera = viewForScreen(library.cameras?.[noteId]);
    placeInitialCamera = !library.cameras?.[noteId];
    selection = new Set();
    undoStack = [];
    redoStack = [];
    libraryDirty = true;
    invalidateScene();
    notify(true);
    requestDraw();
    const success = await writing;
    if (!success) throw new Error('Đã mở bản sao lưu nhưng chưa lưu được vào thiết bị.');
    return true;
  }

  async function exportIsData({ share = false } = {}) {
    persist();
    const filename = `${safeFilename()}${share ? "-chia-se" : ""}.is`;
    const snapshot = note;
    const view = { ...camera, viewport: width, inset: pageTop };
    const pages = serializePages(snapshot.pages);
    const pdfBlobs = {};
    for (const p of pages) {
      const bg = p.bg;
      if (!bg?.pdfId) continue;
      // Never attach omitted pages. The selected page images are self-contained.
      const doc = share ? null : await getPdfDocById(bg.pdfId).catch(() => null);
      const full = doc && bg.pdfPages?.length === doc.numPages &&
        bg.layers?.length === doc.numPages && bg.pdfPages.every((n, i) => n === i + 1);
      if (full) Object.assign(pdfBlobs, await collectPdfBlobs([p]));
      if (!full || !Object.hasOwn(pdfBlobs, bg.pdfId)) {
        p.bg = { ...bg };
        delete p.bg.pdfId;
      }
    }
    const meta = library.notes.find(n => n.id === noteId);
    const payload = {
      format: 'ink-study-note',
      version: 2,
      savedAt: Date.now(),
      note: {
        title: snapshot.title,
        ...(!share && meta ? { subject: meta.subject, chapter: meta.chapter, tags: meta.tags, favorite: meta.favorite } : {}),
        pages,
        pageIndex: snapshot.pageIndex,
      },
      camera: view,
      pdfBlobs: Object.keys(pdfBlobs).length ? pdfBlobs : undefined,
    };
    return {
      filename,
      text: JSON.stringify(payload),
    };
  }

  async function importIsFile(rawText, fallbackName = '') {
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      throw new Error('Tệp .is bị lỗi hoặc không đúng định dạng.');
    }
    const rawNote = parsed?.format === 'ink-study-note' && parsed?.note
      ? parsed.note
      : (parsed && (Array.isArray(parsed.pages) || Array.isArray(parsed.marks)) ? parsed : null);
    if (!rawNote || (!Array.isArray(rawNote.pages) && !Array.isArray(rawNote.marks))) {
      throw new Error('Đây không phải tệp ghi chú .is hợp lệ của Ink Study.');
    }

    const normalized = normalizeNote(rawNote);
    if ((!normalized.title || normalized.title === 'Ghi chú mới') && fallbackName) {
      normalized.title = fallbackName.replace(/\.is$/i, '') || normalized.title;
    }

    // Restore embedded PDF buffers into IndexedDB with fresh IDs
    await restorePdfBlobs(parsed?.pdfBlobs, normalized.pages);

    const nbId = library.notes.find(n => n.id === noteId)?.notebookId || library.notebooks[0].id;
    cancelInteraction();
    persist();

    const id = uid('note');
    const entry = {
      id,
      notebookId: nbId,
      title: normalized.title,
      subject: typeof rawNote.subject === 'string' ? rawNote.subject : '',
      chapter: typeof rawNote.chapter === 'string' ? rawNote.chapter : '',
      tags: typeof rawNote.tags === 'string' ? rawNote.tags : '',
      favorite: !!rawNote.favorite,
      pages: normalized.pages,
      pageIndex: normalized.pageIndex,
      updatedAt: Date.now(),
    };
    const cam = parsed?.camera;
    const restoredCam = Number.isFinite(cam?.x) && Number.isFinite(cam?.y) && Number.isFinite(cam?.z)
      ? { x: cam.x, y: cam.y, z: clamp(cam.z, 0.22, 5), viewport: cam.viewport, inset: cam.inset }
      : fittedCamera();

    library = {
      ...library,
      notes: [...library.notes, entry],
      cameras: { ...library.cameras, [id]: restoredCam },
      activeNoteId: id,
    };
    writeLibraryAsync(library);
    noteId = id;
    note = noteFromEntry(entry);
    camera = viewForScreen(parsed?.camera ? restoredCam : null);
    placeInitialCamera = !parsed?.camera;
    selection = new Set();
    undoStack = [];
    redoStack = [];
    libraryDirty = true;
    invalidateScene();
    notify(true);
    requestDraw();
    return entry;
  }

  const drawing = {join:{color:'#e24436',dashed:false,remove:false,midpoints:true,intersections:true}};

  // Vertex numbers keep old .is files readable. Other endpoints use fractions
  // of the local bounding box, independent of zoom, position and rotation.
  function linkResolver(mark,vertices) {
    const {left,right,top,bottom}=rectangle(mark.pts[0],mark.pts.at(-1));
    return ref => Array.isArray(ref)
      ? {x:left+ref[0]*(right-left),y:top+ref[1]*(bottom-top)}
      : vertices[ref];
  }
  const joinCache=new WeakMap();
  function corners(mark) {
    const {midpoints,intersections}=drawing.join;
    const cached=joinCache.get(mark);
    if(cached && cached.midpoints===midpoints && cached.intersections===intersections) return cached.points;
    const {vertices,solidPolylines,dashedPolylines}=spatialGeometrySpec(mark);
    if(!vertices) return [];
    const {left,right,top,bottom}=rectangle(mark.pts[0],mark.pts.at(-1));
    if(right===left || bottom===top) return [];
    // Lift each plane of the drawing to its own depth so that projected
    // crossings of skew edges do not become construction points.
    const depths={
      cube:[0,0,0,0,1,1,1,1], prism:[0,0,0,1,1,1],
      pyramid:[0,0,0,0,1], tetrahedron:[0,0,0,1]
    };
    const v=vertices.map((p,i)=>[(p.x-left)/(right-left),(p.y-top)/(bottom-top),depths[mark.type][i]]);
    const edges=[];
    for(const path of [...solidPolylines,...dashedPolylines]) {
      for(let i=1;i<path.length;i++) edges.push({a:vertices.indexOf(path[i-1]),b:vertices.indexOf(path[i])});
    }
    const resolve=linkResolver(mark,vertices), center=shapeCenter(mark);
    const points=constructionPoints(v,edges,mark.links || [],drawing.join).map(({kind,ref})=>{
      if(Array.isArray(ref)) ref=ref.map(n=>clamp(n,0,1));
      return {...rotatePoint(resolve(ref),center,mark.rot),kind,ref};
    });
    joinCache.set(mark,{midpoints,intersections,points});
    return points;
  }
  function nearestCorner(points,pt) {
    let best=-1, radius=17/camera.z;
    points.forEach((p,i)=>{
      const d=length(subtract(pt,p));
      if(d<radius) {radius=d; best=i;}
    });
    return best;
  }
  function drawJoin(ctx,from,to,style,mark) {
    const w=clamp(mark.w,1.5,5);
    ctx.save();
    ctx.strokeStyle=style.color;
    ctx.lineWidth=w;
    ctx.lineCap='round';
    ctx.setLineDash(style.dashed?[w*3,w*2]:[]);
    ctx.beginPath();
    ctx.moveTo(from.x,from.y);
    ctx.lineTo(to.x,to.y);
    ctx.stroke();
    ctx.restore();
  }
  function drawJoinHandles(ctx,view) {
    const drag=gesture?.kind==='join'?gesture:null;
    if(drawing.join.remove) return;
    ctx.save();
    for(const mark of page().marks) {
      if(!spatialTypes.has(mark.type) || (drag && drag.mark!==mark) ||
          !overlaps(markGeometry(mark).bounds,view)) continue;
      const points=drag?.points || corners(mark);
      if(drag) drawJoin(ctx,points[drag.a],points[drag.b] || drag.end,drawing.join,mark);
      points.forEach((pt,i)=>{
        const hot=drag && (i===drag.a || i===drag.b);
        ctx.beginPath();
        ctx.arc(pt.x,pt.y,(hot?7:pt.kind==='vertex'?5:4)/camera.z,0,Math.PI*2);
        ctx.fillStyle=hot?drawing.join.color:'#fff';
        ctx.strokeStyle=hot?'#fff':pt.kind==='mid'?'#008465':pt.kind==='cross'?'#cb5400':'#0875bd';
        ctx.lineWidth=2/camera.z;
        ctx.fill();ctx.stroke();
      });
    }
    ctx.restore();
  }
  function startJoin(base,pt) {
    const marks=page().marks;
    let best=Infinity;
    for(let i=marks.length-1;i>=0;i--) {
      const mark=marks[i];
      if(!spatialTypes.has(mark.type) || !contains(inflate(markGeometry(mark).bounds,18/camera.z),pt)) continue;
      if(drawing.join.remove) {
        if(!mark.links?.length) continue;
        const resolve=linkResolver(mark,spatialGeometrySpec(mark).vertices);
        const world=ref=>rotatePoint(resolve(ref),shapeCenter(mark),mark.rot);
        mark.links.forEach(({a,b},index)=>{
          const d=distanceToSegment(pt,world(a),world(b));
          if(d<best && d<12/camera.z) {
            best=d;
            gesture={...base,kind:'join',mark,remove:index,origin:pt,end:pt};
          }
        });
      } else {
        const points=corners(mark);
        const a=nearestCorner(points,pt);
        if(a<0) continue;
        const d=length(subtract(points[a],pt));
        if(d<best) {
          best=d;
          gesture={...base,kind:'join',mark,points,a,b:a,end:pt};
        }
      }
    }
    requestDraw();
  }
  function finishJoin({mark,points,a,b,remove,origin,end}) {
    if(!page().marks.includes(mark)) return;
    const links=[...(mark.links || [])];
    if(remove!=null) {
      if(length(subtract(origin,end))>12/camera.z) return;
      links.splice(remove,1);
    } else {
      if(b<0 || a===b) return;
      if(a>b) [a,b]=[b,a];
      a=points[a].ref;
      b=points[b].ref;
      const {color,dashed}=drawing.join;
      const index=links.findIndex(l=>sameSegment(l,a,b));
      if(index<0 && links.length>=MAX_LINKS) return onMessage('Mỗi khối có thể có tối đa '+MAX_LINKS+' đường nối.');
      if(index<0) links.push({a,b,color,dashed});
      else {
        if(links[index].color===color && links[index].dashed===dashed) return;
        links[index]={a,b,color,dashed};
      }
    }
    commit(withPage(p=>({...p,marks:p.marks.map(m=>m===mark?{...m,links}:m)})));
  }
  return {
    drawing,
    setJoinStyle(style) {
      cancelInteraction();
      Object.assign(drawing.join,style);
      requestDraw();
    },
    catalog() {
      return { ...library, activeNoteId: noteId,
        notes: library.notes.map(n => n.id === noteId ? { ...n, ...note } : n) };
    },
    classify(id, fields) {
      persist();
      library = { ...library, notes: library.notes.map(n => n.id === id ? { ...n, ...fields } : n) };
      writeLibraryAsync(library);
      notify(true);
    },
    pdfLayerAt,
    getState: () => getState(true),
    setTool(next) {
      if (!tools.has(next) || next === tool) return;
      cancelInteraction();
      if (next !== 'laser' && lasers.length) {
        lasers = [];
        activeLaser = null;
      }
      tool = next;
      if (next !== 'select') selection = new Set();
      changed({ scene: false });
    },
    setBrush({ color, width: size, dashed, strokeStyle, shapeFill }) {
      if (typeof color === 'string') brush.color = color;
      if (Number.isFinite(size)) brush.width = clamp(size, 0.2, 60);
      if (typeof dashed === 'boolean') brush.dashed = dashed;
      if (typeof strokeStyle === 'string') brush.strokeStyle = strokeStyle;
      if (shapeFill === null || typeof shapeFill === 'string') brush.shapeFill = shapeFill;
    },
    setEraserSize(size) {
      if (Number.isFinite(size)) eraserSize = clamp(size, eraserSizes.min, eraserSizes.max);
    },
    setPalmRejection(enabled, manual = true) {
      palmAutoPrompted = manual || Boolean(enabled);
      palmRejection = Boolean(enabled);
      notify(false);
    },
    setPaper(paper) {
      if (!paperKinds.has(paper) || page().paper === paper) return;
      commit(withPage(p => ({ ...p, paper })));
    },
    setPaperStyle({ paper, paperColor, lineColor } = {}) {
      const cur = page();
      const nextPaper = paper && paperKinds.has(paper) ? paper : cur.paper;
      const nextPaperColor = paperColor ? normalizeColor(paperColor, cur.paperColor || defaultPaperColor) : (cur.paperColor || defaultPaperColor);
      const nextLineColor = lineColor ? normalizeColor(lineColor, cur.lineColor || defaultLineColor) : (cur.lineColor || defaultLineColor);
      if (nextPaper === cur.paper && nextPaperColor === cur.paperColor && nextLineColor === cur.lineColor) return;
      commit(withPage(p => ({ ...p, paper: nextPaper, paperColor: nextPaperColor, lineColor: nextLineColor })));
    },
    setTitle(title) {
      if (typeof title !== 'string' || title === note.title) return;
      note = { ...note, title };
      changed({ save: true, scene: false, lib: true });
    },
    finishTextEdit,
    restoreTextDraft({ original, mark, isNew }) {
      const target = !isNew && page().marks.find(m => m.type === 'text' &&
        m.x === original.x && m.y === original.y && m.text === original.text);
      const draft = sanitizeMarks([mark])[0];
      if (!draft || draft.type !== 'text') return;
      if (!target && page().marks.some(m => m.type === 'text' &&
          m.x === draft.x && m.y === draft.y && m.text === draft.text)) return;
      finishTextEdit(target || draft, draft);
    },
    undo: () => restore(undoStack, redoStack),
    redo: () => restore(redoStack, undoStack),
    clearSelection,
    deleteSelection,
    duplicateSelection,
    restyleSelection,
    addPage,
    deletePage,
    goToPage,
    getTocData() {
      const describePage = (p) => {
        const textMark = p.marks?.find(m => m.type === 'text' && m.text?.trim());
        if (textMark) return textMark.text.trim().replace(/\s+/g, ' ').slice(0, 42);
        const imgs = p.marks?.filter(m => m.type === 'image').length || 0;
        const marks = p.marks?.length || 0;
        if (p.bg?.layers?.length) return `Tài liệu PDF (${p.bg.layers.length} trang)${marks ? ` · ${marks} ghi chú` : ''}`;
        if (p.bg?.src) return `Trang nền ảnh/PDF${marks ? ` · ${marks} nét` : ''}`;
        if (imgs && marks === imgs) return `${imgs} hình ảnh`;
        if (marks) return `${marks} nét / hình vẽ`;
        return 'Trang chưa có nội dung';
      };
      const pages = note.pages.map((p, index) => ({
        index,
        number: index + 1,
        active: index === note.pageIndex,
        markCount: Array.isArray(p.marks) ? p.marks.length : 0,
        hasPdf: Boolean(p.bg?.pdfId || p.bg?.layers?.length || p.bg?.src),
        pdfPageCount: Array.isArray(p.bg?.layers) ? p.bg.layers.length : 0,
        paper: p.paper,
        snippet: describePage(p),
      }));
      const cur = page();
      const bg = cur.bg;
      const layers = [];
      if (bg && Array.isArray(bg.layers) && bg.layers.length) {
        const scaleY = bg.scaleY || 1;
        let contentY = 0;
        for (let i = 0; i < bg.layers.length; i++) {
          const h = (bg.layers[i].h || 0) * scaleY;
          const visualTop = visualYFromSource(bg, contentY);
          const visualBottom = visualYFromSource(bg, contentY + h);
          const sliceBox = { left: 0, right: paperWidth, top: visualTop, bottom: visualBottom };
          let sliceMarks = 0;
          let sliceText = '';
          for (const m of cur.marks) {
            if (!overlaps(markGeometry(m).bounds, sliceBox)) continue;
            sliceMarks++;
            if (!sliceText && m.type === 'text' && m.text?.trim()) {
              sliceText = m.text.trim().replace(/\s+/g, ' ').slice(0, 40);
            }
          }
          layers.push({
            index: i,
            pdfPage: bg.pdfPages?.[i] ?? (i + 1),
            visualTop,
            visualBottom,
            snippet: sliceText || (sliceMarks ? `${sliceMarks} ghi chú trên trang` : 'Chưa viết ghi chú'),
          });
          contentY += h;
        }
      }
      const activeLayerIndex = activePdfLayer(bg);
      const pdfId = bg?.pdfId || null;
      let pdfOutline = [];
      if (pdfId) {
        if (pdfOutlineCache.has(pdfId)) pdfOutline = pdfOutlineCache.get(pdfId);
        else loadPdfOutline(pdfId);
      }
      return {
        title: note.title,
        activePageIndex: note.pageIndex,
        pages,
        pdfLayers: layers.map(l => ({ ...l, active: l.index === activeLayerIndex })),
        pdfOutline,
      };
    },
    renderThumbnail(targetCanvas, { pageIndex = note.pageIndex, layerIdx = null } = {}) {
      const pg = note.pages[pageIndex];
      if (!pg || !targetCanvas) return false;
      const thumbW = 96;
      let top = 0;
      let spanH = Math.round(paperWidth * 1.32);
      if (layerIdx !== null && Array.isArray(pg.bg?.layers) && pg.bg.layers[layerIdx]) {
        const bg = pg.bg;
        const scaleY = bg.scaleY || 1;
        let contentY = 0;
        for (let i = 0; i < layerIdx; i++) contentY += (bg.layers[i].h || 0) * scaleY;
        const h = (bg.layers[layerIdx].h || 0) * scaleY;
        top = visualYFromSource(bg, contentY);
        spanH = Math.max(120, visualYFromSource(bg, contentY + h) - top);
      } else {
        let contentBottom = Math.round(paperWidth * 1.32);
        for (const m of pg.marks) {
          const b = markGeometry(m).bounds;
          if (Number.isFinite(b?.bottom)) contentBottom = Math.max(contentBottom, Math.min(b.bottom + 24, paperWidth * 1.6));
        }
        spanH = Math.min(Math.round(paperWidth * 1.55), contentBottom);
      }
      const thumbH = clamp(Math.round((spanH / paperWidth) * thumbW), 64, 150);
      targetCanvas.width = thumbW;
      targetCanvas.height = thumbH;
      const scale = thumbW / paperWidth;
      const c = targetCanvas.getContext('2d', { alpha: false });
      c.setTransform(scale, 0, 0, scale, 0, -top * scale);
      const view = { left: 0, right: paperWidth, top, bottom: top + spanH };
      paintPageSurface(c, pg, view, scale);
      for (const mark of pg.marks) {
        if (overlaps(markGeometry(mark).bounds, view)) paintMark(c, mark, { paper: pg });
      }
      if (pg.bg?.layers?.[layerIdx ?? 0]?.src) {
        const bgImg = getImage(pg.bg.layers[layerIdx ?? 0].src);
        if (!bgImg.complete) {
          bgImg.addEventListener('load', () => {
            if (targetCanvas.isConnected) this.renderThumbnail(targetCanvas, { pageIndex, layerIdx });
          }, { once: true });
        }
      }
      return true;
    },
    async renderPdfThumb(pdf, pageNumber, targetCanvas, maxWidth = 156) {
      if (!pdf || !targetCanvas) return;
      const pdfPage = await pdf.getPage(pageNumber);
      const unscaled = pdfPage.getViewport({ scale: 1 });
      const scale = maxWidth / unscaled.width;
      const viewport = pdfPage.getViewport({ scale });
      targetCanvas.width = Math.max(1, Math.round(viewport.width));
      targetCanvas.height = Math.max(1, Math.round(viewport.height));
      const c = targetCanvas.getContext('2d', { alpha: false });
      await pdfPage.render({ canvasContext: c, viewport }).promise;
    },
    goToPdfLayer(layerIdx, targetPageIndex = note.pageIndex) {
      if (Number.isInteger(targetPageIndex) && targetPageIndex >= 0 &&
          targetPageIndex < note.pages.length && targetPageIndex !== note.pageIndex) {
        goToPage(targetPageIndex);
      }
      const bg = page().bg;
      if (!bg || !Array.isArray(bg.layers) || layerIdx < 0 || layerIdx >= bg.layers.length) return false;
      const scaleY = bg.scaleY || 1;
      let contentY = 0;
      for (let i = 0; i < layerIdx; i++) contentY += (bg.layers[i].h || 0) * scaleY;
      const visualTop = visualYFromSource(bg, contentY);
      setCamera({ ...camera, y: pageTop - visualTop * camera.z });
      return true;
    },
    jumpToOriginalPdfPage(num) {
      const bg = page().bg;
      const idx = bg?.pdfPages?.indexOf(num) ?? -1;
      return idx >= 0 && this.goToPdfLayer(idx);
    },
    jumpToPageNumber(num) {
      let number = Number(num);
      if (!Number.isInteger(number) || number < 1) return false;
      for (const [index, pg] of note.pages.entries()) {
        const count = pg.bg?.layers?.length || 1;
        if (number <= count) {
          if (pg.bg?.layers?.length) return this.goToPdfLayer(number - 1, index);
          goToPage(index);
          return true;
        }
        number -= count;
      }
      return false;
    },
    insertImageFile,
    inspectPdfFile,
    importPdfPages,
    importPdfFile,
    removeGap,
    focusGap,
    clearAllGaps,
    setBackgroundTransform,
    clearBackground,
    newNote(notebookId) {
      return createNote(notebookId);
    },
    openNote(id) {
      return switchToNote(id);
    },
    createNotebook,
    renameNotebook,
    deleteNotebook,
    deleteNote,
    renameNote,
    restoreDeleted, trashDeadline, checkTrash,
    deletePermanently: id => removeFromTrash(item => item.id === id),
    emptyTrash,
    getLibrary() {
      return getState(true).library;
    },
    exportBackup,
    importBackup,
    exportIsData,
    importIsFile,
    safeFilename,
    zoomBy(factor) {
      if (factor > 0 && Number.isFinite(factor)) zoomAt(factor, { x: width / 2, y: height / 2 });
    },
    fit() {
      const anchorY = height / 2;
      const worldY = model({ x: 0, y: anchorY }).y;
      const next = fittedCamera();
      setCamera({ ...next, y: anchorY - worldY * next.z });
    },
    exportPng,
    exportPdf,
    printPdf,
  };
}
