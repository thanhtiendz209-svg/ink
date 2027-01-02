import { setupToolbar } from './toolbar.js?v=0.45.5';
import { setupStudy } from './study.js?v=0.45.5';
import { createEditor, openLibraryState, eraserSizes, paintBrushPreview, parsePageSelection } from './editor.js?v=0.45.5';

const icons = {
  new: '<path d="M12 19H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h8l4 4v4m-5-8v5h5m0 5v7m-3.5-3.5h7"/>',
  fullscreen: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
  exit: '<path d="M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  undo: '<path d="m9 3-6 6 6 6M3 9h11a6 6 0 1 1 0 12h-1"/>',
  redo: '<path d="m15 3 6 6-6 6m6-6H10a6 6 0 1 0 0 12h1"/>',
  pen: '<path d="m5 19 3-1 10-10-3-3L5 15l-1 5 1-1Zm9-13 3 3m-3-4 2-2 4 4-2 2M8 18l-3-3"/>',
  fountain: '<path d="m4 20 7.5-2 7-7-5.5-5.5-7 7L4 20Zm9-14.5 2.5-2.5L21 8.5 18.5 11M4 20l5.6-5.6"/><circle cx="11" cy="13" r="1.45"/>',
  pencil: '<path d="m4 20 1-5L16 4l4 4L9 19l-5 1Zm10-14 4 4M5 15l4 4m-2-2L16 8"/>',
  marker: '<path d="m3 19 4-1 2-2-3-3-2 2-1 4Zm3-6 9-9 5 5-9 9-5-5Zm7-7 5 5M3 21h9"/>',
  eraser: '<path d="m11 20-7-7a2 2 0 0 1 0-2.8l6.7-6.7a2 2 0 0 1 2.8 0l7 7a2 2 0 0 1 0 2.8l-6.7 6.7H11ZM8 7.5l8.5 8.5M12 20h8"/>',
  select: '<rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="2.6 3"/><path d="m9 9 2.2 6 1.3-2.5L15 11 9 9Z"/>',
  shapes: '<path d="m7.5 4 4.5 7H3l4.5-7Z"/><rect x="3.5" y="14.5" width="6" height="6" rx=".75"/><circle cx="17.5" cy="15.5" r="4"/>',
  laser: '<path d="m5 19 4-4m6-6 4-4m-2 4V5m-8 12 4-4m-3 5 2-2"/><circle cx="6" cy="7" r="1.5"/><path d="M4 21h8"/>',
  hand: '<path d="M8 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 1 1 3 0v7-5a1.5 1.5 0 1 1 3 0v6-3a1.5 1.5 0 1 1 3 0v7a5 5 0 0 1-5 5h-2a5 5 0 0 1-4-2L4 14a1.5 1.5 0 0 1 2-2l2 2v-2Z"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  paper: '<path d="M6 3h9l4 4v14H6zM9 10h7m-7 4h7m-7 4h7"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M3 12h18M12 3v18"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  line: '<path d="M4 18 20 6"/>',
  line_dashed: '<path stroke-dasharray="3.2 2.4" d="M4 18 20 6"/>',
  arrow: '<path d="M4 18 17 7m0 0h-5m5 0v5"/>',
  arrow_dashed: '<path stroke-dasharray="3.2 2.4" d="M4 18 17 7"/><path d="M12 7h5v5"/>',
  circle: '<circle cx="12" cy="12" r="7"/>',
  ellipse: '<ellipse cx="12" cy="12" rx="8" ry="5"/>',
  square: '<rect x="6" y="6" width="12" height="12" rx="1"/>',
  rect: '<rect x="4" y="7" width="16" height="10" rx="1"/>',
  parallelogram: '<path d="M7 6h12l-2 12H5z"/>',
  diamond: '<path d="m12 3 8 9-8 9-8-9z"/>',
  triangle: '<path d="m12 5 8 14H4z"/>',
  right_triangle: '<path d="M5 5v14h14z"/>',
  cube: '<path d="M4 8h11v11H4z"/><path d="M4 8l5-4h11v11l-5 4M15 8l5-4"/><path stroke-dasharray="2 2" d="M9 4v11M9 15h11"/>',
  cylinder: '<ellipse cx="12" cy="6.5" rx="7" ry="2.8"/><path d="M5 6.5v11M19 6.5v11M5 17.5a7 2.8 0 0 0 14 0"/>',
  cone: '<path d="M12 4 5 18M12 4l7 14M5 18a7 2.6 0 0 0 14 0"/>',
  sphere: '<circle cx="12" cy="12" r="8"/><path d="M4 12a8 2.8 0 0 0 16 0"/>',
  tetrahedron: '<path d="M12 4 4 17l6.5 3.2L20 17zM12 4l-1.5 16.2"/>',
  pyramid: '<path d="M12 3 4 20h10l6-4.5zM12 3l2 17"/>',
  prism: '<path d="M4 7l6.5 3L20 6 4 7zM4 7v11l6.5 3V10M10.5 21 20 17V6"/>',
  trash: '<path d="M4 7h16m-10 4v6m4-6v6M7 7l1 13h8l1-13M9 7V4h6v3"/>',
  more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  pages: '<rect x="7" y="6" width="13" height="16" rx="1"/><path d="M7 18H3V4h12v2M6 4V2h7v2"/>',
  ellipsis: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  gap: '<path d="M5 12h14" stroke-width="2"/><path d="m9 7 3-3 3 3M9 17l3 3 3-3"/>',
  notebook: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v18H6.5A2.5 2.5 0 0 1 4 18.5zM12 3h5.5A2.5 2.5 0 0 1 20 5.5v13a2.5 2.5 0 0 1-2.5 2.5H12"/>',
  move: '<path d="M12 3v18M3 12h18m-3-3 3 3-3 3M9 6l3-3 3 3m0 12-3 3-3-3"/>',
  duplicate: '<rect x="8" y="8" width="11" height="11" rx="1.5"/><path d="M5 15V5.5A1.5 1.5 0 0 1 6.5 4H16"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="1.8"/><path d="m21 16-4.5-4.5L9 19"/>',
  page: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/>',
  prev: '<path d="m14 6-6 6 6 6"/>',
  next: '<path d="m10 6 6 6-6 6"/>',
  pdf: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M9 13h6m-6 4h4"/>',
  save: '<path d="M4 3h12l5 5v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM7 3v6h9V3M7 21v-7h10v7m-8-4h6"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  print: '<path d="M6 9V4h12v5M6 17H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="6"/>',
  text: '<path d="M5 6h14M12 6v13M9 19h6"/>',
  paste: '<rect x="8" y="4" width="8" height="3" rx="1"/><path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/>',
  toc: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${icons[name] || icons.shapes}</svg>`;
}

const $ = (id) => document.getElementById(id);
const all = (selector) => [...document.querySelectorAll(selector)];
for (const host of all('[data-icon]')) host.insertAdjacentHTML('afterbegin', icon(host.dataset.icon));

const nibNames = { pen: 'Bút bi', fountain: 'Bút mực', pencil: 'Bút chì', marker: 'Dạ quang' };
const shapeNames = {
  line: 'Đường thẳng', arrow: 'Mũi tên',
  circle: 'Hình tròn', ellipse: 'Hình elip',
  square: 'Hình vuông', rect: 'Hình chữ nhật', parallelogram: 'Hình bình hành', diamond: 'Hình thoi',
  triangle: 'Tam giác', right_triangle: 'Tam giác vuông',
  cube: 'Hình hộp', cylinder: 'Hình trụ', cone: 'Hình nón', sphere: 'Hình cầu',
  tetrahedron: 'Hình tứ diện', pyramid: 'Hình chóp', prism: 'Lăng trụ',
};
let shapeStroke = 'solid';
let shapeFillMode = 'none';
const spatialShapes = new Set(['cube', 'cylinder', 'cone', 'sphere', 'tetrahedron', 'pyramid', 'prism']);

const colors = [
  ['#1e3a8a', 'Navy'], ['#186b5f', 'Xanh ngọc'], ['#276cc2', 'Xanh lam'],
  ['#8255b0', 'Tím'], ['#da5760', 'Đỏ hồng'], ['#f0b941', 'Vàng'],
  ['#111111', 'Đen'], ['#697884', 'Xám'],
  ['#a2aeb9', 'Bạc'], ['#ffffff', 'Trắng'], ['#24a1b9', 'Xanh lơ'],
  ['#78a64d', 'Xanh lá'], ['#e28046', 'Cam'], ['#c25592', 'Hồng'], ['#805f50', 'Nâu'],
];

const paperBgPresets = [
  ['#ffffff', 'Trắng tinh'],
  ['#fbf6e9', 'Kem dịu mắt'],
  ['#fef9dc', 'Giấy vàng'],
  ['#f1f5f9', 'Xám nhẹ'],
  ['#edf7f2', 'Xanh mint'],
  ['#eef5fc', 'Xanh dương nhạt'],
  ['#1b3b2b', 'Bảng xanh'],
  ['#1e242c', 'Nền tối'],
];

const paperLinePresets = [
  ['#82b7ef', 'Xanh vở'], ['#dce5ef', 'Xanh nhạt'],
  ['#b7c9dc', 'Xanh dịu'],
  ['#94a3b8', 'Xám rõ'],
  ['#d8cbb8', 'Nâu nhạt'],
  ['#e8c4cf', 'Hồng kẻ'],
  ['#4b5563', 'Xám tối'],
  ['#3a5a49', 'Kẻ bảng xanh'],
  ['#64748b', 'Sáng cho nền tối'],
];

const brushes = {
  pen: { color: colors[0][0], width: 3, dashed: false },
  fountain: { color: colors[2][0], width: 6, dashed: false },
  pencil: { color: '#697884', width: 2, dashed: false },
  marker: { color: '#ffff00', width: 6, dashed: false },
};
const preferenceKey = 'ink-study-tools-v1';
let mode = 'pen';
let nib = 'pen';
let recentColors = [];
let palmRejection = false;
let palmManual = false;
let eraserSize = eraserSizes.initial;
let shape = 'line';
let openedPanel = null;
let state;
const canvas = $('paper-canvas');
const eraserCursor = $('eraser-cursor');

// Each button owns its nib and ink, even when two buttons use the same color.
const defaultPenCount = 7;
const penDefaults = [
  { type:'pen', color:'#000000', width:3 },
  { type:'pen', color:'#0861ef', width:3 },
  { type:'fountain', color:'#f90812', width:3 },
  { type:'pen', color:'#369933', width:3 },
  { type:'marker', color:'#ffff00', width:6 },
  { type:'pen', color:'#00cbd2', width:3 },
  { type:'pen', color:'#9b3cab', width:3 },
  { type:'pen', color:'#f47920', width:3 },
  { type:'pen', color:'#e13983', width:3 },
  { type:'pen', color:'#087c78', width:3 },
  { type:'pen', color:'#795548', width:3 },
  { type:'pen', color:'#536579', width:3 }
].map(p=>({...p,dashed:false}));
const defaultMarkerSlot = penDefaults.findIndex(p=>p.type==='marker');
const penSlots = penDefaults.map(p=>({...p}));
const validColor = s => typeof s==='string' && /^#[0-9a-f]{6}$/i.test(s);
let penCount = defaultPenCount;
let slot = 2, lastPen = 2, lastMarker = defaultMarkerSlot;
const brushNow = () => penSlots[slot];
// B and H follow the last used pen of each kind, even after a slot changes type.
function rememberPen() {
  slot = Math.min(slot, penCount - 1);
  nib = brushNow().type;
  if (nib === 'marker') lastMarker = slot;
  else lastPen = slot;
  if (lastMarker >= penCount || penSlots[lastMarker]?.type !== 'marker') {
    lastMarker = penSlots.findIndex((p,i)=>i<penCount && p.type==='marker');
  }
  if (lastPen >= penCount || !penSlots[lastPen] || penSlots[lastPen].type === 'marker') {
    lastPen = penSlots.findIndex((p,i)=>i<penCount && p.type!=='marker');
  }
}
function restorePens(prefs) {
  if (Array.isArray(prefs?.pens) && [5,defaultPenCount].includes(prefs.pens.length)) {
    if (Number.isInteger(prefs.penCount)) penCount=Math.max(1, Math.min(penSlots.length,prefs.penCount));
    const savedPens = prefs.pens.slice();
    if (savedPens.length===defaultPenCount && Array.isArray(prefs.extraPens)) {
      savedPens.push(...prefs.extraPens.slice(0,penSlots.length-defaultPenCount));
    }
    // Preserve edited pens in their original slots when upgrading from the five-pen layout.
    const oldDefaults = [['#1e3a8a',3],['#e43840',2.5],['#16191f',2],['#088463',4]];
    savedPens.forEach((p,i)=>{
      if (!p || !validColor(p.color) || !Number.isFinite(p.width)) return;
      if (prefs.pens.length===5 && p.type==='pen' && !p.dashed &&
          oldDefaults[i]?.[0]===p.color && oldDefaults[i][1]===p.width) return;
      const type=Object.hasOwn(nibNames,p.type) ? p.type : penDefaults[i].type;
      penSlots[i]={type,color:p.color.toLowerCase(),width:Math.min(20,Math.max(1,p.width)),dashed:!!p.dashed};
      if (Number.isFinite(p.otherWidth)) penSlots[i].otherWidth=Math.min(20,Math.max(1,p.otherWidth));
    });
    const validSlot = i => Number.isInteger(i) && i>=0 && i<savedPens.length && i<penCount;
    if (validSlot(prefs.lastPen)) lastPen=prefs.lastPen;
    if (validSlot(prefs.lastMarker)) lastMarker=prefs.lastMarker;
    slot=validSlot(prefs.slot) ? prefs.slot : lastPen;
  } else if (prefs?.brushes || localStorage.getItem('ink-study-toolbar-v1')) {
    // Migrate 0.43 colors without overwriting the user's chosen shortcuts.
    let palette;
    try { palette=JSON.parse(localStorage.getItem('ink-study-toolbar-v1'))?.palette; } catch {}
    const custom=Array.isArray(palette) && palette.length===4 && palette.every(validColor);
    if (custom) palette.forEach((color,i)=>penSlots[i].color=color.toLowerCase());
    const previous=nib==='marker'?'pen':nib;
    const same=penSlots.slice(0,defaultMarkerSlot).findIndex(p=>p.color===brushes[previous].color);
    lastPen=Math.max(0,same);
    if(prefs?.brushes){
      penSlots[lastPen]={...brushes[previous],type:previous,
        color:custom?penSlots[lastPen].color:brushes[previous].color};
      penSlots[defaultMarkerSlot]={...brushes.marker,type:'marker'};
    }
    slot=nib==='marker'?defaultMarkerSlot:lastPen;
  }
  rememberPen();
}


try {
  const preferences = JSON.parse(localStorage.getItem(preferenceKey));
  if (Object.hasOwn(brushes, preferences?.nib)) nib = preferences.nib;
  if (Number.isFinite(preferences?.eraserSize)) {
    eraserSize = Math.min(eraserSizes.max, Math.max(eraserSizes.min, Math.round(preferences.eraserSize)));
  }
  for (const [kind, brush] of Object.entries(brushes)) {
    const saved = preferences?.brushes?.[kind];
    // Use the brighter default for existing profiles that still have the old marker yellow.
    if (typeof saved?.color === 'string' && /^#[0-9a-f]{6}$/i.test(saved.color) &&
        !(kind === 'marker' && (
          (saved.color.toLowerCase() === '#f0b941' && !preferences.markerPaletteVersion) ||
          (saved.color.toLowerCase() === '#ffef00' && preferences.markerPaletteVersion === 1)
        ))) {
      brush.color = saved.color;
    }
    if (Number.isFinite(saved?.width)) brush.width = Math.min(20, Math.max(1, saved.width));
    if (typeof saved?.dashed === 'boolean') brush.dashed = saved.dashed;
  }
  if (Array.isArray(preferences?.recentColors)) {
    recentColors = preferences.recentColors.filter(color => /^#[0-9a-f]{6}$/i.test(color)).slice(0, 6);
  }
  if (typeof preferences?.palmRejection === 'boolean') palmRejection = preferences.palmRejection;
  palmManual = preferences?.palmManual === true;
  restorePens(preferences);
} catch {
  nib=brushNow().type;
}

function savePreferences() {
  try {
    // Keep the original seven-slot format readable by earlier releases.
    localStorage.setItem(preferenceKey, JSON.stringify({
      nib, penCount, pens:penSlots.slice(0,defaultPenCount), extraPens:penSlots.slice(defaultPenCount),
      slot, lastPen, lastMarker, eraserSize, recentColors, palmRejection, palmManual, markerPaletteVersion: 2
    }));
  } catch {
    // Ignore storage errors
  }
}

function renderGapBar(next) {
  const gapBar = $('gap-bar');
  const chips = $('gap-chips');
  const clearAllBtn = $('gap-clear-all');
  if (!gapBar || !chips) return;
  const visible = Boolean(next?.hasBackground && mode === 'bg-stretch');
  gapBar.hidden = !visible;
  if (!visible) return;
  const gaps = next.gaps || [];
  chips.textContent = '';
  if (clearAllBtn) clearAllBtn.hidden = gaps.length < 2;
  if (!gaps.length) {
    const empty = document.createElement('span');
    empty.className = 'modal-hint';
    empty.style.margin = '0';
    empty.textContent = 'Kéo xuống tại vị trí cần viết.';
    chips.append(empty);
    return;
  }
  for (const gap of gaps) {
    const chip = document.createElement('div');
    chip.className = 'gap-chip';
    const jump = document.createElement('button');
    jump.type = 'button';
    jump.className = 'gap-chip-jump';
    jump.textContent = `#${gap.index + 1} (${gap.amount}px)`;
    jump.title = 'Cuộn tới khoảng này';
    jump.onclick = () => editor.focusGap(gap.index);
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'gap-chip-del';
    del.textContent = '✕';
    del.title = `Xóa khoảng #${gap.index + 1}`;
    del.setAttribute('aria-label', `Xóa khoảng #${gap.index + 1}`);
    del.onclick = () => editor.removeGap(gap.index);
    chip.append(jump, del);
    chips.append(chip);
  }
}

