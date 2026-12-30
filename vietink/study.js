import { mathPanel } from './math.js?v=0.43.0';

function fold(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd');
}

function libraryPanel({root, editor, close, go, message, dialog}) {
  root.innerHTML = `
    <div class="st-row st-lead">
      <div><button id="st-back" hidden>← Tất cả sổ</button><h2 id="st-title"></h2><p id="st-count"></p></div>
      <button id="st-trash">Thùng rác</button>
      <button id="st-empty" class="st-danger" hidden>Dọn sạch thùng rác</button>
      <button id="st-new" class="primary">+ Tạo sổ</button>
    </div>
    <p id="st-retention" hidden>Ghi chú sẽ bị xóa vĩnh viễn sau 7 ngày kể từ khi chuyển vào Thùng rác. Nếu ứng dụng đang đóng, các mục quá hạn sẽ được dọn khi mở lại.</p>
    <form id="st-create" class="st-row" hidden>
      <input aria-label="Tên sổ mới" placeholder="Tên sổ mới" maxlength="90" required>
      <button class="primary">Tạo sổ</button><button type="button">Hủy</button>
    </form>
    <div class="st-row st-filter">
      <input type="search" id="st-search" aria-label="Tìm trong thư viện">
      <button type="button" id="st-filter-btn" aria-expanded="false" aria-controls="st-extra">Bộ lọc</button>
    </div>
    <div id="st-extra" class="st-row" hidden>
      <select id="st-subject" aria-label="Môn học"></select>
      <select id="st-chapter" aria-label="Chương"></select>
      <label><input type="checkbox" id="st-bookmarks"> Ghi chú có trang đã đánh dấu</label>
      <button id="st-clear-filter">Bỏ lọc</button>
    </div>
    <button id="st-resume" hidden>
      <span><small>Tiếp tục học</small><strong></strong><span class="st-location"></span></span><b aria-hidden="true">→</b>
    </button>
    <h3 id="st-books-heading">Sổ của tôi</h3>
    <div class="st-row" id="st-filters"></div>
    <section class="st-cards" aria-label="Kết quả"></section>`;
  const $ = s => root.querySelector(s);
  const search = $('#st-search'), subject = $('#st-subject'), chapter = $('#st-chapter');
  const results = $('.st-cards'), create = $('#st-create'), name = create.querySelector('input');
  let bookId = null, trash = false, filter = 'recent', editId = null, menu;
  const names = {recent:'Tất cả', favorite:'★ Yêu thích', pdf:'PDF'};
  const filterBtn=$('#st-filter-btn'), filters=$('#st-extra'), markedOnly=$('#st-bookmarks'), resume=$('#st-resume');
  function expandFilters(open) {
    filters.hidden=!open;
    filterBtn.setAttribute('aria-expanded',open);
  }
  filterBtn.onclick=()=>expandFilters(filters.hidden);
  $('#st-clear-filter').onclick=()=>{subject.value='';chapter.value='';markedOnly.checked=false;refresh();};
  markedOnly.onchange=refresh;
  resume.onclick=close;
  function totalPages(n) {
    return n.pages.reduce((total,p)=>total+(p.bg?.layers?.length || 1),0);
  }
  function button(host, label, action, cls='') {
    const b = document.createElement('button');
    b.textContent=label;
    b.onclick=action;
    b.className=cls;
    host.append(b);
    return b;
  }
  function hideMenu() {
    if (!menu) return;
    menu.panel.hidden=true;
    menu.trigger.setAttribute('aria-expanded','false');
    menu=null;
  }
  function outside(e) {
    if (menu && !menu.panel.contains(e.target) && !menu.trigger.contains(e.target)) hideMenu();
  }
  function cancel(e) {
    if (menu) { e.preventDefault(); menu.trigger.focus(); hideMenu(); }
    else if (!create.hidden) { e.preventDefault(); create.hidden=true; }
    else if (editId) { e.preventDefault(); editId=null; refresh(); }
    else if (bookId || trash) { e.preventDefault(); navigate(); }
    else if (dialog.classList.contains('st-home')) e.preventDefault();
  }
  dialog.addEventListener('pointerdown',outside);
  dialog.addEventListener('cancel',cancel);
  function navigate(id=null, bin=false, query='') {
    bookId=id; trash=bin; filter='recent'; editId=null;
    expandFilters(false); markedOnly.checked=false;
    create.hidden=true; search.value=query; subject.value=''; chapter.value='';
    root.scrollTop=0;
    refresh();
  }
  for (const [id,label] of Object.entries(names)) {
    button($('#st-filters'),label,()=>{ filter=id; editId=null; refresh(); }).dataset.filter=id;
  }
  $('#st-back').onclick=()=>navigate();
  $('#st-trash').onclick=()=>{editor.checkTrash(); navigate(null,true);};
  const updateTrash=()=>{if(trash) refresh();};
  window.addEventListener('ink-trash-changed',updateTrash);
  $('#st-empty').onclick=async()=>{
    const count=editor.catalog().trash?.length || 0;
    if(!count || !confirm('Xóa vĩnh viễn tất cả '+count+' ghi chú trong Thùng rác, kể cả mục không hiện khi tìm kiếm? Không thể hoàn tác.')) return;
    const ok=await editor.emptyTrash();
    message(ok?'Đã dọn sạch Thùng rác.':'Không lưu được thay đổi. Hãy kiểm tra trạng thái lưu.');
  };
  $('#st-new').onclick=()=>{
    if (bookId) { editor.newNote(bookId); close(); return; }
    create.hidden=false; name.value=''; name.focus();
  };
  create.querySelector('[type=button]').onclick=()=>create.hidden=true;
  create.onsubmit=e=>{
    e.preventDefault();
    if (!name.value.trim()) { name.focus(); return; }
    const book=editor.createNotebook(name.value.trim(),{empty:true});
    navigate(book.id);
  };
  function options(select, label, values) {
    const value=select.value;
    select.replaceChildren(new Option(label,''));
    for (const v of [...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'vi')))
      select.add(new Option(v,v));
    select.value=values.includes(value)?value:'';
  }
  function match(n,query) {
    if (!query || fold([n.title,n.subject,n.chapter,n.tags].join(' ')).includes(query)) return null;
    let first=1;
    for(const [pi,p] of n.pages.entries()){
      const mark=p.marks.find(m=>m.type==='text' && fold(m.text).includes(query));
      if(mark){
        const layer=editor.pdfLayerAt(p.bg,mark.y);
        return {pi,li:layer<0?null:layer,number:first+Math.max(0,layer)};
      }
      first+=p.bg?.layers?.length||1;
    }
    return -1;
  }
  function books(lib,query) {
    const grouped=new Map(lib.notebooks.map(b=>[b.id,[]]));
    for(const n of lib.notes) grouped.get(n.notebookId)?.push(n);
    lib.notebooks.forEach((book,i)=>{
      const entries=grouped.get(book.id);
      const titleMatch=fold(book.name).includes(query);
      const count=titleMatch?entries.length:entries.filter(n=>match(n,query)!==-1).length;
      if(!titleMatch && !count) return;
      const card=document.createElement('article');
      card.className='st-book-card';
      results.append(card);
      const b=button(card,'',()=>navigate(book.id,false,titleMatch?'':search.value),'st-book');
      b.style.setProperty('--cover',['#2563b5','#117e75','#8258b1','#b95a35','#46649d'][i%5]);
      b.innerHTML='<span class="st-cover" aria-hidden="true"><i></i></span><span class="st-book-info"><strong></strong><small></small></span><span aria-hidden="true">›</span>';
      b.querySelector('strong').textContent=book.name;
      const panel=menuFor(card,'Tùy chọn sổ '+book.name);
      button(panel,'Đổi tên sổ',()=>{
        hideMenu();
        const name=prompt('Tên sổ',book.name);
        if(name?.trim()) {editor.renameNotebook(book.id,name.trim().slice(0,90));refresh();}
      });
      button(panel,'Xóa sổ',()=>{
        hideMenu();
        const detail=entries.length ? ' Cả '+entries.length+' ghi chú sẽ được chuyển vào Thùng rác.' : ' Sổ này đang trống.';
        const fallback=lib.notebooks.length===1 ? ' Ứng dụng sẽ tạo một sổ trống thay thế.' : '';
        if(!confirm('Xóa sổ “'+book.name+'”?'+detail+fallback)) return;
        if(!editor.deleteNotebook(book.id)) return message('Chưa thể xóa sổ.');
        refresh();
        message(entries.length?'Đã xóa sổ và chuyển ghi chú vào Thùng rác.':'Đã xóa sổ trống.');
      },'st-remove');
      b.querySelector('small').textContent=count+(titleMatch?' ghi chú':' ghi chú phù hợp');
    });
    if(!results.childElementCount) results.textContent='Không tìm thấy sổ hoặc ghi chú phù hợp.';
  }
  function menuFor(card,label) {
    const trigger=button(card,'⋯',null,'st-more');
    trigger.setAttribute('aria-label',label);
    trigger.setAttribute('aria-expanded','false');
    const panel=document.createElement('div');
    panel.className='st-menu';
    panel.hidden=true; card.append(panel);
    trigger.onclick=()=>{
      const open=menu?.trigger===trigger;
      hideMenu();
      if (open) return;
      menu={panel,trigger}; panel.hidden=false;
      trigger.setAttribute('aria-expanded','true');
      panel.scrollIntoView({block:'nearest'});
    };
    return panel;
  }
  function actions(card,n) {
    const panel=menuFor(card,'Tùy chọn ghi chú '+n.title);
    button(panel,'Đổi tên',()=>{
      hideMenu();
      const title=prompt('Tên ghi chú',n.title);
      if(title?.trim()) {editor.renameNote(n.id,title.trim().slice(0,100));refresh();}
    });
    button(panel,'Phân loại',()=>{editId=editId===n.id?null:n.id;refresh();});
    button(panel,'Xóa ghi chú',()=>{
      hideMenu();
      const last=editor.catalog().notes.length===1;
      const warning=last?' Ứng dụng sẽ tạo một ghi chú trống thay thế.':'';
      if(!confirm('Chuyển “'+n.title+'” vào Thùng rác?'+warning)) return;
      if(last) editor.newNote(n.notebookId);
      if(!editor.deleteNote(n.id)) return message('Chưa thể xóa ghi chú.');
      editId=null; refresh(); message('Đã chuyển ghi chú vào Thùng rác.');
    },'st-remove');
  }
  function refresh() {
    hideMenu();
    const lib=editor.catalog(), book=lib.notebooks.find(b=>b.id===bookId);
    const home=!book && !trash, query=fold(search.value.trim());
    const notes=trash?[...(lib.trash||[])]:lib.notes.filter(n=>n.notebookId===bookId);
    $('#st-title').textContent=home?'Thư viện học tập':trash?'Thùng rác':book.name;
    $('#st-count').textContent=home ? lib.notebooks.length+' sổ · '+lib.notes.length+' ghi chú' : notes.length+' ghi chú';
    $('#st-back').hidden=home;
    $('#st-new').hidden=trash;
    $('#st-trash').hidden=!home;
    $('#st-books-heading').hidden=!home || !!query;
    const active=lib.notes.find(n=>n.id===lib.activeNoteId);
    resume.hidden=!home || !!query || !active || (active.title==='Ghi chú mới' && active.pages.length===1 &&
      !active.pages[0].marks.length && !active.pages[0].bg);
    if (!resume.hidden) {
      const position=editor.getState();
      resume.querySelector('strong').textContent=active.title || 'Chưa đặt tên';
      const activeBook=lib.notebooks.find(b=>b.id===active.notebookId);
      resume.querySelector('.st-location').textContent=(activeBook?.name || 'Sổ tay')+' · Trang '+(position.sheetIndex+1)+' / '+position.sheetCount;
    }
    $('#st-retention').hidden=!trash;
    $('#st-empty').hidden=!trash || !notes.length;
    $('#st-new').textContent=home?'+ Tạo sổ':'+ Ghi chú mới';
    search.placeholder=home?'Tìm sổ, ghi chú, thẻ hoặc nội dung đã gõ…':'Tìm trong '+(trash?'Thùng rác':'sổ này')+'…';
    filterBtn.hidden=$('#st-filters').hidden=!book;
    results.replaceChildren();
    if(home) {books(lib,query);return;}
    options(subject,'Tất cả môn',notes.map(n=>n.subject));
    options(chapter,'Tất cả chương',notes.filter(n=>!subject.value || subject.value===n.subject).map(n=>n.chapter));
    const hasMarks=notes.some(n=>n.pages.some(p=>p.bookmark||p.bg?.bookmarks?.length));
    markedOnly.parentElement.hidden=!hasMarks;
    if(!hasMarks) markedOnly.checked=false;
    const count=[subject.value,chapter.value,markedOnly.checked].filter(Boolean).length;
    filterBtn.textContent=count?'Bộ lọc ('+count+')':'Bộ lọc';
    for(const b of root.querySelectorAll('[data-filter]')) b.setAttribute('aria-pressed',b.dataset.filter===filter);
    for(const n of notes.sort((a,b)=>(b.deletedAt||b.updatedAt)-(a.deletedAt||a.updatedAt))) {
      if ((subject.value && subject.value!==n.subject) || (chapter.value && chapter.value!==n.chapter)) continue;
      const hit=match(n,query);
      if(hit===-1) continue;
      const details=[n.subject,n.chapter,n.tags,trash?n.oldBook:null].filter(Boolean).join(' · ');
      const hasPdf=n.pages.some(p=>p.bg?.src||p.bg?.pdfId||p.bg?.layers?.length);
      const marked=n.pages.some(p=>p.bookmark||p.bg?.bookmarks?.length);
      if ((filter==='favorite'&&!n.favorite)||(filter==='pdf'&&!hasPdf)||(markedOnly.checked&&!marked)) continue;
      const card=document.createElement('article');
      card.className='st-card';
      card.innerHTML='<small></small><h3></h3><p></p><div class="st-row"></div>';
      const row=card.querySelector('.st-row');
      card.querySelector('small').textContent=(hasPdf?'PDF':'Ghi chú')+' · '+new Date(n.deletedAt||n.updatedAt).toLocaleDateString('vi-VN');
      card.querySelector('p').textContent=[details, totalPages(n)+' trang'].filter(Boolean).join(' · ');
      results.append(card);
      if(trash) {
        card.querySelector('h3').textContent=n.title;
        const expires=document.createElement('time');
        const date=new Date(editor.trashDeadline(n));
        expires.className='st-expiry';
        expires.textContent='Xóa vĩnh viễn lúc '+date.toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'});
        card.insertBefore(expires,row);
        button(row,'Khôi phục',()=>{
          const restored=editor.restoreDeleted(n.id);
          refresh();message(restored?'Đã khôi phục ghi chú.':'Ghi chú đã hết hạn.');
        });
        button(row,'Xóa vĩnh viễn',async()=>{
          if(!confirm('Xóa vĩnh viễn “'+n.title+'”? Không thể hoàn tác.')) return;
          const ok=await editor.deletePermanently(n.id);
          message(ok?'Đã xóa vĩnh viễn ghi chú.':'Không thể xóa. Hãy kiểm tra trạng thái lưu.');
        },'st-danger');
        continue;
      }
      const enter=()=>{editor.openNote(n.id); if(hit!=null) go(hit); close();};
      button(card.querySelector('h3'),n.title||'Chưa đặt tên',enter,'st-note-title');
      card.classList.add('st-clickable');
      if(hit!=null) card.querySelector('p').textContent+=' · Tìm thấy trên trang '+hit.number;
      card.onclick=e=>{if(!e.target.closest('button, form, .st-menu')) enter();};
      const star=button(row,n.favorite?'★':'☆',()=>{editor.classify(n.id,{favorite:!n.favorite});refresh();});
      star.setAttribute('aria-label',n.favorite?'Bỏ yêu thích':'Thêm yêu thích');
      star.setAttribute('aria-pressed',!!n.favorite);
      actions(card,n);

      if (editId === n.id) {
        const form = document.createElement('form');
        for (const [key, label] of Object.entries({subject:'Môn học',chapter:'Chương',tags:'Thẻ, cách nhau bằng dấu phẩy'})) {
          const input = document.createElement('input');
          input.name = key; input.value = n[key] || ''; input.placeholder = label;
          input.setAttribute('aria-label', label); input.maxLength = 140;
          form.append(input);
        }
        button(form,'Lưu phân loại',null);
        form.onsubmit = e => {
          e.preventDefault();
          const data = [...new FormData(form)].map(([k,v]) => [k,v.trim()]);
          editor.classify(n.id,Object.fromEntries(data));
          editId = null; refresh();
        };
        card.append(form);
      }
      if (marked) {
        const links = document.createElement('div');
        links.className = 'st-row';
        let offset = 0;
        n.pages.forEach((p,pi) => {
          const ids = p.bg?.layers?.length ? p.bg.bookmarks || [] : p.bookmark ? [null] : [];
          for (const li of ids) button(links,'⚑ Trang ' + (offset + (li || 0) + 1),() => {
            editor.openNote(n.id); go({pi,li}); close();
          });
          offset += p.bg?.layers?.length || 1;
        });
        card.append(links);
      }
    }
    if (!results.childElementCount) results.textContent = trash && !notes.length ? 'Thùng rác trống.' :
      !notes.length ? 'Sổ này còn trống. Chọn “+ Ghi chú mới” để bắt đầu.' : 'Không có ghi chú phù hợp.';
  }
  search.oninput = refresh;
  subject.onchange = () => { chapter.value = ''; refresh(); };
  chapter.onchange = refresh;
  refresh();
  return () => {
    dialog.removeEventListener('pointerdown',outside);
    dialog.removeEventListener('cancel',cancel);
    window.removeEventListener('ink-trash-changed',updateTrash);
  };
}

