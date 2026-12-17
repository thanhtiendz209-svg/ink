// Arithmetic grammar only. The expression is never run as JavaScript.
export function expression(source) {
  const input = source.toLowerCase().replace(/\s/g,'').replace(/π/g,'pi').replace(/²/g,'^2').replace(/³/g,'^3').replace(/−/g,'-').replace(/×/g,'*').replace(/÷/g,'/').replace(/√/g,'sqrt');
  const tokens = input.match(/\d*\.?\d+|sqrt|sin|cos|tan|abs|exp|log|ln|pi|[xe()+*/^-]/g) || [];
  const fail = () => { throw Error('Kiểm tra hàm số, ví dụ x^2 - 2 hoặc sin(x).'); };
  if (tokens.join('') !== input || !tokens.length || tokens.length > 160) fail();
  const functions = { sqrt:Math.sqrt, sin:Math.sin, cos:Math.cos, tan:Math.tan,
    abs:Math.abs, exp:Math.exp, log:Math.log10, ln:Math.log };
  let i = 0;
  function accept(t) { if (tokens[i] === t) { i++; return true; } return false; }
  function group() {
    if (!accept('(')) fail();
    const value = sum();
    if (!accept(')')) fail();
    return value;
  }
  function atom() {
    if (accept('x')) return x => x;
    if (accept('pi')) return () => Math.PI;
    if (accept('e')) return () => Math.E;
    if (tokens[i] === '(') return group();
    const t = tokens[i++];
    if (Object.hasOwn(functions,t)) {
      const a = group();
      return x => functions[t](a(x));
    }
    if (!Number.isFinite(Number(t))) fail();
    return () => Number(t);
  }
  function unary() {
    if (accept('-')) { const a = unary(); return x => -a(x); }
    if (accept('+')) return unary();
    const a = atom();
    if (!accept('^')) return a;
    const b = unary();
    return x => a(x) ** b(x);
  }
  function product() {
    let result = unary();
    while (i < tokens.length && ![')', '+', '-'].includes(tokens[i])) {
      const divide = accept('/');
      if (!divide && !accept('*') && /^[\d.]/.test(tokens[i]) && /^[\d.]/.test(tokens[i-1])) fail();
      const a = result, b = unary();
      result = divide ? x => a(x)/b(x) : x => a(x)*b(x);
    }
    return result;
  }
  function sum() {
    let result = product();
    while (['+', '-'].includes(tokens[i])) {
      const plus = tokens[i++] === '+', a = result, b = product();
      result = plus ? x => a(x)+b(x) : x => a(x)-b(x);
    }
    return result;
  }
  const f = sum();
  if (i !== tokens.length) fail();
  return f;
}

const ink = '#173657', blue = '#1469be';
const curveColors = [blue,'#c14823','#0b806c'];
function stroke(c, points, color = ink, dashed = false, width = 2) {
  c.beginPath();
  for (const [x,y] of points) c.lineTo(x,y);
  c.lineWidth = width;
  c.setLineDash(dashed ? [6,5] : []);
  c.strokeStyle = color;
  c.stroke();
  c.setLineDash([]);
}
function label(c,t,x,y,size=17,color=ink) {
  c.fillStyle = color;
  c.font = size + 'px Cambria, Georgia, serif';
  c.fillText(t,x,y);
}
function graph(c,kind,source,range) {
  const unit = 320/range;
  c.translate(360,240);
  const axes = [[334,0,'x'],[0,-220,'y']];
    for (let i=-range;i<=range;i++) {
      const n = i*unit;
      stroke(c,[[n,-224],[n,224]],'#c3d8ec',false,1);
      stroke(c,[[-336,n],[336,n]],'#c3d8ec',false,1);
      if (i && i % Math.ceil(range/10) === 0) {
        label(c,i,n-6,19,14);
        if (Math.abs(n) < 200) label(c,-i,6,n+4,14);
      }
    }
  for (const [x,y,t] of axes) {
    const a=Math.atan2(y,x), k=-1;
    stroke(c,[[k*x,k*y],[x,y]]);
    stroke(c,[[x-11*Math.cos(a-.4),y-11*Math.sin(a-.4)],[x,y],[x-11*Math.cos(a+.4),y-11*Math.sin(a+.4)]]);
    label(c,t,x+6,y+18,21);
  }
  label(c,'O',-18,20);
  if (kind !== 'graph') return;
  if (!source.some(s=>s.trim())) throw Error('Nhập một hàm số để xem đồ thị.');
  source.forEach((s,i) => {
    if (!s.trim()) return;
    let f;
    try { f=expression(s); } catch(e) { throw Error('Hàm '+(i+1)+'. '+e.message); }
    const color=curveColors[i];
    c.beginPath();
    let last;
    for (let px=-334;px<=334;px+=.5) {
      const y=-unit*f(px/unit);
      if (!Number.isFinite(y) || Math.abs(y)>230) { last=undefined; continue; }
      if (last===undefined || Math.abs(last-y)>120) c.moveTo(px,y); else c.lineTo(px,y);
      last=y;
    }
    c.strokeStyle=color; c.lineWidth=2.6; c.stroke();
    label(c,'y = '+s,-330,-202+i*22,19,color);
  });
}