function syncPaperPanel(next) {
  for (const btn of all('[data-paper-kind]')) {
    btn.setAttribute('aria-pressed', btn.dataset.paperKind === next.paper);
  }
  for (const btn of all('#paper-bg-swatches .swatch[data-bg-color]')) {
    btn.setAttribute('aria-pressed', btn.dataset.bgColor.toLowerCase() === (next.paperColor || '').toLowerCase());
  }
  for (const btn of all('#paper-line-swatches .swatch[data-line-color]')) {
    btn.setAttribute('aria-pressed', btn.dataset.lineColor.toLowerCase() === (next.lineColor || '').toLowerCase());
  }
  const bgPicker = $('paper-bg-custom');
  if (bgPicker && /^#[0-9a-f]{6}$/i.test(next.paperColor || '')) bgPicker.value = next.paperColor;
  const linePicker = $('paper-line-custom');
  if (linePicker && /^#[0-9a-f]{6}$/i.test(next.lineColor || '')) linePicker.value = next.lineColor;
}

function renderState(next) {
  const noteChanged = state && state.noteId !== next.noteId;
  const switched = state && (noteChanged || state.pageIndex !== next.pageIndex);
  // Export covers the whole note. Keep a manual choice through edits and autosaves.
  if (!state || noteChanged || state.hasPdf !== next.hasPdf) {
    $('pdf-a4').checked = !next.hasPdf;
  }
  state = next;
  if (noteChanged || ((switched || !next.hasBackground) && ['bg','bg-stretch'].includes(mode))) activate(nib);
  if (document.activeElement !== $('title') && $('title')) $('title').value = next.title;
  const dockTitle = $('dock-note-title');
  if (dockTitle) dockTitle.textContent = next.title || 'Ghi chú mới';
  const zoomBtn = $('zoom-fit');
  if (zoomBtn) {
    zoomBtn.textContent = `${Math.round(next.zoom * 100)}%`;
    zoomBtn.title = `Vừa chiều ngang tại vị trí đang xem · ${zoomBtn.textContent}`;
    zoomBtn.setAttribute('aria-label', zoomBtn.title);
  }
  $('undo').disabled = !next.canUndo;
  $('redo').disabled = !next.canRedo;
  $('more-redo').disabled = !next.canRedo;
  const hadSelection = !$('selection-strip').hidden;
  $('selection-strip').hidden = next.selectedCount === 0;
  $('selection-count').textContent = `Đã chọn ${next.selectedCount} đối tượng`;
  if (next.selectedCount && !hadSelection) syncSelectionStripWidth?.();
  if (next.selectedCount && mode !== 'select') activate('select');
  if (typeof next.palmRejection === 'boolean' && next.palmRejection !== palmRejection) {
    syncPalmUi(next.palmRejection);
  }
  const pageLabel = $('page-label');
  if (pageLabel) {
    const counter = (next.sheetIndex + 1) + ' / ' + next.sheetCount;
    if (pageLabel.textContent !== counter) pageLabel.textContent = counter;
    pageLabel.setAttribute('aria-label','Mở mục lục, trang '+(next.sheetIndex+1)+' trên '+next.sheetCount);
  }
  const prevBtn = $('page-prev');
  const nextBtn = $('page-next');
  if (prevBtn) prevBtn.disabled = next.sheetIndex <= 0;
  if (nextBtn) nextBtn.disabled = next.sheetIndex >= next.sheetCount - 1;
  const delPage = $('page-delete');
  if (delPage) {
    delPage.disabled = next.pageCount <= 1;
    delPage.lastChild.textContent = next.groupSize > 1 ? 'Xóa cả nhóm PDF ('+next.groupSize+' trang)' : 'Xóa trang hiện tại';
  }
  const saveStatus = $('save-status');
  if (saveStatus) {
    const warning = $('save-warning');
    warning.hidden = !next.saveError;
    $('save-warning-message').textContent = next.conflict
      ? 'Tab khác đã lưu thay đổi. Bản này chưa được lưu. Hãy tải bản sao trước khi mở lại.'
      : 'Chưa lưu được trên thiết bị. Hãy tải bản sao để giữ bài.';
    const message = next.saved ? 'Đã lưu trên thiết bị' : next.saveError ? 'Chưa lưu được' : 'Đang lưu';
    $('dock-save-label').textContent = next.saved ? 'Đã lưu trên máy' : message;
    $('doc-status').textContent = next.saved ? '✓ Đã tự lưu trên thiết bị này' : message;
    saveStatus.title = message;
    saveStatus.setAttribute('aria-label', message);
    saveStatus.dataset.state = next.saveError ? 'error' : next.saved ? 'saved' : 'saving';
  }
  if (!$('library-panel')?.hidden) renderTocPanel();
  syncPaperPanel(next);

  const pdfGroup = $('doc-pdf-group');
  if (pdfGroup) pdfGroup.hidden = !next.hasBackground;
  $('doc-gap-reset').hidden = !next.gaps?.length;
  $('doc-pdf-clear').lastChild.textContent = next.groupSize > 1 ? 'Gỡ cả nhóm PDF ('+next.groupSize+' trang)' : 'Gỡ PDF';
  // The toolbar owns visibility of its pinned button and the matching + action.
  $('gap-dock').hidden = !next.hasBackground;
  renderGapBar(next);
}

// Inline Text Box Editor Overlay
let activeTextEdit = null;
const draftKey = 'ink-study-text-draft';
function storeTextDraft() {
  if (!activeTextEdit) return;
  const { mark, origMark, zoom, isNew } = activeTextEdit;
  const input = $('text-editor-input');
  try {
    sessionStorage.setItem(draftKey, JSON.stringify({
      noteId: state.noteId, pageIndex: state.pageIndex, isNew, original: origMark,
      mark: { ...mark, text: input.value, w: input.offsetWidth / zoom, h: input.offsetHeight / zoom },
    }));
  } catch { /* The user can still confirm the edit. */ }
}

function syncTextOverlayStyle() {
  if (!activeTextEdit) return;
  const input = $('text-editor-input');
  const { mark, zoom } = activeTextEdit;
  const fs = (mark.fontSize || 20) * zoom;
  input.style.fontSize = `${fs}px`;
  input.style.fontWeight = mark.bold ? '700' : '500';
  input.style.fontStyle = mark.italic ? 'italic' : 'normal';
  input.style.color = mark.color || '#1e3a8a';
  input.style.height = 'auto';
  input.style.height = `${Math.max(mark.h * zoom, input.scrollHeight)}px`;
  $('text-size-label').textContent = `${Math.round(mark.fontSize || 20)}`;
  $('text-bold-btn').setAttribute('aria-pressed', mark.bold ? 'true' : 'false');
  $('text-italic-btn').setAttribute('aria-pressed', mark.italic ? 'true' : 'false');
  if (/^#[0-9a-f]{6}$/i.test(mark.color || '')) $('text-color-input').value = mark.color;
  storeTextDraft();
}

function commitTextOverlay() {
  if (!activeTextEdit) return;
  const overlay = $('text-editor-overlay');
  const input = $('text-editor-input');
  const { mark, origMark, zoom } = activeTextEdit;
  const w = Math.max(60, input.offsetWidth / zoom);
  const h = Math.max(24, input.offsetHeight / zoom);
  activeTextEdit = null;
  overlay.hidden = true;
  try { sessionStorage.removeItem(draftKey); } catch { /* unavailable */ }
  editor.finishTextEdit(origMark, {
    text: input.value,
    w, h,
    fontSize: mark.fontSize,
    bold: mark.bold,
    italic: mark.italic,
    color: mark.color,
  });
}

function openTextOverlay(mark, rect) {
  if (activeTextEdit) commitTextOverlay();
  const overlay = $('text-editor-overlay');
  const input = $('text-editor-input');
  if (!overlay || !input) return;
  activeTextEdit = {
    origMark: mark,
    mark: { ...mark },
    isNew: rect.isNew,
    zoom: rect.zoom || 1,
  };
  const fieldWidth = Math.min(window.innerWidth - 16, Math.max(90, rect.width));
  overlay.style.left = Math.max(8, Math.min(rect.left, innerWidth - Math.max(254, fieldWidth) - 8)) + 'px';
  overlay.style.top = Math.max(62, Math.min(rect.top, innerHeight - 112)) + 'px';
  input.style.width = fieldWidth + 'px';
  input.value = mark.text || '';
  overlay.hidden = false;
  syncTextOverlayStyle();
  requestAnimationFrame(() => {
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  });
}

if ($('text-size-down')) $('text-size-down').onclick = () => {
  if (!activeTextEdit) return;
  activeTextEdit.mark.fontSize = Math.max(10, (activeTextEdit.mark.fontSize || 20) - 2);
  syncTextOverlayStyle();
  $('text-editor-input').focus();
};
if ($('text-size-up')) $('text-size-up').onclick = () => {
  if (!activeTextEdit) return;
  activeTextEdit.mark.fontSize = Math.min(96, (activeTextEdit.mark.fontSize || 20) + 2);
  syncTextOverlayStyle();
  $('text-editor-input').focus();
};
if ($('text-bold-btn')) $('text-bold-btn').onclick = () => {
  if (!activeTextEdit) return;
  activeTextEdit.mark.bold = !activeTextEdit.mark.bold;
  syncTextOverlayStyle();
  $('text-editor-input').focus();
};
if ($('text-italic-btn')) $('text-italic-btn').onclick = () => {
  if (!activeTextEdit) return;
  activeTextEdit.mark.italic = !activeTextEdit.mark.italic;
  syncTextOverlayStyle();
  $('text-editor-input').focus();
};
if ($('text-color-input')) $('text-color-input').oninput = (e) => {
  if (!activeTextEdit) return;
  activeTextEdit.mark.color = e.target.value;
  syncTextOverlayStyle();
};
if ($('text-done-btn')) $('text-done-btn').onclick = commitTextOverlay;
if ($('text-editor-input')) {
  $('text-editor-input').addEventListener('input', syncTextOverlayStyle);
  $('text-editor-input').addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key.toLowerCase() === 's' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      e.stopPropagation();
      commitTextOverlay();
      saveIsFile();
      return;
    }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      commitTextOverlay();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      commitTextOverlay();
    }
  });
}
document.addEventListener('pointerdown', (e) => {
  if (!activeTextEdit) return;
  const overlay = $('text-editor-overlay');
  if (overlay && !overlay.contains(e.target)) {
    commitTextOverlay();
  }
}, true);