export function setupStudy(editor, ui) {
  const dialog = document.createElement('dialog');
  dialog.id = 'study';
  dialog.setAttribute('aria-label','Góc học tập');
  dialog.innerHTML = `<header>
    <div class="st-brand"><img src="./icons/app-icon.png" alt="" width="31" height="31">Ink Study</div>
    <button data-view="library">Thư viện</button><button data-view="math">Toán học</button>
    <button id="st-close" aria-label="Đóng">×</button>
    </header><div id="st-body"></div><div id="st-message" role="status" hidden></div>`;
  document.body.append(dialog);
  const root = dialog.querySelector('#st-body'), msg = dialog.querySelector('#st-message');
  let cleanup, timer;
  const close = () => dialog.close();
  function message(value) {
    clearTimeout(timer);
    msg.textContent = value;
    msg.hidden = !value;
    timer = setTimeout(() => msg.hidden = true, 4500);
  }
  function go({pi,li}) {
    if (li == null) editor.goToPage(pi);
    else editor.goToPdfLayer(li,pi);
  }
  async function insert(canvas) {
    const blob = await new Promise(resolve => canvas.toBlob(resolve,'image/png'));
    if (!blob) throw Error('Không tạo được ảnh.');
    await editor.insertImageFile(new File([blob],'hoc-tap.png',{type:'image/png'}));
    ui.activate('select');
    close();
    ui.showToast('Đã chèn ảnh. Kéo để di chuyển hoặc đổi kích thước.');
  }
  const panels = { library:libraryPanel, math:mathPanel };
  function open(view, home=false) {
    dialog.classList.toggle('st-home',home);
    dialog.dataset.page=view;
    cleanup?.();
    ui.dismissMenus();
    if (!dialog.open) dialog.showModal();
    message('');
    root.replaceChildren();
    root.scrollTop = 0;
    for (const b of dialog.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed',b.dataset.view === view);
    cleanup = panels[view]({ ...ui, dialog, root, editor, close, message, insert, go, fold });
  }
  for (const b of document.querySelectorAll('[data-study]')) b.onclick = () => open(b.dataset.study);
  for (const b of dialog.querySelectorAll('[data-view]')) b.onclick = () => open(b.dataset.view);
  dialog.querySelector('#st-close').onclick = close;
  dialog.onclose = () => {
    if(dialog.open) return;
    cleanup?.(); cleanup = null; root.replaceChildren();
    dialog.classList.remove('st-home');
  };
  return { home:()=>open('library',true), close };
}