const solids = {
  cube: { v:[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],
    faces:[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]] },
  pyramid: { v:[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[0,0,1.45]],
    faces:[[0,3,2,1],[0,1,4],[1,2,4],[2,3,4],[3,0,4]] },
  prism: { v:[[-1,-.7,-1],[1,-.7,-1],[0,1,-1],[-1,-.7,1],[1,-.7,1],[0,1,1]],
    faces:[[0,2,1],[3,4,5],[0,1,4,3],[1,2,5,4],[2,0,3,5]] }
};
const colors=['#3399ed','#e8ad41','#17b396','#8e82e8','#e47575','#61bce9'];
function solid(c, $, palette) {
  const kind=$('solid').value, {v,faces}=solids[kind], cube=kind==='cube', pyramid=kind==='pyramid';
  const a=+$('spin').value*.017453293, b=+$('tilt').value*.017453293;
  const project=([x,y,z]) => {
    const d=x*Math.sin(a)+y*Math.cos(a);
    return [360+117*(x*Math.cos(a)-y*Math.sin(a)),240-117*(z*Math.cos(b)+d*Math.sin(b)),z*Math.sin(b)-d*Math.cos(b)];
  };
  const pts=v.map(project);
  const poly=(ps,i) => {
    if (!palette[i].visible) return;
    c.beginPath();
    for (const [x,y] of ps) c.lineTo(x,y);
    c.closePath();
    c.globalAlpha=+$('opacity').value/100;
    c.fillStyle=palette[i].color; c.fill(); c.globalAlpha=1;
  };
  if ($('net').checked) {
    const side=Math.hypot(1,1.7);
    const triangleNet=[[[0,0],[2,0],[1,-1.7]],[[0,2],[2,2],[1,3.7]],[[0,0],[2,0],[2,2],[0,2]],
      [[2,0],[2+side,0],[2+side,2],[2,2]],[[0,0],[-side,0],[-side,2],[0,2]]];
    const nets=kind==='prism'?triangleNet:cube ? [[1,2],[1,0],[1,1],[2,1],[3,1],[0,1]].map(([x,y])=>[[x,y],[x+1,y],[x+1,y+1],[x,y+1]])
      : [[[0,0],[2,0],[2,2],[0,2]],[[0,0],[2,0],[1,-2.646]],[[2,0],[2,2],[4.646,1]],
        [[2,2],[0,2],[1,4.646]],[[0,2],[0,0],[-2.646,1]]];
    nets.forEach((path,i)=>{
      const ps=path.map(([x,y])=>cube?[100+x*130,45+y*130]:kind==='prism'?[360+(x-1)*76,240+(y-1)*76]:[360+(x-1)*58,240+(y-1)*58]);
      poly(ps,i); stroke(c,[...ps,ps[0]]);
    });
    return;
  }
  const edges=new Map();
  const ordered=faces.map((face,i)=>{
    const ps=face.map(j=>pts[j]);
    const front=ps.reduce((s,[x,y],j)=>{const [u,v]=ps[(j+1)%ps.length];return s+x*v-y*u;},0)<0;
    face.forEach((u,j)=>{
      const t=face[(j+1)%face.length], key=[u,t].sort().join('-');
      edges.set(key,{line:[pts[u],pts[t]],seen:front||!!edges.get(key)?.seen});
    });
    return { i, ps, depth:ps.reduce((s,p)=>s+p[2],0)/ps.length };
  }).sort((a,b)=>a.depth-b.depth);
  for(const f of ordered) poly(f.ps,f.i);
  for(const {line,seen} of edges.values()) if(seen || $('hidden').checked) stroke(c,line,ink,!seen,seen?2.6:1.7);
  if($('height').checked) {
    const top=project([0,0,pyramid?1.45:1]),bottom=project([0,0,-1]);
    stroke(c,[bottom,top],'#ba4030',true); label(c,'O',bottom[0]+5,bottom[1]+15);
  }
  if($('diag').checked) stroke(c,[pts[0],pts[cube?6:pyramid?2:4]],'#773eb4',true);
  if($('cut').checked) {
    const t=+$('level').value/100;
    const section=v.slice(0, cube || pyramid?4:3).map(([x,y])=>project([x*(pyramid?1-t:1),y*(pyramid?1-t:1),-1+(pyramid?2.45:2)*t]));
    stroke(c,[...section,section[0]],'#e65721',false,3); c.fillStyle='#ff912455'; c.fill();
  }
  if($('names').checked) pts.forEach(([x,y],i)=>label(c,pyramid && i===4?'S':'ABCDEFGH'[i],x+(x<360?-19:6),y+(y<240?-6:20),21));
}