let palmDockShown = palmRejection;
function syncPalmUi(enabled, revealDock = false) {
  palmRejection = Boolean(enabled);
  if (palmRejection || revealDock) palmDockShown = true;
  if ($('palm-reject')) $('palm-reject').checked = palmRejection;
  if (canvas) canvas.dataset.palm = palmRejection ? '1' : '0';
  const dockBtn = $('palm-dock-btn');
  if (dockBtn) {
    dockBtn.hidden = !palmDockShown;
    dockBtn.setAttribute('aria-pressed', palmRejection ? 'true' : 'false');
    dockBtn.title = palmRejection
      ? 'Đang bật Chỉ viết bằng bút (ngón tay cuộn/zoom) — bấm để tắt'
      : 'Đang tắt Chỉ viết bằng bút — bấm để bật lại';
  }
}

const initial = await openLibraryState();
const editor = createEditor(canvas, {
  initial,
  onChange: renderState,
  onMessage: showToast,
  onEditText: openTextOverlay,
  onPalmAutoEnabled: () => {
    syncPalmUi(true, true);
    savePreferences();
    showToast('Đã phát hiện bút: tự động bật chống tì tay (ngón tay để cuộn/zoom).', 3400);
  },
  onHoldSnap: (shapeType) => {
    const label = shapeType === 'circle' ? 'Hình tròn' : shapeType === 'ellipse' ? 'Hình elip' : 'Đường thẳng';
    showToast(`Đã nắn thành ${label}`, 1600);
  },
});
editor.setPalmRejection(palmRejection, palmManual);
syncPalmUi(palmRejection);

function activate(next) {
  if (next !== mode) eraserCursor.hidden = true;
  mode = next;
  $('join-bar').hidden = next !== 'join';
  if (next === 'join') {
    $('join-style').value=editor.drawing.join.dashed?'dashed':'solid';
    updateJoinStyle();
    showToast('Kéo giữa hai chấm trên cùng một khối đa diện để nối.');
  }
  renderGapBar(state);

  canvas.dataset.tool = next;
  editor.setTool(next);
  editor.setBrush(brushNow());
  for (const button of all('[data-mode]')) {
    button.setAttribute('aria-pressed', button.dataset.mode === next);
  }
  const shapeButton = $('shape-options');
  const shapeActive = Object.hasOwn(shapeNames, mode);
  shapeButton.setAttribute('aria-pressed', shapeActive || mode === 'join');
  const shapeSvg = shapeButton.querySelector('svg');
  const shapeIcon = shapeStroke === 'dashed' && (shape === 'line' || shape === 'arrow') ? `${shape}_dashed` : shape;
  if (shapeSvg) shapeSvg.outerHTML = icon(shapeActive ? shapeIcon : 'shapes');
  const more = $('more-options');
  const actionIcon = mode === 'pan' ? 'hand' : mode === 'laser' ? 'laser' : 'plus';
  const moreSvg = more?.querySelector('svg');
  if (moreSvg) moreSvg.outerHTML = icon(actionIcon);
  more.title = mode === 'pan' ? 'Di chuyển · Thêm công cụ' : mode === 'laser' ? 'Bút laser · Thêm công cụ' : 'Thêm nội dung và công cụ';
  if (more) more.setAttribute('aria-pressed', actionIcon !== 'plus');
  updateBrush();
  if (Object.hasOwn(shapeNames, next)) applyShapeStyle();
  else updateBucketUI();
}

// A filled circle shows the active nib. Resting dots preview the stroke width.
const nibArt = {
  pen:'<path d="M6 21v-5L10.5 6h3L18 16v5M6 16h12M12 6V3"/>',
  pencil:'<path d="M7 21v-9l5-9 5 9v9M7 12h10M12 21v-9M10 6h4"/>',
  fountain:'<path d="m12 1.5 5 10-2.4 8h-5.2L7 11.5Z M12 2v8"/><circle cx="12" cy="11.5" r="1.1"/><rect x="8.5" y="19.5" width="7" height="3" rx=".6"/>',
  marker:'<path d="M5 21V14l3-4V5l8-2v7l3 4v7M5 14h14M8 10h8"/><path d="m8 7 8-2" stroke-width="3"/>'
};
const inkLabels = new Map();
const penButtons = penSlots.map((_,i)=>{
  const b=document.createElement('button');
  b.id=i===0?'pen':i===defaultMarkerSlot?'marker-tool':'pen-'+(i+1);
  b.type='button';
  b.className='pen-dot';
  b.hidden=i>=penCount;
  b.setAttribute('aria-controls','brush-panel');
  b.setAttribute('aria-expanded','false');
  b.innerHTML='<span class="dot-face"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round" stroke-linecap="round"></svg></span>';
  b.onclick=()=>{
    if(mode===nib && slot===i) openFloatingPanel(b.id,'brush-panel');
    else choosePen(i);
  };
  b.oncontextmenu=e=>{
    e.preventDefault();
    choosePen(i);
    openFloatingPanel(b.id,'brush-panel');
  };
  $('quick-colors').append(b);
  return b;
});

function choosePen(i) {
  if (i<0 || i>=penCount) return;
  closePanel();
  // Move keyboard focus with a shortcut when leaving a previously focused pen.
  if (penButtons.includes(document.activeElement)) penButtons[i].focus({preventScroll:true});
  slot=i;
  rememberPen();
  activate(nib);
  penButtons[i].scrollIntoView({block:'nearest',inline:'nearest'});
  savePreferences();
}
function drawPenButtons() {
  penButtons.forEach((b,i)=>{
    b.hidden = i>=penCount;
    if (b.hidden) {
      b.setAttribute('aria-pressed','false');
      b.removeAttribute('aria-keyshortcuts');
      return;
    }
    const p=penSlots[i], current=i===slot && mode===nib;
    const rgb=parseInt(p.color.slice(1),16);
    const bright=(rgb>>16)*.299+((rgb>>8)&255)*.587+(rgb&255)*.114;
    b.style.setProperty('--ink',p.color);
    b.style.setProperty('--tip',bright>153?'#172437':'white');
    const relativeWidth = p.width / (p.type==='marker' ? 6 : 3);
    b.style.setProperty('--diameter',Math.min(52,20+9*relativeWidth)+'%');
    b.classList.toggle('dotted',p.dashed);
    b.classList.toggle('last-ink',i===lastPen);
    b.classList.toggle('last-marker',i===lastMarker);
    const shortcut=i===lastMarker?'H':i===lastPen?'B':'';
    const digit=i<10 ? String((i+1)%10) : '';
    const keys=[digit,shortcut].filter(Boolean).join(' ');
    if (keys) b.setAttribute('aria-keyshortcuts',keys);
    else b.removeAttribute('aria-keyshortcuts');
    b.setAttribute('aria-pressed',String(current));
    if(b.dataset.type!==p.type){
      b.dataset.type=p.type;
      b.querySelector('svg').innerHTML=nibArt[p.type];
    }
    const name=nibNames[p.type]+' '+(i+1);
    const color=inkLabels.get(p.color) || p.color;
    const label=name+' · '+color+' · '+p.width+' px'+(p.dashed?' · Nét đứt':'');
    b.setAttribute('aria-label',label);
    b.title=label+(current?' · Chạm lại để chỉnh':keys?' · Phím '+(shortcut || digit):'');
  });
}

