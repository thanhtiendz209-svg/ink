import { constructionPoints, sameSegment } from './sheets.js?v=0.43.0';

// One grammar for evaluation and display. Only recognized tokens go into MathML.
export function expression(source, display=false) {
  const input=source.toLowerCase().replace(/\s/g,'').replace(/π/g,'pi').replace(/²/g,'^2').replace(/³/g,'^3')
    .replace(/−/g,'-').replace(/×/g,'*').replace(/÷/g,'/').replace(/√/g,'sqrt').replace(/∛/g,'cbrt');
  const tokens=input.match(/\d*\.?\d+|sqrt|cbrt|root|asin|acos|atan|sin|cos|tan|abs|exp|log|ln|pi|[xe(),+*/^-]/g)||[];
  const fail=()=>{throw Error('Kiểm tra hàm số, ví dụ x^2 − 2 hoặc sin(x).');};
  if(tokens.join('')!==input || !tokens.length || tokens.length>160) fail();
  const functions={sqrt:Math.sqrt,cbrt:Math.cbrt,sin:Math.sin,cos:Math.cos,tan:Math.tan,
    asin:Math.asin,acos:Math.acos,atan:Math.atan,abs:Math.abs,exp:Math.exp,log:Math.log10,ln:Math.log};
  let i=0;
  function accept(t){if(tokens[i]!==t) return false;i++;return true;}
  function requireToken(t){if(!accept(t)) fail();}
  const row=body=>'<mrow>'+body+'</mrow>';
  const wrap=a=>row('<mo>(</mo>'+a+'<mo>)</mo>');
  const unwrap=a=>a.startsWith('<mrow><mo>(</mo>') && a.endsWith('<mo>)</mo></mrow>') ?
    a.slice('<mrow><mo>(</mo>'.length,-'<mo>)</mo></mrow>'.length) : a;
  function atom(){
    const t=tokens[i++];
    if(t==='x') return display?'<mi>x</mi>':x=>x;
    if(t==='pi') return display?'<mi>π</mi>':()=>Math.PI;
    if(t==='e') return display?'<mi>e</mi>':()=>Math.E;
    if(t==='('){
      const a=sum();requireToken(')');
      return display?wrap(a):a;
    }
    if(t==='root'){
      requireToken('(');const n=sum();requireToken(',');const a=sum();requireToken(')');
      if(display) return '<mroot>'+a+n+'</mroot>';
      return x=>{
        const degree=n(x),v=a(x);
        if(!Number.isSafeInteger(degree)||degree<1) return NaN;
        return v<0 && degree%2 ? -((-v)**(1/degree)) : v**(1/degree);
      };
    }
    if(Object.hasOwn(functions,t)){
      requireToken('(');const a=sum();requireToken(')');
      if(!display) return x=>functions[t](a(x));
      if(t==='sqrt')return '<msqrt>'+a+'</msqrt>';
      if(t==='cbrt')return '<mroot>'+a+'<mn>3</mn></mroot>';
      if(t==='abs')return row('<mo>|</mo>'+a+'<mo>|</mo>');
      return row('<mi>'+t+'</mi>'+wrap(a));
    }
    if(!Number.isFinite(Number(t))) fail();
    return display?'<mn>'+t+'</mn>':()=>Number(t);
  }
  function unary(){
    if(accept('-')){const a=unary();return display?row('<mo>−</mo>'+a):x=>-a(x);}
    if(accept('+'))return unary();
    const a=atom();
    if(!accept('^'))return a;
    const b=unary();
    return display?'<msup>'+a+unwrap(b)+'</msup>':x=>a(x)**b(x);
  }
  function product(){
    let result=unary();
    while(i<tokens.length&&![')',',','+','-'].includes(tokens[i])){
      const divide=accept('/'), times=!divide&&accept('*');
      if(!divide&&!times&&/^[\d.]/.test(tokens[i])&&/^[\d.]/.test(tokens[i-1]))fail();
      const a=result,b=unary();
      if(display) result=divide?'<mfrac>'+unwrap(a)+unwrap(b)+'</mfrac>':row(a+(times?'<mo>×</mo>':'')+b);
      else result=divide?x=>a(x)/b(x):x=>a(x)*b(x);
    }
    return result;
  }
  function sum(){
    let result=product();
    while(['+','-'].includes(tokens[i])){
      const plus=tokens[i++]==='+',a=result,b=product();
      if(display)result=row(a+'<mo>'+(plus?'+':'−')+'</mo>'+b);
      else result=plus?x=>a(x)+b(x):x=>a(x)-b(x);
    }
    return result;
  }
  const f=sum();
  if(i!==tokens.length)fail();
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
const joinColor='#e24436';
function solid(c, $, palette, lines) {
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
      edges.set(key,{a:u,b:t,line:[pts[u],pts[t]],seen:front||!!edges.get(key)?.seen});
    });
    return { i, ps, depth:ps.reduce((s,p)=>s+p[2],0)/ps.length };
  }).sort((a,b)=>a.depth-b.depth);
  for(const f of ordered) poly(f.ps,f.i);
  const segments=[];
  for(const edge of edges.values()) if(edge.seen || $('hidden').checked) {
    stroke(c,edge.line,ink,!edge.seen,edge.seen?2.6:1.7);
    segments.push(edge);
  }
  if($('height').checked) {
    const a=[0,0,-1], b=[0,0,pyramid?1.45:1];
    stroke(c,[project(a),project(b)],'#ba4030',true);
    segments.push({a,b});
  }
  if($('diag').checked) {
    const b=cube?6:pyramid?2:4;
    stroke(c,[pts[0],pts[b]],'#773eb4',true);
    segments.push({a:0,b});
  }
  if($('cut').checked) {
    const t=+$('level').value/100;
    const slice=v.slice(0, cube || pyramid?4:3).map(([x,y])=>[x*(pyramid?1-t:1),y*(pyramid?1-t:1),-1+(pyramid?2.45:2)*t]);
    slice.forEach((a,i)=>segments.push({a,b:slice[(i+1)%slice.length]}));
    const section=slice.map(project);
    stroke(c,[...section,section[0]],'#e65721',false,3); c.fillStyle='#ff912455'; c.fill();
  }
  for(const line of lines) stroke(c,[project(line.a),project(line.b)],joinColor,line.dashed,3);
  return constructionPoints(v,segments,lines,{
    midpoints:$('mid').checked, intersections:$('cross').checked
  }).map(({point,kind})=>({point,kind,xy:project(point)}));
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
        <div class="calculator">
          <div id="m-formula" aria-label="Xem trước hàm số"></div>
          <div id="m-keys" role="group" aria-label="Bàn phím hàm số"></div>
        </div>
        <p id="m-key-hint"></p>
      </div>
      <label id="m-rangebox">Phạm vi trục x <output id="m-value"></output>
        <input id="m-range" type="range" min="2" max="30" value="8"></label>
      <div id="m-space">
        <select id="m-solid" aria-label="Loại khối"><option value="cube">Lập phương</option><option value="pyramid">Chóp tứ giác đều</option><option value="prism">Lăng trụ tam giác</option></select>
        <div id="m-link-options">
          <div class="st-row">
            <label class="point-mid"><input type="checkbox" id="m-mid" checked> Trung điểm</label>
            <label class="point-cross"><input type="checkbox" id="m-cross" checked> Giao điểm</label>
            <label><input type="checkbox" id="m-line-dash"> Nét đứt</label>
            <button id="m-undo-line">Hoàn tác nối</button>
          </div>
          <div id="m-lines" class="st-row"></div>
        </div>
        <div class="st-row">
          <label><input type="checkbox" id="m-hidden" checked> Nét khuất</label>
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
          <details><summary>Hiển thị mặt và độ đậm</summary>
        <label>Độ đậm màu mặt<input type="range" id="m-opacity" min="0" max="100" value="24"></label>
        <p>Chọn mặt hiển thị</p><div class="st-row" id="m-faces"></div>
          </details>
          <details><summary>Góc xoay</summary>
        <label>Xoay ngang<input type="range" id="m-spin" min="-180" max="180" value="-32"></label>
        <label>Xoay dọc<input type="range" id="m-tilt" min="-80" max="80" value="24"></label>
          </details>
      </div>
    </section>
    <div><div class="st-paper"><canvas id="m-canvas" aria-label="Xem trước hình toán học"></canvas><div id="m-corners" aria-hidden="true"></div></div>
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
    preview();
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
    input.onkeyup=input.onclick=()=>{if(field===input)preview();};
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
    setShift(false);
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
  let shifted=false;
  const keys=[
    ['SHIFT'],['←'],['→'],['('],[')'],['x'],
    ['a/b'],['√','sqrt','∛','cbrt'],['∛','cbrt'],['ⁿ√','root'],['x²','²','x³','³'],['xʸ','^'],
    ['sin','sin','sin⁻¹','asin'],['cos','cos','cos⁻¹','acos'],['tan','tan','tan⁻¹','atan'],
    ['log','log','10ˣ','ten'],['ln','ln','eˣ','exp'],['|x|','abs'],
    ['x³','³'],['1/x'],['π'],['e'],['exp'],[','],
    ['7'],['8'],['9'],['DEL'],['AC'],
    ['4'],['5'],['6'],['×'],['÷'],
    ['1'],['2'],['3'],['+'],['−'],
    ['0'],['.'],['(−)','−'],['Tiếp']
  ];
  const hints={'a/b':'Phân số','x²':'Bình phương','x³':'Lập phương','xʸ':'Lũy thừa',
    '√':'Căn bậc hai','∛':'Căn bậc ba','ⁿ√':'Căn bậc n, nhập bậc rồi bấm Tiếp',
    '|x|':'Giá trị tuyệt đối','←':'Sang trái','→':'Sang phải',DEL:'Xóa bên trái',AC:'Xóa ô đang nhập',
    '1/x':'Nghịch đảo',log:'Logarit cơ số 10',ln:'Logarit tự nhiên',SHIFT:'Đổi chức năng phím',
    'Tiếp':'Sang ô tiếp theo hoặc ra khỏi ngoặc',',':'Ngăn cách bậc căn và biểu thức'};
  function preview(){
    const screen=$('formula');
    try {
      const math=expression(field.value,true);
      screen.innerHTML='<math displaystyle="true"><mi>y</mi><mo>=</mo>'+math+'</math>';
    } catch {
      const pos=field.selectionStart;
      screen.textContent='y = '+field.value.slice(0,pos)+'│'+field.value.slice(pos);
    }
    screen.title=field.value;
  }
  const buttons=keys.map(([key,token=key,alt,other],i)=>{
    const btn=document.createElement('button');
    btn.type='button';
    btn.className=i<24?'science':'digit';
    if (['DEL','AC'].includes(key)) btn.classList.add('clear');
    if (key==='Tiếp') btn.classList.add('advance');
    if (key==='SHIFT') btn.id='m-shift';
    btn.onpointerdown=e=>e.preventDefault();
    btn.onclick=()=>{
      if(key==='SHIFT'){setShift(!shifted);return;}
      const useAlt=shifted&&alt;
      if(shifted)setShift(false);
      press(useAlt?alt:key,useAlt?other:token);
    };
    $('keys').append(btn);
    return btn;
  });
  function setShift(on){
    shifted=on;
    buttons.forEach((b,i)=>{
      const [key,,alt]=keys[i];
      b.textContent=(on&&alt)||key;
      b.title=hints[b.textContent]||b.textContent;
      b.classList.toggle('alternate',!!(on&&alt));
    });
    $('shift').setAttribute('aria-pressed',on);
    $('key-hint').textContent=on?'SHIFT · Chọn chức năng màu vàng.':'Góc tính bằng radian. Bấm Tiếp để sang mẫu số hoặc ra khỏi căn.';
  }
  setShift(false);
  function press(key,token){
    let a=field.selectionStart,b=field.selectionEnd,offset=null;
    const val=field.value,selected=val.slice(a,b);
    let string=token;
    function move(pos){
      field.setSelectionRange(pos,pos);
      preview();
    }
    if(key==='←') return move(selected?a:Math.max(0,a-1));
    if(key==='→') return move(selected?b:Math.min(val.length,b+1));
    if(key==='Tiếp'){
      const rest=val.slice(b);
      const jump=rest.search(/[,)]/);
      if(jump===-1) return move(val.length);
      return move(b+jump+(rest.startsWith(')/(',jump)?3:1));
    }
    if(key==='AC'){a=0;b=val.length;string='';}
    else if(key==='DEL'){if(!selected)a=Math.max(0,a-1);string='';}
    else if((key===')'||key===',')&&!selected&&val[a]===key)return move(a+1);
    else if(key==='a/b'){
      let top=selected;
      if(!top && a && b===val.length){
        try{expression(val);top=val;a=0;}catch{}
      }
      string='('+top+')/()';
      offset=top?string.length-1:1;
    } else if(token==='root'){
      string='root(,'+selected+')';offset=5;
    } else if(key==='1/x')string='(1/('+(selected||'x')+'))';
    else if(['²','³','^'].includes(token)){
      const needsBase=!a||/[+×÷*/−^(,;\-]$/.test(val.slice(0,a).trim());
      string=(selected?'('+selected+')':needsBase?'x':'')+token;
    } else if(/^[a-z]{2,}$/.test(token)){
      string=(token==='ten'?'10^':token)+'('+selected+')';
      if(!selected)offset=string.length-1;
    }
    if(val.length-(b-a)+string.length>field.maxLength)return message('Tối đa 140 ký tự.');
    field.setRangeText(string,a,b,'end');
    if(offset!==null)field.setSelectionRange(a+offset,a+offset);
    if(matchMedia('(pointer: fine)').matches)field.focus({preventScroll:true});
    draw();
  }
  const palette=colors.map(color=>({color,visible:true}));
  function faces() {
    $('faces').replaceChildren();

    solids[$('solid').value].faces.forEach((_,i)=>{
      const l=document.createElement('label');
      const check=document.createElement('input');
      check.type='checkbox'; check.checked=palette[i].visible;
      check.oninput=()=>palette[i].visible=check.checked;
      l.append(check,'Mặt '+(i+1)); $('faces').append(l);
    });
  }
  function draw() {
    const kind=$('kind').value;
    for(const key of ['graph','space']) $(key).hidden=kind!==key;
    $('rangebox').hidden=!['graph','xy'].includes(kind);
    $('value').textContent='±'+$('range').value;
    for(const k of ['spin','tilt','hidden','height','diag','cut']) $(k).disabled=$('net').checked;
    $('levelbox').hidden=!$('cut').checked || $('net').checked;
    canvas.width=1440; canvas.height=960; c.scale(2,2);
    $('insert').disabled=false;
    $('hint').textContent=kind==='space'?($('net').checked?'Tắt khai triển để xoay hình.':'Kéo giữa hai chấm để nối. Kéo ở chỗ trống để xoay hình.'):'Hình được chèn dưới dạng ảnh có thể di chuyển và đổi kích thước.';
    $('corners').hidden=kind!=='space'||$('net').checked;
    if(kind==='graph')preview();
    try {
      if(kind==='space') renderSolid();
      else graph(c,kind,fields().map(input=>input.value.trim()),+$('range').value);
    } catch(e) { $('hint').textContent=e.message; $('insert').disabled=true; }
  }
  $('solid').oninput=()=>{drag=null;faces();showLines();};
  $('kind').oninput=$('net').oninput=()=>{drag=null;};
  root.addEventListener('input',draw);
  $('insert').onclick=async()=>{
    if(drag)return;
    $('insert').disabled=true;
    try { await insert(canvas); }
    catch(e) { message(e.message); $('insert').disabled=false; }
  };
  const groups=Object.fromEntries(Object.keys(solids).map(k=>[k,{lines:[],undo:[]}]));
  let targets=[],projected=[],drag=null;
  const current=()=>groups[$('solid').value];
  function saveLines(next){
    const group=current();
    group.undo.push(group.lines);
    if(group.undo.length>40) group.undo.shift();
    group.lines=next;
    showLines();
    draw();
  }
  function showLines(){
    const {lines,undo}=current();
    $('undo-line').disabled=!undo.length;
    $('lines').replaceChildren();
    for(const [index,line] of lines.entries()){
      const button=document.createElement('button');
      button.textContent='Đường '+(index+1)+' ×';
      button.title='Xóa đường '+(index+1);
      button.setAttribute('aria-label',button.title);
      button.style.borderBottom='3px '+(line.dashed?'dashed ':'solid ')+joinColor;
      button.onclick=()=>saveLines(lines.filter(l=>l!==line));
      $('lines').append(button);
    }
  }
  $('undo-line').onclick=()=>{
    const group=current();
    if(group.undo.length) group.lines=group.undo.pop();
    showLines();draw();
  };
  function point(e){
    const r=canvas.getBoundingClientRect();
    return [(e.clientX-r.left)*720/r.width,(e.clientY-r.top)*480/r.height];
  }
  function nearest([x,y]){
    let best=-1,dist=17*720/canvas.getBoundingClientRect().width;
    projected.forEach(([u,v],i)=>{
      const d=Math.hypot(u-x,v-y);
      if(d<dist){best=i;dist=d;}
    });
    return best;
  }
  function renderSolid(){
    const net=$('net').checked;
    targets=solid(c,$,palette,current().lines)||[];
    projected=targets.map(t=>t.xy);
    $('link-options').hidden=net;
    const dots=$('corners');
    while(dots.childElementCount>projected.length)dots.lastChild.remove();
    projected.forEach(([x,y],i)=>{
      const dot=dots.children[i]||dots.appendChild(document.createElement('i'));
      dot.dataset.kind=targets[i].kind;
      dot.style.left=(x/7.2)+'%';
      dot.style.top=(y/4.8)+'%';
      dot.classList.toggle('hot',drag?.a===i||drag?.b===i);
    });
    if(drag?.a>=0 && projected[drag.a]){
      stroke(c,[projected[drag.a],projected[drag.b]||drag.end],joinColor,$('line-dash').checked,3);
    }
  }
  canvas.onpointerdown=e=>{
    if(drag || e.button!==0 || $('kind').value!=='space' || $('net').checked)return;
    const start=point(e);
    drag={id:e.pointerId,a:nearest(start),b:-1,end:start,x:e.clientX,y:e.clientY,spin:+$('spin').value,tilt:+$('tilt').value};
    canvas.setPointerCapture(e.pointerId);
    draw();
  };
  canvas.onpointermove=e=>{
    if(!drag || e.pointerId!==drag.id)return;
    if(drag.a>=0){
      drag.end=point(e);drag.b=nearest(drag.end);
    }else{
      $('spin').value=drag.spin+e.clientX-drag.x;
      $('tilt').value=drag.tilt+e.clientY-drag.y;
    }
    draw();
  };
  canvas.onpointerup=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const start=drag.a,end=nearest(point(e));
    drag=null;
    if(start<0||end<0||start===end){draw();return;}
    const a=targets[start].point, b=targets[end].point;
    const lines=current().lines.filter(l=>!sameSegment(l,a,b));
    if(lines.length>=96){message('Mỗi khối có thể có tối đa 96 đường nối.');draw();return;}
    lines.push({a,b,dashed:$('line-dash').checked});
    saveLines(lines);
  };
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(drag?.id===e.pointerId){drag=null;draw();}
  };
  showLines();
  faces(); draw();
  return ()=>root.removeEventListener('input',draw);
}