export function mathPanel({root, editor, insert, message}) {
  root.innerHTML = `
  <div class="st-row st-lead"><h2>Bộ công cụ Toán học</h2>
    <select id="m-kind" aria-label="Công cụ toán">
      <option value="graph">Đồ thị hàm số</option><option value="xy">Hệ trục Oxy</option>
      <option value="space">Hình không gian 3D</option>
    </select>
    <button id="m-insert" class="primary">Chèn vào trang</button>
  </div>
  <div class="st-work">
    <section class="st-controls">
      <div id="m-graph">
          <div id="m-functions"></div>
          <div class="st-row"><button id="m-add">+ Thêm hàm</button><button id="m-reset">Đặt lại</button></div>
        <div id="m-keys" role="group" aria-label="Bàn phím hàm số"></div>
          <p>Tối đa 3 hàm. Góc lượng giác tính bằng radian.</p>
      </div>
      <label id="m-rangebox">Phạm vi trục x <output id="m-value"></output>
        <input id="m-range" type="range" min="2" max="30" value="8"></label>
      <div id="m-space">
        <select id="m-solid" aria-label="Loại khối"><option value="cube">Lập phương</option><option value="pyramid">Chóp tứ giác đều</option><option value="prism">Lăng trụ tam giác</option></select>
        <div class="st-row">
          <label><input type="checkbox" id="m-hidden" checked> Nét khuất</label>
          <label><input type="checkbox" id="m-names" checked> Tên đỉnh</label>
          <label><input type="checkbox" id="m-height"> Đường cao</label>
          <label><input type="checkbox" id="m-diag"> Đường chéo</label>
          </div>
          <details><summary>Mặt cắt và khai triển</summary>
          <div class="st-row">
          <label><input type="checkbox" id="m-cut"> Mặt cắt ngang</label>
          <label><input type="checkbox" id="m-net"> Khai triển</label>
        </div>
        <label id="m-levelbox">Vị trí mặt cắt<input type="range" id="m-level" min="1" max="99" value="50"></label>
          </details>
          <details><summary>Màu các mặt và độ đậm</summary>
        <label>Độ đậm màu mặt<input type="range" id="m-opacity" min="0" max="100" value="24"></label>
        <p>Hiện và tô màu từng mặt</p><div class="st-row" id="m-faces"></div>
          </details>
          <details><summary>Góc xoay</summary>
        <label>Xoay ngang<input type="range" id="m-spin" min="-180" max="180" value="-32"></label>
        <label>Xoay dọc<input type="range" id="m-tilt" min="-80" max="80" value="24"></label>
          </details>
      </div>
    </section>
    <div><div class="st-paper"><canvas id="m-canvas" aria-label="Xem trước hình toán học"></canvas></div>
    <p id="m-hint" role="status"></p></div>
  </div>`;
  const $=id=>root.querySelector('#m-'+id);
  const canvas=$('canvas'), c=canvas.getContext('2d');
  const container=$('functions');
  const fields=()=>Array.from(container.querySelectorAll('input'));
  let field;
  function choose(input) {
    field=input;
    for(const f of fields()) f.parentElement.classList.toggle('is-current',f===input);
  }
  function syncFields() {
    const inputs=fields();
    inputs.forEach((input,i)=>{
      input.id=i?'m-f'+(i+1):'m-f';
      input.setAttribute('aria-label','Hàm số '+(i+1));
      input.parentElement.style.setProperty('--curve',curveColors[i]);
      const remove=input.nextElementSibling;
      remove.hidden=inputs.length===1;
      remove.setAttribute('aria-label','Xóa hàm '+(i+1));
    });
    $('add').disabled=inputs.length>=3;
  }
  function addField(value='') {
    const row=document.createElement('div');
    row.className='m-function';
    row.innerHTML='<span>y =</span><input maxlength="140" autocomplete="off" spellcheck="false" autocapitalize="off"><button type="button">×</button>';
    const input=row.querySelector('input');
    input.value=value;
    input.onfocus=()=>choose(input);
    input.oninput=()=>{
      const parts=input.value.split(';');
      if(parts.length===1) return;
      if(parts.length+fields().length-1>3) return message('Chỉ vẽ được tối đa 3 hàm.');
      input.value=parts.shift().trim();
      for(const part of parts) addField(part.trim());
      field.focus({preventScroll:true});
    };
    row.querySelector('button').onclick=()=>{
      row.remove();
      syncFields();
      if(field===input) choose(fields().at(-1));
      draw();
    };
    container.append(row);
    syncFields();
    choose(input);
    input.setSelectionRange(value.length,value.length);
  }
  function resetGraph() {
    container.replaceChildren();
    addField('x² − 2');
    $('range').value=8;
    draw();
  }
  $('add').onclick=()=>{
    if(fields().length>=3) return;
    addField();
    if(matchMedia('(pointer: fine)').matches) field.focus({preventScroll:true});
    draw();
  };
  $('reset').onclick=resetGraph;
  addField('x² − 2');
  const keys = [
    ['x'], ['x²','²'], ['x³','³'], ['xʸ','^'], ['√','sqrt'], ['|x|','abs'],
    ['sin'], ['cos'], ['tan'], ['ln'], ['log'], ['exp'],
    ['7'], ['8'], ['9'], ['÷'], ['('], [')'],
    ['4'], ['5'], ['6'], ['×'], ['π'], ['e'],
    ['1'], ['2'], ['3'], ['−'], ['←'], ['→'],
    ['0'], ['.'], ['1/x','1/'], ['+'], ['⌫'], ['AC']
  ];
  const hints = { 'x²':'Bình phương', 'x³':'Lập phương', 'xʸ':'Lũy thừa', '√':'Căn bậc hai',
    '|x|':'Giá trị tuyệt đối', '←':'Sang trái', '→':'Sang phải',
    '⌫':'Xóa bên trái', 'AC':'Xóa hàm đang nhập', '1/x':'Nghịch đảo', log:'Logarit cơ số 10', ln:'Logarit tự nhiên' };
  for (const [key, token = key] of keys) {
    const btn = document.createElement('button');
    btn.type='button';
    btn.textContent=key;
    btn.title=hints[key] || key;
    btn.onpointerdown = e => e.preventDefault();
    btn.onclick = () => {
      let a = field.selectionStart, b = field.selectionEnd;
      const selected = field.value.slice(a,b);
      let string = token;
      if (key === '←' || key === '→') {
        const pos = key === '←' ? (selected ? a : Math.max(0,a-1)) : (selected ? b : Math.min(field.value.length,b+1));
        field.setSelectionRange(pos,pos);
        return;
      }
      if (key === 'AC') { a=0; b=field.value.length; string=''; }
      else if (key==='1/x') string='(1/('+(selected||'x')+'))';
      else if (key === '⌫') { if (!selected) a=Math.max(0,a-1); string=''; }
      else if (key === ')' && !selected && field.value[a] === ')') {
        field.setSelectionRange(a+1,a+1); return;
      } else if (['²','³','^'].includes(token)) {
        const needsBase = !a || /[+×÷*/−^(;\-]$/.test(field.value.slice(0,a).trim());
        string = (selected ? '('+selected+')' : needsBase ? 'x' : '') + token;
      } else if (/^[a-z]{2,}$/.test(token)) string=token+'('+selected+')';
      if (field.value.length - (b-a) + string.length > field.maxLength) return message('Tối đa 140 ký tự.');
      field.setRangeText(string,a,b,'end');
      if (!selected && string.endsWith('()')) field.setSelectionRange(a+string.length-1,a+string.length-1);
      if (matchMedia('(pointer: fine)').matches) field.focus({preventScroll:true});
      draw();
    };
    $('keys').append(btn);
  }
  const palette=colors.map(color=>({color,visible:true}));
  function faces() {
    $('faces').replaceChildren();

    solids[$('solid').value].faces.forEach((face,i)=>{
      const name=face.map(j=>$('solid').value==='pyramid' && j===4?'S':'ABCDEFGH'[j]).join('');
      const l=document.createElement('label');
      const check=document.createElement('input'), color=document.createElement('input');
      check.type='checkbox'; check.checked=palette[i].visible;
      check.oninput=()=>palette[i].visible=check.checked;
      color.type='color'; color.value=palette[i].color;
      color.setAttribute('aria-label','Màu mặt '+name);
      color.oninput=()=>palette[i].color=color.value;
      l.append(check,name,color); $('faces').append(l);
    });
  }
  function draw() {
    const kind=$('kind').value;
    for(const key of ['graph','space']) $(key).hidden=kind!==key;
    $('rangebox').hidden=!['graph','xy'].includes(kind);
    $('value').textContent='±'+$('range').value;
    for(const k of ['spin','tilt','hidden','names','height','diag','cut']) $(k).disabled=$('net').checked;
    $('levelbox').hidden=!$('cut').checked || $('net').checked;
    canvas.width=1440; canvas.height=960; c.scale(2,2);
    $('insert').disabled=false;
    $('hint').textContent=kind==='space'?($('net').checked?'Tắt khai triển để xoay hình.':'Kéo hình để xoay trước khi chèn.'):'Hình được chèn dưới dạng ảnh có thể di chuyển và đổi kích thước.';
    try {
      if(kind==='space') solid(c,$,palette);
      else graph(c,kind,fields().map(input=>input.value.trim()),+$('range').value);
    } catch(e) { $('hint').textContent=e.message; $('insert').disabled=true; }
  }
  $('solid').oninput=faces;
  root.addEventListener('input',draw);
  $('insert').onclick=async()=>{
    $('insert').disabled=true;
    try { await insert(canvas); }
    catch(e) { message(e.message); $('insert').disabled=false; }
  };
  canvas.onpointerdown=e=>{
    if($('kind').value!=='space'||$('net').checked) return;
    canvas.setPointerCapture(e.pointerId);
    const x=e.clientX, y=e.clientY, a=+$('spin').value,b=+$('tilt').value;
    canvas.onpointermove=ev=>{
      $('spin').value=a+ev.clientX-x; $('tilt').value=b+ev.clientY-y;
      draw();
    };
  };
  canvas.onlostpointercapture=()=>canvas.onpointermove=null;
  faces(); draw();
  return ()=>root.removeEventListener('input',draw);
}