const widths=all('.width-presets button');
function syncWidthButtons(marker) {
  const sizes=marker?[6,12,18]:[1.5,3,5];
  widths.forEach((button,i)=>{
    const w=sizes[i];
    if(button.value!==String(w)){
      button.value=String(w);
      button.innerHTML='<i style="height:'+Math.min(w,10)+'px"></i>'+w+' px';
    }
    button.setAttribute('aria-pressed',brushNow().width===w);
  });
}
function updateBrush() {
  const brush = brushNow();
  const marker = brush.type==='marker';
  drawPenButtons();
  $('brush-heading').textContent='Chỉnh bút '+(slot+1);
  $('ink-heading').textContent=marker?'Màu dạ quang':'Màu mực';
  $('swatches').hidden=marker;
  $('marker-swatches').hidden=!marker;
  $('recent-colors').hidden=marker||!recentColors.length;
  $('brush-panel').style.setProperty('--pen-ink',brush.color);
  syncWidthButtons(marker);
  $('stroke-width').value = brush.width;
  $('stroke-size').value = `${brush.width} px`;
  $('dashed').checked = brush.dashed;
  paintBrushPreview($('preview-stroke'), { ...brush, type: nib, w: brush.width });
  const targetPalette = $(marker ? 'marker-swatches' : 'swatches');
  if (custom.parentElement !== targetPalette) targetPalette.append(custom);
  colorInput.value = brush.color;
  for (const button of all('#brush-panel [data-color]')) {
    button.setAttribute('aria-pressed', button.dataset.color === brush.color);
  }
  for (const button of all('[data-nib]')) button.setAttribute('aria-pressed', button.dataset.nib === nib);
  for (const button of all('[data-shape]')) {
    const active = button.dataset.shape === shape && (button.dataset.stroke || 'solid') === shapeStroke;
    button.setAttribute('aria-pressed', active);
  }
}

function setColor(color) {
  brushNow().color = color;
  if (nib !== 'marker' && validColor(color)) {
    recentColors = [color, ...recentColors.filter((c) => c.toLowerCase() !== color.toLowerCase())].slice(0, 6);
    renderRecent();
  }
  activate(nib);
  savePreferences();
}

function addSwatches(container, palette, onPick = setColor) {
  for (const [color, label] of palette) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'swatch';
    button.style.setProperty('--ink', color);
    button.dataset.color = color;
    button.title = label;
    if (container.closest('#brush-panel')) inkLabels.set(color, label);
    button.setAttribute('aria-label', label);
    button.onclick = () => onPick(color);
    container.append(button);
  }
}

function renderRecent() {
  const host = $('recent-swatches');
  const wrap = $('recent-colors');
  if (!host || !wrap) return;
  host.textContent = '';
  if (!recentColors.length) {
    wrap.hidden = true;
    return;
  }
  wrap.hidden = false;
  for (const color of recentColors) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'swatch';
    button.style.setProperty('--ink', color);
    button.dataset.color = color;
    button.title = color;
    button.setAttribute('aria-label', color);
    button.onclick = () => setColor(color);
    host.append(button);
  }
}

addSwatches($('swatches'), [
  ['#000000','Đen'], ['#404956','Xám đậm'], colors[7], colors[8], ['#dce1e8','Xám nhạt'], colors[9],
  ['#ab1831','Đỏ thẫm'], ['#f90812','Đỏ'], colors[4], colors[12], colors[5], ['#ffdf00','Vàng tươi'],
  ['#369933','Xanh lá'], ['#088463','Xanh lục'], colors[1], ['#00cbd2','Xanh lơ'], ['#0861ef','Xanh dương'], colors[0],
  ['#56359c','Tím đậm'], ['#9b3cab','Tím'], colors[13], ['#fc77ae','Hồng phấn'], colors[14],
]);
addSwatches($('marker-swatches'), [
  ['#ffff00','Vàng sáng'], ['#b5ff3d','Xanh chanh'], ['#47ff98','Xanh bạc hà'],
  ['#49edff','Xanh lơ'], ['#bd91ff','Tím nhạt'], ['#ff78c5','Hồng sáng'],
  ['#ffbd45','Cam'], ['#ff927e','San hô'], ['#ffee75','Vàng nhạt'],
  ['#78cdff','Xanh da trời'], ['#ffadda','Hồng phấn'],
]);
renderRecent();
const custom = document.createElement('label');
custom.className = 'swatch custom-swatch';
custom.style.setProperty('--ink', 'conic-gradient(#ef606e, #ffc652, #56c759, #3b81e0, #ae65d0, #ef606e)');
custom.title = 'Màu tùy chỉnh';
const colorInput = document.createElement('input');
colorInput.type = 'color';
colorInput.setAttribute('aria-label', 'Màu tùy chỉnh');
colorInput.oninput = () => setColor(colorInput.value);
custom.append(colorInput);
$('swatches').append(custom);

// Build Paper background & line color swatches
function initPaperSwatches() {
  const bgHost = $('paper-bg-swatches');
  const lineHost = $('paper-line-swatches');
  if (bgHost) {
    for (const [col, label] of paperBgPresets) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch';
      btn.style.setProperty('--ink', col);
      btn.dataset.bgColor = col;
      btn.title = label;
      btn.setAttribute('aria-label', label);
      btn.onclick = () => {
        const nextStyle = { paperColor: col };
        if (col === '#1b3b2b') nextStyle.lineColor = '#3a5a49';
        else if (col === '#1e242c') nextStyle.lineColor = '#374151';
        else if (state?.lineColor === '#3a5a49' || state?.lineColor === '#374151') nextStyle.lineColor = '#82b7ef';
        editor.setPaperStyle(nextStyle);
      };
      bgHost.append(btn);
    }
    const bgCustomWrap = document.createElement('label');
    bgCustomWrap.className = 'swatch custom-swatch';
    bgCustomWrap.style.setProperty('--ink', 'conic-gradient(#ef606e, #ffc652, #56c759, #3b81e0, #ae65d0, #ef606e)');
    bgCustomWrap.title = 'Màu nền tùy chỉnh';
    const bgCustom = document.createElement('input');
    bgCustom.id = 'paper-bg-custom';
    bgCustom.type = 'color';
    bgCustom.value = '#ffffff';
    bgCustom.setAttribute('aria-label', 'Màu nền tùy chỉnh');
    bgCustom.oninput = () => editor.setPaperStyle({ paperColor: bgCustom.value });
    bgCustomWrap.append(bgCustom);
    bgHost.append(bgCustomWrap);
  }
  if (lineHost) {
    for (const [col, label] of paperLinePresets) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch';
      btn.style.setProperty('--ink', col);
      btn.dataset.lineColor = col;
      btn.title = label;
      btn.setAttribute('aria-label', label);
      btn.onclick = () => editor.setPaperStyle({ lineColor: col });
      lineHost.append(btn);
    }
    const lineCustomWrap = document.createElement('label');
    lineCustomWrap.className = 'swatch custom-swatch';
    lineCustomWrap.style.setProperty('--ink', 'conic-gradient(#ef606e, #ffc652, #56c759, #3b81e0, #ae65d0, #ef606e)');
    lineCustomWrap.title = 'Màu đường kẻ tùy chỉnh';
    const lineCustom = document.createElement('input');
    lineCustom.id = 'paper-line-custom';
    lineCustom.type = 'color';
    lineCustom.value = '#82b7ef';
    lineCustom.setAttribute('aria-label', 'Màu đường kẻ tùy chỉnh');
    lineCustom.oninput = () => editor.setPaperStyle({ lineColor: lineCustom.value });
    lineCustomWrap.append(lineCustom);
    lineHost.append(lineCustomWrap);
  }
}
initPaperSwatches();

for (const btn of all('[data-paper-kind]')) {
  btn.onclick = () => editor.setPaperStyle({ paper: btn.dataset.paperKind });
}
if ($('paper-color-reset')) {
  $('paper-color-reset').onclick = () => editor.setPaperStyle({ paperColor: '#ffffff', lineColor: '#82b7ef' });
}

function closePanel(restoreFocus = false) {
  if (!openedPanel) return;
  const { button, panel } = openedPanel;
  panel.hidden = true;
  button.setAttribute('aria-expanded', 'false');
  if (restoreFocus) button.focus();
  openedPanel = null;
  const docOpen = $('doc-sheet') && !$('doc-sheet').hidden;
  const libOpen = $('library-panel') && !$('library-panel').hidden;
  if (!docOpen && !libOpen) {
    document.body.classList.remove('sheet-open');
    const backdrop = $('sheet-backdrop');
    if (backdrop) { backdrop.hidden = true; backdrop.style.pointerEvents = 'none'; }
  }
}

function positionPanel() {
  if (!openedPanel) return;
  const { button, panel } = openedPanel;
  const narrow = window.innerWidth <= 720;
  document.body.classList.toggle('sheet-open', narrow);
  const bd3 = $('sheet-backdrop');
  if (bd3) { bd3.hidden = !narrow; bd3.style.pointerEvents = narrow ? 'auto' : 'none'; }
  if (narrow) {
    panel.style.left = '';
    panel.style.right = '';
    panel.style.top = '';
    panel.style.bottom = '';
    panel.style.width = '';
    return;
  }
  const rect = button.getBoundingClientRect();
  const anchor = button.closest('.split-tool')?.getBoundingClientRect() ?? rect;
  const left = anchor.left + (anchor.width - panel.offsetWidth) / 2;
  const top = rect.bottom + 10;
  panel.style.left = `${Math.max(8, Math.min(left, innerWidth - panel.offsetWidth - 8))}px`;
  panel.style.right = 'auto';
  panel.style.bottom = 'auto';
  panel.style.top = `${top}px`;
  panel.style.width = '';
  panel.style.setProperty('--panel-height', `calc(100dvh - ${top + 16}px - env(safe-area-inset-bottom))`);
}

function openFloatingPanel(buttonId, panelId, activateTool) {
  const button = $(buttonId);
  const panel = $(panelId);
  if (!button || !panel) return;
  const wasOpen = openedPanel?.button === button;
  closePanel();
  if (wasOpen) return;
  activateTool?.();
  openedPanel = { button, panel };
  panel.hidden = false;
  panel.style.pointerEvents = 'auto';
  button.setAttribute('aria-expanded', 'true');
  positionPanel();
  panel.tabIndex = -1;
  try { panel.focus({ preventScroll: true }); } catch (_) {}
}

for (const [buttonId, panelId, activateTool] of [
  ['shape-options', 'shape-panel'],
  ['paper-options', 'paper-panel'],
  ['more-options', 'more-panel'],
]) {
  const button = $(buttonId);
  if (button) button.onclick = () => openFloatingPanel(buttonId, panelId, activateTool);
}

for (const button of all('[data-close-panel]')) button.onclick = () => closePanel(true);
document.addEventListener('pointerdown', (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  if (target.closest('.ribbon, .statusbar, .doc-sheet, .library-panel, .panel, .modal-backdrop, .gap-bar')) return;
  if (openedPanel && !openedPanel.panel.contains(target) && !openedPanel.button.contains(target)) closePanel();
}, true);
window.addEventListener('resize', positionPanel);
document.querySelector('.ribbon')?.addEventListener('scroll', positionPanel);
navigator.windowControlsOverlay?.addEventListener('geometrychange', positionPanel);

