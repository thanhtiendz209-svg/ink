// Custom shortcuts are local UI preferences, independent of notebook data.
export function setupToolbar({ $, icon, colors, addSwatches, getInk, setColor, closeMenus, openPanel, showToast }) {
  const key = 'ink-study-toolbar-v1';
  const bar = $('toolbar'), ribbon = bar.closest('.ribbon'), dialog = $('toolbar-settings');
  const defaults = colors.slice(0,4).map(([hex])=>hex);
  const tools = [
    ['shape-options','Hình học','shapes'],
    ['select','Chọn vùng','select','more-select'],
    ['text-tool','Hộp văn bản','text','more-text'],
    ['math-tool','Toán học','shapes','more-math'],
    ['redo','Làm lại','redo','more-redo'],
    ['paper-options','Kiểu giấy','paper'],
    ['toc-toggle','Mục lục','toc'],
    ['pin-laser','Bút laser','laser','laser'],
    ['pin-pan','Di chuyển giấy','hand','pan'],
    ['pin-image','Chèn ảnh','image','more-image'],
    ['pin-pdf','Chèn PDF','pdf','more-pdf'],
  ];
  const standard = tools.map(([id])=>id).filter(id=>!id.startsWith('pin-'));
  let palette = [...defaults], pinned = [...standard];
  try {
    const prefs = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(prefs?.palette) && prefs.palette.length === 4 &&
        prefs.palette.every(v=>typeof v==='string' && /^#[0-9a-f]{6}$/i.test(v))) palette = prefs.palette;
    if (Array.isArray(prefs?.pinned)) pinned = [...new Set(prefs.pinned.filter(id=>tools.some(t=>t[0]===id)))];
  } catch { /* Storage unavailable or invalid. */ }

  const slots = defaults.map((color,i)=>{
    const slot = document.createElement('label');
    slot.innerHTML = '<input type="color"><span>Màu '+(i+1)+'</span>';
    const input = slot.querySelector('input');
    input.setAttribute('aria-label','Đổi màu nhanh '+(i+1));
    $('quick-pickers').append(slot);
    return input;
  });
  function renderColors() {
    for (const host of [$('quick-colors'),$('brush-quick-colors')]) {
      host.replaceChildren();
      addSwatches(host,palette.map((hex,i)=>[hex,'Màu nhanh '+(i+1)+' · '+hex]));
      Array.from(host.children).forEach((button,i)=>{
        button.setAttribute('aria-pressed',palette[i]===getInk());
        button.title+=' · Nhấp chuột phải để đổi';
        button.oncontextmenu=e=>{e.preventDefault();openSettings(i);};
      });
    }
  }
  let draft;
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
      $('more-panel').append(fallback);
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

  // On narrow screens prefer recently pinned commands. All others stay in +.
  function fit() {
    const custom = pinned.join() !== standard.join();
    bar.classList.toggle('has-pins',custom);
    bar.classList.remove('compact-labels','compact-colors');
    for (const {id,button} of options) button.hidden=!pinned.includes(id);
    const style=getComputedStyle(ribbon);
    const available=ribbon.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
    const tooWide=()=>bar.offsetWidth>available+1 || bar.scrollWidth>bar.clientWidth+1;
    if (tooWide()) bar.classList.add('compact-labels');
    if (tooWide()) bar.classList.add('compact-colors');
    for (let i=pinned.length-1;i>=0 && tooWide();i--) {
      const tool=$(pinned[i]);
      if(tool.offsetWidth) tool.hidden=true;
    }
    for (const {button,fallback} of options) fallback.hidden=!!button.offsetWidth;
  }
  let frame;
  function scheduleFit() {
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(fit);
  }
  window.addEventListener('resize',scheduleFit);
  new MutationObserver(scheduleFit).observe($('gap-tool'),{attributes:true,attributeFilter:['hidden']});
  new MutationObserver(scheduleFit).observe(ribbon,{attributes:true,attributeFilter:['class']});
  new MutationObserver(scheduleFit).observe($('pen-label'),{childList:true});
  document.fonts?.ready.then(scheduleFit);

  function fillForm(next,inks) {
    draft=[...next];
    slots.forEach((input,i)=>input.value=inks[i]);
    for (const {check,id} of options) check.checked=draft.includes(id);
  }
  function openSettings(slot) {
    closeMenus();
    fillForm(pinned,palette);
    dialog.showModal();
    dialog.scrollTop=0;
    if (Number.isInteger(slot)) slots[slot].focus();
  }
  for (const id of ['customize-tools','customize-colors','doc-customize']) $(id).onclick=()=>openSettings();
  $('toolbar-cancel').onclick=()=>dialog.close();
  $('toolbar-default').onclick=()=>fillForm(standard,defaults);
  $('toolbar-apply').onclick=()=>{
    const selected=palette.indexOf(getInk());
    palette=slots.map(input=>input.value);
    pinned=[...draft];
    dialog.close();
    renderColors();
    if (selected>=0 && getInk()!==palette[selected]) setColor(palette[selected]);
    fit();
    try {
      localStorage.setItem(key,JSON.stringify({palette,pinned}));
    } catch {
      showToast('Đã áp dụng tạm thời. Trình duyệt không lưu được tùy chỉnh.');
    }
  };
  renderColors();
  fit();
}
