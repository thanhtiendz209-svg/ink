// Custom shortcuts are local UI preferences, independent of notebook data.
export function setupToolbar({ $, icon, defaults, defaultPenCount, getPalette, getPenCount, applyPalette, closeMenus, openPanel, showToast }) {
  const key = 'ink-study-toolbar-v1';
  const bar = $('toolbar'), ribbon = bar.closest('.ribbon'), dialog = $('toolbar-settings');
  const tools = [
    ['select','Chọn vùng','select','more-select'],
    ['gap-pin','Chèn dòng','gap','gap-tool'],
    ['shape-options','Hình học','shapes'],
    ['text-tool','Hộp văn bản','text','more-text'],
    ['paper-options','Kiểu giấy','paper'],
    ['math-tool','Toán học','shapes','more-math'],
    ['redo','Làm lại','redo','more-redo'],
    ['pin-laser','Bút laser','laser','laser'],
    ['pin-pan','Di chuyển giấy','hand','pan'],
    ['pin-image','Chèn ảnh','image','more-image'],
    ['pin-pdf','Chèn PDF','pdf','more-pdf'],
  ];
  // The eraser stays on the bar, and Redo belongs to the history group.
  const standard = ['select','gap-pin','shape-options','text-tool','paper-options','redo'];
  let pinned = [...standard];
  try {
    const prefs = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(prefs?.pinned)) {
      const ids = [...new Set(prefs.pinned.filter(id=>tools.some(t=>t[0]===id)))];
      // Replace the old factory layout, but keep pins deliberately chosen by the user.
      const oldLayout = ['shape-options','select','text-tool','math-tool','redo','paper-options'];
      const oldDefault = ids.join()===oldLayout.join() && prefs.pinned.includes('toc-toggle');
      const previousDefault = prefs.layoutVersion == null && prefs.pinned.join()==='shape-options,select,redo';
      if (!oldDefault && !previousDefault) pinned=ids;
    }
  } catch { /* Storage unavailable or invalid. */ }

  const slots = defaults.map((color,i)=>{
    const slot = document.createElement('label');
    slot.innerHTML = '<input type="color"><span>'+('Bút '+(i+1))+'</span>';
    const input = slot.querySelector('input');
    input.setAttribute('aria-label','Đổi màu nhanh '+(i+1));
    $('quick-pickers').append(slot);
    return input;
  });
  let draft, draftCount;
  const minus = $('pen-count-minus'), plus = $('pen-count-plus');
  function setDraftCount(count) {
    draftCount = Math.max(1, Math.min(slots.length, count));
    $('pen-count').value = draftCount + ' bút';
    minus.disabled = draftCount === 1;
    plus.disabled = draftCount === slots.length;
    slots.forEach((input,i)=>input.parentElement.hidden = i >= draftCount);
  }
  minus.onclick = () => setDraftCount(draftCount-1);
  plus.onclick = () => setDraftCount(draftCount+1);
  const options = tools.map(([id,label,glyph,other])=>{
    const extra = id.startsWith('pin-');
    let button = $(id);
    if (extra) {
      button=document.createElement('button');
      button.type='button';
      button.id=id;
      button.title=label;
      button.setAttribute('aria-label',label);
      button.className='tool icon-only';
      button.innerHTML=icon(glyph);
      button.onclick=()=>$(other).click();
      $('more-options').before(button);
      if ($(other).dataset.mode) button.dataset.mode=$(other).dataset.mode;
    }
    let fallback=other && $(other);
    if (!fallback) {
      fallback=document.createElement('button');
      fallback.type='button';
      fallback.className='tool panel-action';
      fallback.innerHTML=icon(glyph)+'<span>'+label+'</span>';
      fallback.onclick=()=>{
        closeMenus();
        if (id==='shape-options' || id==='paper-options') openPanel('more-options',id.replace('options','panel'));
        else button.click();
      };
      fallback.id='more-'+id.replace('-options','');
      if (id==='shape-options') $('more-select').before(fallback);
      else $('toolbar-collapse').before(fallback);
    }
    fallback.style.display='flex';
    const row=document.createElement('label');
    row.innerHTML='<input type="checkbox">'+icon(glyph)+'<span>'+label+'</span>';
    const check=row.querySelector('input');
    check.value=id;
    check.onchange=()=>{
      draft=draft.filter(x=>x!==id);
      if(check.checked) draft.unshift(id);
    };
    $('pin-choices').append(row);
    return {id,button,check,fallback};
  });

  // Keep the visible pens centered. Measure the two sides independently, since
  // one long group must never cover the pens or push the other side offscreen.
  const pens = bar.querySelector('.writing');
  const phone = matchMedia('(max-width:639px)');
  const save = $('dock-save-is'), counter = $('page-label');
  function fit() {
    // Move the actual controls so the page count and save action always stay in sync.
    if (phone.matches && bar.contains(save)) {
      $('more-actions').prepend(save,counter);
    } else if (!phone.matches && !bar.contains(save)) {
      $('undo').before(save);
      $('dock-toggle').after(counter);
    }
    bar.style.setProperty('--pen-count',getPenCount());
    const focus = ribbon.classList.contains('toolbar-collapsed');
    for (const {id,button} of options) button.hidden=focus || !pinned.includes(id);
    const half = (bar.clientWidth-pens.offsetWidth)/2;
    for (let i=pinned.length-1; i>=0; --i) {
      const button=$(pinned[i]);
      if (button.hidden) continue;
      const group=button.parentElement;
      if (group.offsetWidth>half) button.hidden=true;
    }
    for (const {button,fallback} of options) fallback.hidden=!!button.offsetWidth;
    const strip = $('quick-colors');
    if (strip.scrollWidth>strip.clientWidth) {
      strip.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
    }
  }
  window.addEventListener('resize',fit);
  new MutationObserver(fit).observe(ribbon,{attributes:true,attributeFilter:['class']});
  new MutationObserver(fit).observe($('page-label'),{childList:true});
  document.fonts?.ready.then(fit);

  function fillForm(next,inks,count) {
    setDraftCount(count);
    draft=[...next];
    slots.forEach((input,i)=>input.value=inks[i]);
    for (const {check,id} of options) check.checked=draft.includes(id);
  }
  function openSettings() {
    closeMenus();
    fillForm(pinned,getPalette(),getPenCount());
    dialog.showModal();
    dialog.scrollTop=0;
  }
  for (const id of ['customize-tools','doc-customize']) $(id).onclick=openSettings;
  $('toolbar-cancel').onclick=()=>dialog.close();
  $('toolbar-default').onclick=()=>fillForm(standard,defaults,defaultPenCount);
  $('toolbar-apply').onclick=()=>{
    const palette=slots.slice(0,draftCount).map(input=>input.value);
    pinned=[...draft];
    dialog.close();
    applyPalette(palette,draftCount);
    fit();
    try {
      localStorage.setItem(key,JSON.stringify({pinned,layoutVersion:2}));
    } catch {
      showToast('Đã áp dụng tạm thời. Trình duyệt không lưu được tùy chỉnh.');
    }
  };
  fit();
}