for (const button of all('[data-mode]')) {
  button.onclick = () => {
    if (button.dataset.mode === 'bg-stretch') {
      closePanel();
      if (!state?.hasBackground) {
        showToast('Chèn dòng dùng trên trang PDF. Chọn + → Chèn PDF để bắt đầu.');
        return;
      }
      activate(mode === 'bg-stretch' ? nib : 'bg-stretch');
      return;
    }
    if (button.id==='eraser' && mode==='eraser') {
      openFloatingPanel('eraser','eraser-panel');
      return;
    }
    activate(button.dataset.mode);
    closePanel(true);
  };
}
for (const button of all('[data-nib]')) {
  button.onclick = () => {
    const brush = brushNow();
    const next = button.dataset.nib;
    if (brush.type === next) return;
    // Keep the same ink, but remember separate widths for writing and highlighting.
    if ((next === 'marker') !== (brush.type === 'marker')) {
      const width = brush.otherWidth ?? (next === 'marker' ? 6 : 3);
      brush.otherWidth = brush.width;
      brush.width = width;
    }
    brush.type = next;
    rememberPen();
    activate(nib);
    savePreferences();
  };
}
const shapeLabels = ['Thẳng','Nét đứt','Mũi tên','Mũi tên đứt','Tròn','Elip','Vuông','Chữ nhật','Bình hành','Hình thoi','Tam giác','Tam giác vuông','Hình hộp','Hình trụ','Hình nón','Hình cầu','Tứ diện','Hình chóp','Lăng trụ'];
const shapeCells = all('[data-shape]');
shapeCells.forEach((cell,i)=>{
  cell.dataset.family = spatialShapes.has(cell.dataset.shape) ? 'solid' :
    ['line','arrow'].includes(cell.dataset.shape) ? 'lines' : 'flat';
  const label = document.createElement('span');
  label.textContent = shapeLabels[i];
  cell.append(label);
});
function pickFamily(family) {
  for (const b of all('#shape-groups button')) b.setAttribute('aria-pressed', b.dataset.group === family);
  for (const cell of shapeCells) cell.hidden = cell.dataset.family !== family;
  $('join-tool').hidden = family !== 'solid';
  if (family !== 'solid' && mode === 'join') activate(nib);
  document.querySelector('.shape-hint').hidden = family !== 'solid';
  document.querySelector('.fill-row').hidden = family === 'lines';
}
for(const b of all('#shape-groups button')) b.onclick = () => pickFamily(b.dataset.group);
pickFamily('lines');
for (const button of shapeCells) {
  button.onclick = () => {
    shape = button.dataset.shape;
    if (button.dataset.stroke) {
      shapeStroke = button.dataset.stroke;
    } else {
      shapeStroke = 'solid';
    }
    for (const cell of all('.shape-cell')) {
      cell.setAttribute('aria-pressed', String(cell === button));
    }
    applyShapeStyle();
    activate(shape);
    closePanel();
  };
}

function currentShapeFill() {
  if (shapeFillMode === 'pen') return brushNow().color;
  return null;
}

function updateBucketUI() {
  const btn = $('fill-bucket');
  if (!btn) return;
  const on = shapeFillMode !== 'none';
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  btn.style.setProperty('--bucket-fill', brushNow().color);
  const label = btn.querySelector('.fill-bucket-label');
  if (label) label.textContent = on ? 'Đang tô' : 'Không tô';
}

function applyShapeStyle() {
  const fill = currentShapeFill();
  editor.setBrush({
    ...brushNow(),
    dashed: shapeStroke === 'dashed',
    strokeStyle: shapeStroke,
    shapeFill: fill,
  });
  updateBucketUI();
}

$('fill-bucket').onclick = () => {
  shapeFillMode = shapeFillMode === 'none' ? 'pen' : 'none';
  applyShapeStyle();
  if (Object.hasOwn(shapeNames, mode)) activate(shape);
};

$('reset-pen').onclick = () => {
  penSlots[slot] = {...penDefaults[slot]};
  rememberPen();
  activate(nib);
  savePreferences();
};
function setPenWidth(value) {
  brushNow().width = Math.min(20, Math.max(1, value));
  activate(nib);
  savePreferences();
}
widths.forEach(button => button.onclick = () => setPenWidth(Number(button.value)));
$('stroke-width').oninput = event => setPenWidth(Number(event.target.value));
$('dashed').onchange = (event) => {
  brushNow().dashed = event.target.checked;
  activate(nib);
  savePreferences();
};

function updateEraserSize(size) {
  eraserSize = size;
  editor.setEraserSize(size);
  canvas.parentElement.style.setProperty('--eraser-size', `${size}px`);
  $('eraser-panel').style.setProperty('--eraser-size', `${size}px`);
  $('eraser-width').value = size;
  $('eraser-size').value = `${size} px`;
  for (const button of all('[data-eraser-size]')) {
    button.setAttribute('aria-pressed', Number(button.dataset.eraserSize) === size);
  }
}

const eraserSlider = $('eraser-width');
eraserSlider.min = eraserSizes.min;
eraserSlider.max = eraserSizes.max;
eraserSlider.oninput = () => {
  updateEraserSize(eraserSlider.valueAsNumber);
  savePreferences();
};
for (const button of all('[data-eraser-size]')) {
  button.onclick = () => {
    updateEraserSize(Number(button.dataset.eraserSize));
    savePreferences();
  };
}
updateEraserSize(eraserSize);

function moveEraserCursor(event) {
  const invertedPen = event.pointerType === 'pen' && (event.buttons & 32) !== 0;
  const mouseErase = event.pointerType==='mouse' && (event.buttons & 2) && Object.hasOwn(nibNames, mode);
  eraserCursor.hidden = mode !== 'eraser' && !invertedPen && !mouseErase;
  if (eraserCursor.hidden) return;
  const half = eraserSize / 2;
  eraserCursor.style.transform = `translate3d(${event.offsetX - half}px, ${event.offsetY - half}px, 0)`;
}
for (const name of ['pointerdown', 'pointermove']) canvas.addEventListener(name, moveEraserCursor);
for (const name of ['pointerleave', 'pointercancel']) canvas.addEventListener(name, () => { eraserCursor.hidden = true; });
canvas.addEventListener('pointerup', (event) => {
  if (event.pointerType !== 'mouse' || mode !== 'eraser') eraserCursor.hidden = true;
});

$('undo').onclick = () => editor.undo();
$('redo').onclick = () => editor.redo();
$('more-redo').onclick = () => {
  editor.redo();
  closePanel(true);
};
if ($('title')) $('title').oninput = () => editor.setTitle($('title').value);
if ($('title')) $('title').onblur = () => { $('title').value = state.title; };
if ($('title')) $('title').onkeydown = (event) => { if (event.key === 'Enter') event.target.blur(); };

$('new').onclick = () => {
  editor.newNote(state?.notebookId);
  activate(nib);
  closeDocSheet();
};
if ($('export-png')) {
  $('export-png').onclick = async () => {
    try {
      await editor.exportPng();
      closeDocSheet();
      showToast('Đã tải xuống ảnh PNG');
    } catch (err) {
      alert(err.message || String(err));
    }
  };
}
$('export-pdf').onclick = async () => {
  const filename = `${editor.safeFilename()}.pdf`;
  $('export-pdf').disabled = true;
  showToast('Đang tạo tệp PDF...');
  try {
    await editor.exportPdf({ a4: $('pdf-a4').checked });
    closeDocSheet();
    showToast(`Đã tải xuống ${filename}`);
  } catch (err) {
    alert(err.message || String(err));
  } finally {
    $('export-pdf').disabled = false;
  }
};
if ($('print-pdf')) {
  $('print-pdf').onclick = () => {
    editor.printPdf().catch(err => alert(err.message || String(err)));
  };
}
$('delete-selection').onclick = () => editor.deleteSelection();
$('duplicate-selection').onclick = () => editor.duplicateSelection();
const selWidthSteps = [1, 1.5, 2, 3, 4, 6, 8, 10, 14, 20];
let selWidth = brushNow()?.width || 2;
function syncSelectionStripWidth(val) {
  if (Number.isFinite(val)) selWidth = val;
  else selWidth = Math.round((brushNow()?.width || 2) * 10) / 10;
  if ($('sel-width-label')) $('sel-width-label').textContent = `${selWidth}px`;
}
if ($('sel-colors')) {
  addSwatches($('sel-colors'), colors.slice(0, 6), (color) => {
    editor.restyleSelection?.({ color });
  });
}
if ($('sel-color-custom')) {
  $('sel-color-custom').oninput = (e) => {
    editor.restyleSelection?.({ color: e.target.value });
  };
}
if ($('sel-width-down')) {
  $('sel-width-down').onclick = () => {
    const prev = [...selWidthSteps].reverse().find(v => v < selWidth - 0.05) ?? selWidthSteps[0];
    syncSelectionStripWidth(prev);
    editor.restyleSelection?.({ width: selWidth });
  };
}
if ($('sel-width-up')) {
  $('sel-width-up').onclick = () => {
    const next = selWidthSteps.find(v => v > selWidth + 0.05) ?? selWidthSteps.at(-1);
    syncSelectionStripWidth(next);
    editor.restyleSelection?.({ width: selWidth });
  };
}
function updateJoinStyle() {
  const style=$('join-style').value;
  for (const id of ['join-mid','join-cross']) $(id).disabled = style==='remove';
  editor.setJoinStyle({
    midpoints:$('join-mid').checked, intersections:$('join-cross').checked,
    dashed:style==='dashed', remove:style==='remove'
  });
  if(style==='remove') showToast('Chạm vào đường nối muốn xóa.');
}
$('join-style').onchange=updateJoinStyle;
$('join-mid').onchange=$('join-cross').onchange=updateJoinStyle;
$('join-done').onclick=()=>activate(nib);

const dockKey='ink-study-page-dock-v2';
function showPageDock(visible) {
  const toggle=$('dock-toggle');
  $('page-dock').hidden=!visible;
  toggle.setAttribute('aria-expanded',String(visible));
  toggle.title=visible?'Ẩn thanh trang và thu phóng':'Mở thanh trang và thu phóng';
  toggle.setAttribute('aria-label',toggle.title);
}
try { showPageDock(localStorage.getItem(dockKey)!=='closed'); }
catch { showPageDock(true); }
$('dock-toggle').onclick=()=>{
  closePanel();
  const visible=$('page-dock').hidden;
  showPageDock(visible);
  try { localStorage.setItem(dockKey,visible?'open':'closed'); } catch {}
};
$('more-page').onclick=()=>{ closePanel(); editor.addPage(true); };
$('page-prev').onclick = () => editor.jumpToPageNumber(state.sheetIndex);
$('page-next').onclick = () => editor.jumpToPageNumber(state.sheetIndex + 2);
$('page-add').onclick = () => editor.addPage(true);
$('page-delete').onclick = () => {
  if (state.pageCount <= 1) return;
  const question = state.groupSize > 1 ? 'Xóa cả nhóm '+state.groupSize+' trang PDF và nét viết trên nhóm này?' : 'Xóa trang hiện tại?';
  if (confirm(question)) {
    editor.deletePage();
    closeDocSheet();
  }
};
$('insert-image').onclick = () => {
  closeDocSheet();
  $('image-input').click();
};
$('image-input').onchange = async (event) => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  try {
    await editor.insertImageFile(file);
    activate('select');
  } catch (err) {
    alert(err.message || String(err));
  }
};

