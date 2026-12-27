'use strict';
const paths={
  camera:'<path d="M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="4"/>',
  upload:'<path d="M12 16V3M7 8l5-5 5 5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"/>',
  branch:'<path d="M12 8v4M5 16v-4h14v4"/><circle cx="12" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="19" r="3"/>',
  star:'<path d="m12 2.7 2.9 5.94 6.56.95-4.75 4.63 1.13 6.54L12 17.68l-5.84 3.08 1.13-6.54-4.75-4.63 6.56-.95Z"/>',
  moon:'<path d="M20.9 13A9 9 0 0 1 11 3.1a9 9 0 1 0 9.9 9.9Z"/>',
  sun:'<circle cx="12" cy="12" r="4.2"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42m0-14.14-1.42 1.42m-11.3 11.3-1.42 1.42"/>',
  search:'<circle cx="10.6" cy="10.6" r="7.7"/><path d="m16.5 16.5 5 5"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  hex:'<path d="M12 2 21 7v10l-9 5-9-5V7zM7 9l5-3m5 3v6m-5 3-5-3"/>',
  cube:'<path d="M12 2 21 7v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  expand:'<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>',
  contract:'<path d="M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5"/>',
  reset:'<path d="M3.3 11a8.6 8.6 0 1 1 1.6 6M3 4v7h7"/>',
  plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',
  copy:'<rect x="8" y="8" width="12.5" height="12.5" rx="2.4"/><path d="M15.7 5V4.4A1.9 1.9 0 0 0 13.8 2.5H4.4a1.9 1.9 0 0 0-1.9 1.9v9.4a1.9 1.9 0 0 0 1.9 1.9H5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6.5V12l3.5 2"/>',
  flask:'<path d="M8 3h8m-6 0v7L4 19a1.4 1.4 0 0 0 1.2 2h13.6c1 0 1.7-1 1.2-2l-6-9V3M7 15h10"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  calc:'<rect x="4" y="2" width="16" height="20" rx="3"/><path d="M8 7h8m0 5h-.1M12 12h-.1M8 12h-.1M8 17h-.1M12 17h-.1M16 17h-.1"/>',
  balance:'<path d="M12 3v18m-5 0h10M3 7l18-2M6 7l-4 9h8zm12-2-4 9h8z"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 16v-4m0-4h.01"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  link:'<path d="M13 4h7v7m-9 2 9-9M10 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/>',
  book:'<path d="M12 6c-3-3-7-3-10-2v15c3-1 7-1 10 2 3-3 7-3 10-2V4c-3-1-7-1-10 2Zm0 0v15"/>'
};
const $=(s,root=document)=>root.querySelector(s);
const $$=(s,root=document)=>Array.from(root.querySelectorAll(s));
function icon(name,size=20) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function formula(s){return esc(s).replace(/([a-zA-Z)\]])(\d+)/g,'$1<sub>$2</sub>');}
function iconButton(name,label,attr='',size=19){
  return `<button class="iconbtn" title="${esc(label)}" aria-label="${esc(label)}" ${attr}>${icon(name,size)}</button>`;
}
function copyBtn(s){return iconButton('copy','复制 '+s,`data-copy="${esc(s)}"`,16);}
function storeValue(key,val){try{localStorage.setItem('atlas.'+key,JSON.stringify(val));return true;}catch{return false;}}
function readList(key){try{const x=JSON.parse(localStorage.getItem('atlas.'+key));if(Array.isArray(x))return x;}catch{}return [];}
let messageTimer;
function notify(s){
  const el=$('#toast');
  if($('dialog[open]')) $('dialog[open]').append(el); else document.body.append(el);
  el.textContent=s; el.classList.add('visible');
  clearTimeout(messageTimer); messageTimer=setTimeout(()=>el.classList.remove('visible'),1900);
}
async function copyText(text){
  try{await navigator.clipboard.writeText(text);}
  catch{
    const ta=document.createElement('textarea');ta.value=text;
    ($('dialog[open]')||document.body).append(ta);ta.focus();ta.select();
    const ok=document.execCommand('copy');ta.remove();
    if(!ok){window.prompt('请复制以下内容',text);return;}
  }
  notify('已复制到剪贴板');
}
function modal(title,body){
  const d=$('#modal');
  d.innerHTML=`<div class="section-title"><h2 id="modalTitle">${title}</h2>${iconButton('close','关闭','data-close')}</div>${body}`;
  d.showModal();
}
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal'||e.target.closest('[data-close]'))$('#modal').close();});
$('#modal').addEventListener('close',()=>{const t=$('#toast');if(t)document.body.append(t);});
function atlasScrollTop(){
  const box=document.getElementById('atlasPage');
  (box && matchMedia('(max-width:760px)').matches ? box : window).scrollTo(0,0);
}
function themeIcon(){
  const dark=document.documentElement.dataset.theme==='dark';
  $('#theme').innerHTML=icon(dark?'sun':'moon',21);
  $('#theme').title=dark?'切换浅色模式':'切换深色模式';
  $('#theme').setAttribute('aria-label',$('#theme').title);
  $('meta[name=theme-color]').content=dark?'#121e30':'#ffffff';
}
$('#theme').onclick=()=>{
  const mode=document.documentElement.dataset.theme==='dark'?'light':'dark';
  document.documentElement.dataset.theme=mode;
  try{localStorage.setItem('atlas.theme',mode);}catch{}
  themeIcon(); window.dispatchEvent(new Event('atlas-theme'));
};
themeIcon();
$$('[data-icon]').forEach(n=>n.innerHTML=icon(n.dataset.icon));
document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-copy]');
  if(btn)copyText(btn.dataset.copy);
});