async function pasteImageFile(file) {
  await editor.insertImageFile(file);
  activate('select');
  showToast('Đã dán hình ảnh vào trang');
}

async function pasteFromClipboardApi() {
  closeDocSheet();
  closePanel();
  if (!navigator.clipboard?.read) {
    showToast('Trình duyệt không hỗ trợ nút dán — hãy nhấn Ctrl+V trực tiếp trên trang.');
    return;
  }
  try {
    const items = await navigator.clipboard.read();
    for (const item of items) {
      const imgType = item.types.find(t => t.startsWith('image/'));
      if (!imgType) continue;
      const blob = await item.getType(imgType);
      const ext = imgType.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'png';
      const file = new File([blob], `pasted-image.${ext}`, { type: imgType });
      await pasteImageFile(file);
      return;
    }
    showToast('Chưa thấy hình ảnh nào trong bộ nhớ tạm.');
  } catch {
    showToast('Không đọc được bộ nhớ tạm — hãy nhấn Ctrl+V trực tiếp trên trang.');
  }
}

if ($('paste-image')) $('paste-image').onclick = pasteFromClipboardApi;
if ($('more-paste-image')) $('more-paste-image').onclick = pasteFromClipboardApi;

document.addEventListener('paste', async (event) => {
  if (document.querySelector('#study[open], #toolbar-settings[open]')) return;
  const target = event.target;
  if (target instanceof Element && target.closest('input, textarea, select, [contenteditable]')) return;
  const cd = event.clipboardData;
  if (!cd) return;
  let imageFile = null;
  if (cd.items?.length) {
    for (const item of cd.items) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        imageFile = item.getAsFile();
        if (imageFile) break;
      }
    }
  }
  if (!imageFile && cd.files?.length) {
    for (const f of cd.files) {
      if (f.type?.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(f.name || '')) {
        imageFile = f;
        break;
      }
    }
  }
  if (!imageFile) return;
  event.preventDefault();
  try {
    await pasteImageFile(imageFile);
  } catch (err) {
    alert(err.message || String(err));
  }
});
$('zoom-out').onclick = () => editor.zoomBy(1 / 1.2);
$('zoom-in').onclick = () => editor.zoomBy(1.2);
$('zoom-fit').onclick = () => editor.fit();
if ($('fullscreen')) $('fullscreen').hidden = !document.fullscreenEnabled;
$('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    $('fullscreen').focus();
  }
};
document.addEventListener('fullscreenchange', () => {
  const full = Boolean(document.fullscreenElement);
  const button = $('fullscreen');
  button.innerHTML = icon(full ? 'exit' : 'fullscreen') + (full ? 'Thoát toàn màn hình' : 'Toàn màn hình');
});

document.addEventListener('keydown', (event) => {
  if (document.querySelector('dialog[open]')) return;
  if (event.key !== 'Escape' && (!$('pdf-modal').hidden || !$('install-guide').hidden)) return;
  if (event.key === 'Escape') {
    if (!$('pdf-modal').hidden) { closePdfModal(); return; }
    if (!$('install-guide').hidden) { closeInstallGuide(); return; }
    if (!$('library-panel').hidden) {
      closeLibrary();
      $('toc-toggle').offsetWidth ? $('toc-toggle').focus() : $('page-label').focus();
      return;
    }
    if (!$('doc-sheet').hidden) { closeDocSheet(); return; }
    if (openedPanel) closePanel(true);
    else if (mode==='join') activate(nib);
    else editor.clearSelection();
    return;
  }
  if (event.target.matches('input, textarea, select, [contenteditable]')) return;
  const key = event.key.toLowerCase();
  if (event.ctrlKey || event.metaKey) {
    if (key === 's') {
      event.preventDefault();
      saveIsFile();
      return;
    }
    if (key === 'z' || key === 'y') {
      event.preventDefault();
      if (event.shiftKey || key === 'y') editor.redo();
      else editor.undo();
    }
    if (key === 'd') {
      event.preventDefault();
      editor.duplicateSelection();
    }
    return;
  }
  if (event.altKey) return;
  if (key === 'delete' || key === 'backspace') editor.deleteSelection();
  if (key === 'b' || key === 'h') {
    const target = key === 'h' ? lastMarker : lastPen;
    if (target >= 0) choosePen(target);
    else showToast(key === 'h' ? 'Chạm lại một bút và chọn Dạ quang.' : 'Chạm lại một bút và chọn Bút bi, Bút mực hoặc Bút chì.');
  }
  if (/^[0-9]$/.test(key)) choosePen(key==='0' ? 9 : Number(key)-1);
  if (mode===nib && (key === '[' || key === ']')) {
    event.preventDefault();
    setPenWidth(brushNow().width + (key === ']' ? .5 : -.5));
  }
  if (['e','v','t','l'].includes(key)) closePanel();
  if (key === 'e') activate('eraser');
  if (key === 'v') activate('select');
  if (key === 't') activate('text');
  if (key === 'l') activate('laser');
});

let tocThumbObserver = null;

function ensureTocThumbObserver() {
  if (tocThumbObserver || typeof IntersectionObserver !== 'function') return tocThumbObserver;
  tocThumbObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const cv = entry.target;
      tocThumbObserver.unobserve(cv);
      if (cv.dataset.rendered === '1') continue;
      cv.dataset.rendered = '1';
      const pageIndex = Number(cv.dataset.pageIndex);
      const layerIdx = cv.dataset.layerIdx !== '' ? Number(cv.dataset.layerIdx) : null;
      editor?.renderThumbnail?.(cv, { pageIndex, layerIdx });
    }
  }, { root: $('toc-scroll'), rootMargin: '140px' });
  return tocThumbObserver;
}

function makeTocItem(title, meta, active, level, onClick, { thumbPageIndex = null, thumbLayerIdx = null, snippet = '' } = {}) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'toc-item';
  if (active) btn.setAttribute('aria-current', 'page');
  if (level > 0) btn.dataset.level = String(level);

  if (thumbPageIndex !== null) {
    const thumb = document.createElement('canvas');
    thumb.className = 'toc-thumb';
    thumb.width = 96;
    thumb.height = 124;
    thumb.dataset.pageIndex = String(thumbPageIndex);
    thumb.dataset.layerIdx = thumbLayerIdx !== null ? String(thumbLayerIdx) : '';
    const obs = ensureTocThumbObserver();
    if (obs) obs.observe(thumb);
    else editor?.renderThumbnail?.(thumb, { pageIndex: thumbPageIndex, layerIdx: thumbLayerIdx });
    btn.append(thumb);
  }

  const info = document.createElement('div');
  info.className = 'toc-item-info';
  const topRow = document.createElement('div');
  topRow.className = 'toc-item-row';
  const titleSpan = document.createElement('span');
  titleSpan.className = 'toc-item-title';
  titleSpan.textContent = title;
  const metaSpan = document.createElement('span');
  metaSpan.className = 'toc-item-meta';
  metaSpan.textContent = meta;
  topRow.append(titleSpan, metaSpan);
  info.append(topRow);
  if (snippet) {
    const snip = document.createElement('div');
    snip.className = 'toc-item-snippet';
    snip.textContent = snippet;
    info.append(snip);
  }
  btn.append(info);
  btn.onclick = onClick;
  return btn;
}

function renderTocPanel() {
  const toc = editor?.getTocData?.();
  if (!toc) return;
  if (tocThumbObserver) tocThumbObserver.disconnect();
  const pagesHost = $('toc-pages-list');
  const outlineSec = $('toc-outline-section');
  const outlineHost = $('toc-outline-list');
  const pdfSec = $('toc-pdf-section');
  const pdfHost = $('toc-pdf-list');
  const jumpInput = $('toc-jump-input');

  if (jumpInput) {
    jumpInput.max = String(state.sheetCount);
  }

  if (pagesHost) {
    pagesHost.textContent = '';
    let firstSheet = 1;
    for (const p of toc.pages) {
      const start = firstSheet;
      firstSheet += p.pdfPageCount || 1;
      const meta = p.hasPdf
        ? `PDF${p.pdfPageCount > 1 ? ` · ${p.pdfPageCount} tr` : ''}`
        : (p.markCount ? `${p.markCount} nét` : 'Trống');
      const title = p.pdfPageCount > 1 ? 'Trang '+start+'–'+(firstSheet-1) : 'Trang '+start;
      pagesHost.append(makeTocItem(title, meta, p.active, 0, () => {
        editor.jumpToPageNumber(start);
        if (window.innerWidth <= 720) closeLibrary();
        else renderTocPanel();
      }, { thumbPageIndex: p.index, snippet: p.snippet }));
    }
  }

  if (outlineSec && outlineHost) {
    const items = toc.pdfOutline || [];
    outlineSec.hidden = items.length === 0;
    outlineHost.textContent = '';
    for (const item of items) {
      const meta = item.pageNumber ? `Tr.${item.pageNumber}` : '';
      outlineHost.append(makeTocItem(item.title || 'Mục lục', meta, false, item.level || 0, () => {
        if (!item.pageNumber) return;
        const ok = editor.jumpToOriginalPdfPage(item.pageNumber);
        if (!ok) {
          showToast(`Trang PDF ${item.pageNumber} chưa được chèn vào ghi chú này`, 2400);
          return;
        }
        if (window.innerWidth <= 720) closeLibrary();
        else renderTocPanel();
      }));
    }
  }

  if (pdfSec && pdfHost) {
    const layers = toc.pdfLayers || [];
    pdfSec.hidden = layers.length === 0;
    pdfHost.textContent = '';
    const first = toc.pages.slice(0,toc.activePageIndex).reduce((n,p)=>n+(p.pdfPageCount||1),1);
    for (const layer of layers) {
      pdfHost.append(makeTocItem('Trang '+(first+layer.index), 'PDF gốc · '+layer.pdfPage, layer.active, 0, () => {
        editor.goToPdfLayer?.(layer.index);
        if (window.innerWidth <= 720) closeLibrary();
        else renderTocPanel();
      }, { thumbPageIndex: toc.activePageIndex, thumbLayerIdx: layer.index, snippet: layer.snippet }));
    }
  }
}

function openLibrary() {
  closePanel();
  closeDocSheet();
  $('library-panel').hidden = false;
  $('library-panel').style.pointerEvents = 'auto';
  $('drawer-title').textContent = 'Mục lục trang';
  $('toc-toggle').setAttribute('aria-expanded','true');
  $('page-label').setAttribute('aria-expanded','true');
  renderTocPanel();
  if (!$('library-backdrop')) {
    const backdrop = document.createElement('button');
    backdrop.id = 'library-backdrop';
    backdrop.className = 'library-backdrop';
    backdrop.type = 'button';
    backdrop.setAttribute('aria-label', 'Đóng bảng bên');
    backdrop.onclick = closeLibrary;
    document.body.append(backdrop);
  }
  const lb = $('library-backdrop');
  if (lb) { lb.hidden = false; lb.style.pointerEvents = 'auto'; }
  document.body.classList.add('sheet-open');
}

function closeLibrary() {
  $('library-panel').hidden = true;
  $('library-toggle').setAttribute('aria-expanded', 'false');
  $('toc-toggle')?.setAttribute('aria-expanded', 'false');
  $('page-label').setAttribute('aria-expanded','false');
  const backdrop = $('library-backdrop');
  if (backdrop) { backdrop.hidden = true; backdrop.style.pointerEvents = 'none'; }
  if ($('doc-sheet')?.hidden !== false) document.body.classList.remove('sheet-open');
}

if ($('toc-toggle')) {
  $('toc-toggle').onclick = () => {
    if ($('library-panel').hidden) openLibrary();
    else closeLibrary();
  };
}
if ($('page-label')) {
  $('page-label').onclick = openLibrary;
}
if ($('toc-add-page')) {
  $('toc-add-page').onclick = () => {
    editor.addPage(true);
    renderTocPanel();
  };
}
if ($('toc-jump-form')) {
  $('toc-jump-form').onsubmit = (e) => {
    e.preventDefault();
    const val = $('toc-jump-input')?.value;
    if (!val) return;
    const ok = editor.jumpToPageNumber?.(val);
    if (!ok) {
      showToast(`Không tìm thấy trang số ${val}`, 2000);
      return;
    }
    if (window.innerWidth <= 720) closeLibrary();
    else renderTocPanel();
  };
}
$('library-close').onclick = closeLibrary;
// PDF Page Selection Import Flow
let pendingPdf = null;
let importJob = null;
let pdfRequest = 0;
let pdfPickAll = false;
let pdfPreviewObserver = null;
let pdfThumbQueue = [];
let pdfThumbRunning = false;
let pdfThumbSession = 0;

function formatPageRanges(nums) {
  if (!nums.length) return '';
  const sorted = [...new Set(nums)].sort((a, b) => a - b);
  const parts = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === prev + 1) {
      prev = sorted[i];
    } else {
      parts.push(start === prev ? `${start}` : `${start}-${prev}`);
      start = prev = sorted[i];
    }
  }
  parts.push(start === prev ? `${start}` : `${start}-${prev}`);
  return parts.join(', ');
}

function syncPdfPreviewSelection(selectedSet) {
  const grid = $('pdf-preview-grid');
  if (!grid) return;
  for (const card of grid.querySelectorAll('.pdf-thumb-card')) {
    const pageNum = Number(card.dataset.page);
    card.setAttribute('aria-pressed', selectedSet.has(pageNum) ? 'true' : 'false');
  }
}

async function pumpPdfThumbQueue(session) {
  if (pdfThumbRunning) return;
  pdfThumbRunning = true;
  try {
    while (pdfThumbQueue.length && pendingPdf && session === pdfThumbSession) {
      const { pageNum, canvasEl } = pdfThumbQueue.shift();
      if (!canvasEl.isConnected || canvasEl.dataset.rendered === '1') continue;
      canvasEl.dataset.rendered = '1';
      await editor.renderPdfThumb?.(pendingPdf.pdf, pageNum, canvasEl).catch(() => {});
    }
  } finally {
    pdfThumbRunning = false;
    if (session !== pdfThumbSession && pendingPdf && pdfThumbQueue.length) {
      pumpPdfThumbQueue(pdfThumbSession);
    }
  }
}

function buildPdfPreviewGrid(pdfInfo) {
  const grid = $('pdf-preview-grid');
  if (!grid) return;
  if (pdfPreviewObserver) pdfPreviewObserver.disconnect();
  pdfThumbQueue = [];
  pdfThumbSession++;
  const session = pdfThumbSession;
  grid.textContent = '';

  const canObserve = typeof IntersectionObserver === 'function';
  if (canObserve) {
    pdfPreviewObserver = new IntersectionObserver((entries) => {
      if (session !== pdfThumbSession) return;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const card = entry.target;
        pdfPreviewObserver.unobserve(card);
        const cv = card.querySelector('.pdf-thumb-canvas');
        const pageNum = Number(card.dataset.page);
        if (cv && cv.dataset.rendered !== '1') {
          pdfThumbQueue.push({ pageNum, canvasEl: cv });
          pumpPdfThumbQueue(session);
        }
      }
    }, { root: grid, rootMargin: '150px' });
  }

  for (let n = 1; n <= pdfInfo.numPages; n++) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'pdf-thumb-card';
    card.dataset.page = String(n);
    card.setAttribute('aria-pressed', 'false');
    card.title = `Chọn / bỏ chọn trang ${n}`;

    const cv = document.createElement('canvas');
    cv.className = 'pdf-thumb-canvas';
    cv.width = 120;
    cv.height = 156;

    const check = document.createElement('span');
    check.className = 'pdf-thumb-check';
    check.setAttribute('aria-hidden', 'true');
    check.textContent = '✓';

    const lbl = document.createElement('span');
    lbl.className = 'pdf-thumb-label';
    lbl.textContent = `Trang ${n}`;

    card.append(cv, check, lbl);
    card.onclick = () => {
      if (!pendingPdf || importJob) return;
      const current = new Set(updatePdfCountPreview() || []);
      if (current.has(n)) current.delete(n);
      else current.add(n);
      const formatted = formatPageRanges([...current]);
      $('pdf-pages-input').value = formatted;
      if (pdfPickAll) setPdfMode(false);
      else updatePdfCountPreview();
    };
    grid.append(card);

    if (canObserve) pdfPreviewObserver.observe(card);
    else if (n <= 18) {
      pdfThumbQueue.push({ pageNum: n, canvasEl: cv });
    }
  }
  if (!canObserve) pumpPdfThumbQueue(session);
}

function updatePdfCountPreview() {
  if (!pendingPdf) return;
  const input = $('pdf-pages-input');
  const countEl = $('pdf-pages-count');
  const confirmBtn = $('pdf-modal-confirm');
  const pages = pdfPickAll
    ? Array.from({ length: pendingPdf.numPages }, (_, i) => i + 1)
    : parsePageSelection(input.value, pendingPdf.numPages);
  countEl.value = `${pages.length} trang`;
  countEl.textContent = `${pages.length} trang`;
  confirmBtn.disabled = Boolean(importJob) || pages.length === 0;
  syncPdfPreviewSelection(new Set(pages));
  return pages;
}

function setPdfMode(allPages) {
  pdfPickAll = allPages;
  $('pdf-mode-all').setAttribute('aria-pressed', allPages ? 'true' : 'false');
  $('pdf-mode-range').setAttribute('aria-pressed', allPages ? 'false' : 'true');
  $('pdf-range-wrap').hidden = allPages;
  updatePdfCountPreview();
}

function closePdfModal() {
  ++pdfRequest;
  importJob?.abort();
  importJob = null;
  if (pendingPdf) pendingPdf.pdf.destroy().catch(() => {});
  for (const id of ['pdf-mode-all', 'pdf-mode-range', 'pdf-pages-input', 'pdf-target-select']) $(id).disabled = false;
  if (pdfPreviewObserver) pdfPreviewObserver.disconnect();
  pdfThumbQueue = [];
  pdfThumbSession++;
  $('pdf-modal').hidden = true;
  $('pdf-progress').hidden = true;
  $('pdf-modal-confirm').disabled = false;
  if ($('pdf-preview-grid')) $('pdf-preview-grid').textContent = '';
  pendingPdf = null;
}

$('pdf-mode-all').onclick = () => setPdfMode(true);
$('pdf-mode-range').onclick = () => {
  setPdfMode(false);
  $('pdf-pages-input').focus();
};
$('pdf-pages-input').oninput = updatePdfCountPreview;
$('pdf-modal-close').onclick = closePdfModal;
$('pdf-modal-cancel').onclick = closePdfModal;

$('more-image').onclick = () => { closePanel(); $('insert-image').click(); };
$('more-pdf').onclick = () => { closePanel(); $('import-pdf').click(); };
$('import-pdf').onclick = () => {
  closeDocSheet();
  $('pdf-target-select').value = 'new-note';
  $('pdf-input').click();
};

async function openPdfFileForSelection(file) {
  if (!file) return;
  if (importJob) return;
  closePdfModal();
  const request = pdfRequest;
  try {
    const info = await editor.inspectPdfFile(file);
    if (request !== pdfRequest) { info.pdf.destroy().catch(() => {}); return; }
    pendingPdf = info;
    $('pdf-meta').textContent = `${info.name}.pdf · Tổng cộng ${info.numPages} trang`;
    const defaultEnd = Math.min(info.numPages, 15);
    $('pdf-pages-input').value = info.numPages <= 15 ? `1-${info.numPages}` : `1-${defaultEnd}`;
    $('pdf-progress').hidden = true;
    $('pdf-progress-fill').style.width = '0%';
    buildPdfPreviewGrid(info);
    setPdfMode(info.numPages <= 15);
    $('pdf-modal').hidden = false;
  } catch (err) {
    alert(err.message || String(err));
  }
}

$('pdf-input').onchange = async (event) => {
  const file = event.target.files?.[0];
  event.target.value = '';
  await openPdfFileForSelection(file);
};

$('pdf-modal-confirm').onclick = async () => {
  if (!pendingPdf || importJob) return;
  const pages = updatePdfCountPreview();
  if (!pages?.length) return;
  const target = $('pdf-target-select').value;
  const job = new AbortController();
  importJob = job;
  for (const id of ['pdf-mode-all', 'pdf-mode-range', 'pdf-pages-input', 'pdf-target-select']) $(id).disabled = true;
  $('pdf-modal-confirm').disabled = true;
  $('pdf-progress').hidden = false;
  try {
    await editor.importPdfPages(pendingPdf.pdf, pendingPdf.name, pages, {
      target,
      buffer: pendingPdf.buffer,
      signal: job.signal,
      onProgress: (done, total, pageNum) => {
        const pct = Math.round((done / total) * 100);
        $('pdf-progress-fill').style.width = `${pct}%`;
        $('pdf-progress-text').textContent = `Đang xử lý trang ${pageNum} (${done}/${total})...`;
      },
    });
    if (job.signal.aborted) return;
    pendingPdf = null; // The editor now owns the PDF document.
    importJob = null;
    closePdfModal();
    activate(nib);
    editor.goToPdfLayer(0);
    showToast('Đã chèn PDF. Bạn có thể viết ngay.');
  } catch (err) {
    if (job.signal.aborted) return;
    importJob = null;
    for (const id of ['pdf-mode-all', 'pdf-mode-range', 'pdf-pages-input', 'pdf-target-select']) $(id).disabled = false;
    $('pdf-modal-confirm').disabled = false;
    $('pdf-progress').hidden = true;
    alert(err.message || String(err));
  }
};

// Gap Management Controls
$('bg-adjust').onclick = () => {
  closeDocSheet();
  activate('bg');
};
if ($('doc-gap-mode')) $('doc-gap-mode').onclick = () => {
  closeDocSheet();
  activate('bg-stretch');
};
if ($('gap-done')) $('gap-done').onclick = () => activate(nib);
if ($('gap-clear-all')) $('gap-clear-all').onclick = () => {
  if (confirm('Xóa toàn bộ các khoảng trống đã chèn?')) editor.clearAllGaps();
};
if ($('doc-gap-reset')) $('doc-gap-reset').onclick = () => {
  if (confirm('Xóa toàn bộ các khoảng trống đã chèn?')) {
    editor.clearAllGaps();
    closeDocSheet();
  }
};
if ($('doc-pdf-clear')) $('doc-pdf-clear').onclick = () => {
  if (confirm(state.groupSize > 1 ? 'Gỡ nền của cả '+state.groupSize+' trang PDF? Nét viết sẽ được giữ lại.' : 'Gỡ nền PDF?')) {
    editor.clearBackground();
    closeDocSheet();
  }
};

// Doc sheet & Modals
function openDocSheet() {
  closePanel();
  closeLibrary();
  for (const section of all('#doc-sheet details')) section.open = false;
  $('doc-sheet').hidden = false;
  $('doc-sheet').scrollTop = 0;
  $('doc-sheet').style.pointerEvents = 'auto';
  const bd = $('sheet-backdrop');
  if (bd) { bd.hidden = false; bd.style.pointerEvents = 'auto'; }
  document.body.classList.add('sheet-open');
  $('doc-menu').setAttribute('aria-expanded', 'true');
}
function closeDocSheet() {
  $('doc-sheet').hidden = true;
  const bd = $('sheet-backdrop');
  if (bd) { bd.hidden = true; bd.style.pointerEvents = 'none'; }
  document.body.classList.remove('sheet-open');
  $('doc-menu').setAttribute('aria-expanded', 'false');
}
$('doc-menu').onclick = () => {
  if ($('doc-sheet').hidden) openDocSheet();
  else closeDocSheet();
};
if ($('dock-note-btn')) $('dock-note-btn').onclick = openDocSheet;
for(const section of all('.doc-fold')) section.ontoggle=()=>{
  if(section.open) section.scrollIntoView({block:'nearest'});
};
$('doc-close').onclick = closeDocSheet;
$('sheet-backdrop').onclick = () => {
  closeDocSheet();
  closePanel();
  closeLibrary();
};
if ($('open-paper-from-doc')) {
  $('open-paper-from-doc').onclick = () => {
    closeDocSheet();
    openFloatingPanel($('paper-options').offsetWidth ? 'paper-options' : 'doc-menu', 'paper-panel');
  };
}

function openInstallGuide() {
  closeDocSheet();
  $('install-guide').hidden = false;
  $('install-guide-close').focus();
}
function closeInstallGuide() {
  $('install-guide').hidden = true;
  $('doc-menu').focus();
}
$('install-guide-close').onclick = closeInstallGuide;
window.addEventListener('ink-open-install-guide', openInstallGuide);

if ($('backup-export')) {
  $('backup-export').onclick = async () => {
    showToast('Đang đóng gói bản sao lưu...');
    try {
      const json = await editor.exportBackup();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const now = new Date();
      const day = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      link.download = `InkStudy-backup-${day}.json`;
      link.href = url;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('Đã tải bản sao lưu (.json)');
      return true;
    } catch (err) {
      alert(err.message || String(err));
      return false;
    }
  };
}
$('save-rescue').onclick = () => {
  commitTextOverlay();
  $('backup-export').click();
};
if ($('backup-import')) $('backup-import').onclick = () => $('backup-input').click();
if ($('backup-input')) {
  $('backup-input').onchange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    if (data?.version !== 1 || !data.notebooks?.length || !data.notes?.length) throw new Error('Bản sao lưu không hợp lệ.');
    const merge = $('restore-mode').value === 'merge';
    const summary = data.notebooks.length + ' sổ, ' + data.notes.length + ' ghi chú.';
    if (!confirm(summary + (merge ? ' Thêm vào thư viện và giữ bài hiện có?' : ' Thay toàn bộ thư viện? Một bản sao hiện tại sẽ được tải xuống trước.'))) return;
    if (!merge) {
      if (!await $('backup-export').onclick()) return;
    }
    await editor.importBackup(text, merge);
      closeDocSheet();
      alert('Đã khôi phục dữ liệu thành công.');
    } catch (err) {
      alert(err.message || String(err));
    }
  };
}

function setRibbonCollapsed(collapsed) {
  closePanel();
  document.querySelector('.ribbon').classList.toggle('toolbar-collapsed', collapsed);
  $('toolbar-collapse').setAttribute('aria-pressed', String(collapsed));
  $('toolbar-collapse').title = collapsed ? 'Mở thanh công cụ' : 'Thu gọn thanh công cụ';
  $('toolbar-collapse').setAttribute('aria-label', $('toolbar-collapse').title);
  $('toolbar-collapse').querySelector('span').textContent = $('toolbar-collapse').title;
}
$('toolbar-collapse').onclick = () => setRibbonCollapsed($('toolbar-collapse').getAttribute('aria-pressed') !== 'true');

const palm = $('palm-reject');
if (palm) {
  palm.onchange = () => {
    palmManual = true;
    syncPalmUi(palm.checked, true);
    editor.setPalmRejection?.(palmRejection);
    savePreferences();
  };
}
if ($('palm-dock-btn')) {
  $('palm-dock-btn').onclick = () => {
    palmManual = true;
    const next = !palmRejection;
    syncPalmUi(next, true);
    editor.setPalmRejection?.(next);
    savePreferences();
    showToast(next ? 'Đã bật chế độ Chỉ bút (chống tì tay)' : 'Đã tắt chế độ Chỉ bút', 2000);
  };
}

function forceChromeInteractive() {
  for (const id of ['sheet-backdrop', 'library-backdrop', 'doc-sheet', 'library-panel', 'brush-panel', 'eraser-panel', 'shape-panel', 'paper-panel', 'more-panel', 'selection-strip', 'bg-strip', 'pdf-modal', 'install-guide', 'text-editor-overlay', 'toast']) {
    const el = $(id);
    if (el) {
      el.hidden = true;
      el.style.pointerEvents = '';
    }
  }
  document.body.classList.remove('sheet-open');
  if (eraserCursor) {
    eraserCursor.hidden = true;
    eraserCursor.style.width = '';
    eraserCursor.style.height = '';
    eraserCursor.style.transform = '';
  }
  document.querySelectorAll('.tool[aria-expanded="true"]:not(#dock-toggle)').forEach((btn) => btn.setAttribute('aria-expanded', 'false'));
  openedPanel = null;
}
forceChromeInteractive();
window.addEventListener('pageshow', forceChromeInteractive);

// Toast feedback
let toastTimer = 0;
function showToast(message, duration = 2600) {
  const el = $('toast');
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, duration);
}

// .is Temporary Editable Note File (Save & Resume Editing)
const isFileHandles = new Map();

async function saveIsFile(saveAs = false, share = false) {
  try {
    const noteId = state?.noteId;
    const { filename, text } = await editor.exportIsData({ share });
    let handle = !saveAs && noteId ? isFileHandles.get(noteId) : null;

    if (typeof window.showSaveFilePicker === 'function') {
      if (!handle) {
        try {
          handle = await window.showSaveFilePicker({
            suggestedName: filename,
            types: [{
              description: 'Tệp ghi chú Ink Study (.is)',
              accept: { 'application/x-ink-study': ['.is'] },
            }],
          });
          if (!share && noteId && handle) isFileHandles.set(noteId, handle);
        } catch (err) {
          if (err?.name === 'AbortError') return;
          handle = null;
        }
      }
      if (handle) {
        const writable = await handle.createWritable();
        await writable.write(text);
        await writable.close();
        closeDocSheet();
        showToast(`Đã lưu tệp ${handle.name || filename}`);
        return;
      }
    }

    const blob = new Blob([text], { type: 'application/x-ink-study' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = filename;
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
    closeDocSheet();
    showToast(`Đã tải xuống tệp ${filename}`);
  } catch (err) {
    alert(err.message || String(err));
  }
}

async function openIsFromFile(file, handle = null) {
  if (!file) return;
  try {
    const text = await file.text();
    const entry = await editor.importIsFile(text, file.name);
    study.close();
    if (handle && entry?.id) isFileHandles.set(entry.id, handle);
    closeDocSheet();
    showToast(`Đã mở "${entry.title}" — tiếp tục viết và sửa!`);
  } catch (err) {
    alert(err.message || String(err));
  }
}

$('share-is-btn').onclick = () => saveIsFile(true, true);
if ($('save-is-btn')) $('save-is-btn').onclick = () => saveIsFile(false);
$('dock-save-is').onclick = () => { closePanel(); saveIsFile(false); };
if ($('open-is-btn')) {
  $('open-is-btn').onclick = async () => {
    if (typeof window.showOpenFilePicker === 'function') {
      try {
        const [handle] = await window.showOpenFilePicker({
          multiple: false,
          types: [{
            description: 'Tệp ghi chú Ink Study (.is)',
            accept: { 'application/x-ink-study': ['.is'] },
          }],
        });
        if (handle) {
          const file = await handle.getFile();
          await openIsFromFile(file, handle);
          return;
        }
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    $('is-input')?.click();
  };
}
if ($('is-input')) {
  $('is-input').onchange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    await openIsFromFile(file);
  };
}

// Drag & drop .is, .pdf, or image directly onto workspace
let dragDepth = 0;
document.addEventListener('dragenter', (e) => {
  if (e.dataTransfer?.types?.includes('Files')) {
    e.preventDefault();
    dragDepth += 1;
    document.body.classList.add('drag-over');
  }
});
document.addEventListener('dragover', (e) => {
  if (e.dataTransfer?.types?.includes('Files')) e.preventDefault();
});
document.addEventListener('dragleave', () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) document.body.classList.remove('drag-over');
});
document.addEventListener('drop', async (e) => {
  if (!e.dataTransfer?.files?.length) return;
  e.preventDefault();
  dragDepth = 0;
  document.body.classList.remove('drag-over');
  if (document.querySelector('#study[open]')) return;
  const file = e.dataTransfer.files[0];
  const lower = (file.name || '').toLowerCase();
  if (lower.endsWith('.is')) {
    await openIsFromFile(file);
  } else if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
    await openPdfFileForSelection(file);
  } else if (file.type.startsWith('image/')) {
    try {
      await editor.insertImageFile(file);
      activate('select');
    } catch (err) {
      alert(err.message || String(err));
    }
  }
});

// Electron external .is file open event
window.addEventListener('ink-open-external-is', async (e) => {
  const detail = e?.detail;
  if (!detail?.text) return;
  try {
    const entry = await editor.importIsFile(detail.text, detail.name || '');
    showToast(`Đã mở "${entry.title}" — tiếp tục viết và sửa!`);
  } catch (err) {
    alert(err.message || String(err));
  }
});
setupToolbar({
  $, icon, showToast, defaults:penDefaults.map(p=>p.color), defaultPenCount,
  getPalette: () => penSlots.map(p=>p.color),
  getPenCount: () => penCount,
  applyPalette(palette, count) {
    const wasWriting = mode===nib;
    penCount = count;
    palette.forEach((color,i)=>penSlots[i].color=color);
    rememberPen();
    activate(wasWriting ? nib : mode);
    savePreferences();
  },
  closeMenus() { commitTextOverlay(); closePanel(); closeDocSheet(); closeLibrary(); },
  openPanel: openFloatingPanel,
});

const study = setupStudy(editor, { activate, showToast,
  dismissMenus() { commitTextOverlay(); closePanel(); closeDocSheet(); closeLibrary(); },
});
window.inkStudyReady = true;
window.dispatchEvent(new Event('ink-study-ready'));

// PWA File Handling API: open .is directly from Windows Explorer when installed
if ('launchQueue' in window && typeof window.launchQueue.setConsumer === 'function') {
  window.launchQueue.setConsumer(async (launchParams) => {
    if (!launchParams?.files?.length) return;
    for (const handle of launchParams.files) {
      try {
        const file = await handle.getFile();
        if (file) await openIsFromFile(file, handle);
      } catch (err) {
        console.warn('Could not open launched .is file', err);
      }
    }
  });
}

try {
  updateBucketUI?.();
  activate(nib);
  renderState(editor.getState());
  try {
    const draft = JSON.parse(sessionStorage.getItem(draftKey));
    if (draft?.noteId === state.noteId && draft.pageIndex === state.pageIndex && draft.mark?.text?.trim()) {
      editor.restoreTextDraft(draft);
      sessionStorage.removeItem(draftKey);
    }
  } catch { /* Ignore malformed drafts. */ }
  const params = new URLSearchParams(location.search);
  if (params.get('action') !== 'new' && params.get('launchIs') !== '1') study.home();
  if (params.get('action') === 'new') {
    commitTextOverlay();
    editor.newNote(state?.notebookId);
    const clean = new URL(location.href);
    clean.searchParams.delete('action');
    history.replaceState(null, '', clean.href);
  }
  if (params.get('launchIs') === '1') {
    fetch('./__launch_is.json', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(async (payload) => {
        if (!payload?.text) return;
        const entry = await editor.importIsFile(payload.text, payload.name || '');
        showToast(`Đã mở "${entry.title}" — tiếp tục viết và sửa!`);
      })
      .catch(err => console.warn('Could not load launched .is file', err));
  }
} catch (err) {
  console.error('Ink Study boot error', err);
}
