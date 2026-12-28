'use strict';
globalThis.AtlasShare=(()=>{
 const base='https://chematlas-cn.deed.page/',en=()=>document.documentElement.lang==='en',t=(zh,eng)=>en()?eng:zh;
 const get=k=>{try{return localStorage.getItem('atlas.'+k)}catch{return null}};
 let marked=get('credit')!=='no';
 const water=()=>`<label class="credit"><input data-credit type="checkbox" ${marked?'checked':''}> <span>附带 ChemAtlas 来源水印</span></label>`;
 document.addEventListener('change',e=>{
  if(!e.target.matches('[data-credit]'))return;
  marked=e.target.checked;
  for(const box of document.querySelectorAll('[data-credit]'))box.checked=marked;
  try{localStorage.setItem('atlas.credit',marked?'yes':'no')}catch{}
 });
 function stamp(svg){
  if(!marked)return svg;
  const tag=new DOMParser().parseFromString(svg,'image/svg+xml').documentElement;
  const [x,y,w,h]=tag.getAttribute('viewBox').split(' ').map(Number);
  const size=Math.max(w,h)*.032,scale=1200/Math.max(w,h+size*2);
  tag.setAttribute('viewBox',[x,y,w,h+size*2].join(' '));
  tag.setAttribute('width',Math.round(w*scale));tag.setAttribute('height',Math.round((h+size*2)*scale));
  const label=tag.ownerDocument.createElementNS('http://www.w3.org/2000/svg','text');
  for(const [k,v]of Object.entries({x:x+w/2,y:y+h+size*1.4,'text-anchor':'middle','font-size':Math.min(size,w/6),'font-family':'Arial,sans-serif',fill:'#526784'}))label.setAttribute(k,v);
  label.textContent='ChemAtlas';tag.append(label);return new XMLSerializer().serializeToString(tag);
 }
 function qr(url){
  const q=qrcode(0,'M');q.addData(encodeURI(url));q.make();return q;
 }
 async function copy(text){
  try{await navigator.clipboard.writeText(text);notify(t('已复制','Copied'))}
  catch{modal(t('复制内容','Copy text'),'<textarea class="v2text" readonly>'+esc(text)+'</textarea>');$('#modal textarea').select()}
 }
 const endpoint='https://chematlas-feedback.purplefalcon128.chatgpt.site/feedback';
 const reports=new Map();
 function feedback(){
  const [route,sub]=location.hash.slice(1).split('/');
  const path=/^(?:home|find|m|spectra|teaching|library|favorites|periodic|lab|tools|prep|study|synth|compare|quiz|draw|reaction|offline|hub|paper|stereo|en)$/.test(route)?route:'home';
  const safeSub=(['m','spectra','teaching'].includes(path)&&collection.has(sub))||
   (path==='lab'&&/^(?:flowsheet|distillation|absorption|extraction|reaction|plant|reactor|heat|flash)$/.test(sub))||
   (path==='tools'&&/^(?:mass|balance|limit|dilution|yield|units|gas|ph|buffer)$/.test(sub));
  const page='#'+path+(safeSub?'/'+sub:''),online=location.origin===new URL(base).origin;
  const cats=[['bug','使用问题','Bug'],['data','数据勘误','Data issue'],['idea','功能建议','Idea'],['other','其他','Other']];
  if(!reports.has(page))reports.set(page,{category:'bug',details:'',steps:'',expected:'',source:'',state:'edit'});
  const report=reports.get(page);
  const label=()=>cats.find(x=>x[0]===report.category)[en()?2:1];
  const fields=[['details','问题或建议','Issue or suggestion',1500],['steps','复现步骤','Steps to reproduce',900],['expected','预期结果','Expected result',600],['source','资料来源或链接','Source or link',500]];
  function render(){
   if(report.state==='saved'){
    modal(t('提交成功','Feedback received'),`<section id="feedbackDone"><span aria-hidden="true">✓</span>
     <h3>${t('感谢你帮助改进分子图鉴','Thanks for improving ChemAtlas')}</h3>
     <p>${t('反馈已保存。保留编号，方便后续补充。','Your report was saved. Keep this reference for follow-up.')}</p>
     <code>${esc(report.ticket)}</code><div class="act"><button class="soft" id="copyTicket">${t('复制编号','Copy reference')}</button><button class="primary" id="finishFeedback">${t('完成','Done')}</button></div></section>`);
    $('#copyTicket').onclick=()=>copy(report.ticket);
    $('#finishFeedback').onclick=()=>$('#modal').close();
    reports.delete(page);return;
   }
   const busy=report.state==='sending';
   modal(t('反馈与勘误','Feedback'),`<form id="feedbackForm" translate="no">
    <div class="fbContext"><span>${esc(page)}</span><span>${esc(AtlasData.version)}</span><span>${t('无需登录','No login')}</span></div>
    <fieldset ${busy?'disabled':''}><legend>${t('反馈类型','Category')}</legend>
    <div class="fbCats">${cats.map(([key,z,e])=>`<label><input type="radio" name="category" value="${key}" ${report.category===key?'checked':''}><span>${en()?e:z}</span></label>`).join('')}</div>
    ${fields.map(([key,z,e,n],i)=>`${i===1?`<details ${report.steps||report.expected||report.source||report.more?'open':''}><summary>${t('补充步骤、预期或来源（选填）','Steps, expected result or source (optional)')}</summary>`:''}
     <label class="fbInput"><span>${en()?e:z} ${i===0?'<small id="fbCount"></small>':''}</span><textarea class="v2text" name="${key}" maxlength="${n}" rows="${i?2:4}" ${i?'':'required'} placeholder="${i?'':t('例如：乙醇页面的密度缺少测量温度…','Describe what happened or what would help…')}">${esc(report[key])}</textarea></label>`).join('')}</details>
    <input name="website" type="text" autocomplete="off" tabindex="-1" aria-hidden="true" hidden></fieldset>
    <p class="fbNote">${online?t('提交后，内容、上方页面标识、版本、语言和屏幕尺寸类别将发送至项目反馈库，供维护者及其 AI 助手排查。使用短期网络标记限流。请勿填写个人信息或保密实验数据。','Your message, page ID, version, language and screen size category go to the project inbox for the maintainer and their AI assistant. A temporary network marker limits spam. Omit personal or confidential data.'):t('离线包可复制反馈。打开正式网站后可匿名提交。','Copy your feedback here. Open the live site to submit anonymously.')}</p>
    <div id="fbStatus" role="status" aria-live="polite"></div>
    <div class="fbActions"><button type="button" class="link" id="copyReport">${t('复制反馈','Copy feedback')}</button>
     ${online?`<button class="primary" id="sendReport" ${busy?'disabled':''} type="submit">${busy?t('提交中…','Sending…'):t('提交反馈','Submit feedback')}</button>`:`<a href="${base}" class="primary" rel="noopener" target="_blank">${t('打开正式网站','Open live site')}</a>`}</div>
   </form>`);
   const form=$('#feedbackForm'),controls=form.elements,details=form.querySelector('details'),status=$('#fbStatus');
   form.dataset.page=page;
   const refresh=()=>{
    for(const [k]of fields)report[k]=controls.namedItem(k).value;
    report.category=controls.namedItem('category').value;
    $('#fbCount').textContent=report.details.length+' / 1500';
   };
   form.oninput=refresh;details.ontoggle=()=>report.more=details.open;refresh();
   $('#copyReport').onclick=()=>{
    refresh();
    copy(['ChemAtlas '+AtlasData.version,base+page,label(),...fields.filter(([k])=>report[k].trim()).map(([k,z,e])=>(en()?e:z)+'　'+report[k])].join('\n'));
   };
   if(report.message)status.textContent=report.message;
   form.onsubmit=async e=>{
    e.preventDefault();
    if(!online||report.state==='sending')return;
    refresh();
    if(!report.details.trim()){status.textContent=t('请描述问题或建议。','Please describe your feedback.');controls.namedItem('details').focus();return}
    if(!navigator.onLine){status.textContent=t('已离线。内容仍在本页，联网后请重试。','Offline. Your text is still here. Retry when connected.');return}
    const payload={category:report.category,page,details:report.details.trim(),steps:report.steps.trim(),expected:report.expected.trim(),source:report.source.trim(),website:controls.namedItem('website').value};
    const key=JSON.stringify(payload);
    if(report.key!==key){report.ticket=crypto.randomUUID();report.key=key}
    Object.assign(payload,{ticket:report.ticket,locale:en()?'en':'zh',layout:innerWidth<=600?'mobile':innerWidth<=1024?'tablet':'desktop',version:AtlasData.version});
    report.message='';report.state='sending';status.textContent='';
    form.querySelector('fieldset').disabled=true;
    $('#sendReport').disabled=true;$('#sendReport').textContent=t('提交中…','Sending…');
    const request=new AbortController(),timeout=setTimeout(()=>request.abort(),16000);
    try{
     const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error',signal:request.signal});
     if(response.status===429)throw Error('limit');
     const result=await response.json();
     if(!response.ok||result.code!=='saved'||result.ticket!==report.ticket)throw Error('unconfirmed');
     report.state='saved';
     for(const [k]of fields)report[k]='';
     report.key='';
    }catch(err){
     report.message=err.message==='limit'?t('提交较频繁，请稍后重试。','Too many reports. Please retry later.'):t('未能确认收件。请重试或复制反馈，重复发送同一条不会新增记录。','No receipt yet. Retry or copy your message. Retrying this report will not create a duplicate.');
     report.state='edit';
    }finally{
     clearTimeout(timeout);
     if($('#modal').open&&$('#feedbackForm')?.dataset.page===page)render();
     else notify(report.message||t('反馈已收到，重新打开反馈可查看编号。','Saved. Reopen feedback for your reference.'));
    }
   };
  }
  render();
 }

 function slots(current,open,validate){
  const key='atlas.cases.1';
  function read(){
   const a=JSON.parse(localStorage.getItem(key)||'[]');
   if(!Array.isArray(a))throw Error();
   return a;
  }
  function manage(){
   let items;try{items=read()}catch{return notify(t('无法读取存档，请先导出流程','Unable to read storage. Export your graph.'))}
   modal(t('本机方案','Local cases'),`<div id="cases"><p>${t('保存当前画布。切换前请保存改动，打开后可用撤销返回。','Save changes before opening a case. Undo returns to the previous graph.')}</p>
    <form class="caseInput"><input id="caseName" required maxlength="48" placeholder="${t('方案名称','Case name')}" class="v2text"><button class="primary">${t('另存当前','Save new')}</button></form>
    ${items.map((v,i)=>`<section data-case="${i}"><b>${esc(v.name)}</b><small>${new Date(v.at).toLocaleString()} · ${v.g.nodes.length} ${t('台设备','units')}</small>
    <div class="act">${[['load','打开','Open'],['write','更新','Replace'],['rename','改名','Rename'],['clone','复制','Duplicate'],['del','删除','Delete']].map(([k,z,e])=>`<button data-case-action="${k}" class="link">${t(z,e)}</button>`).join('')}</div></section>`).join('')}</div>`);
   const save=()=>{
    try{
     if(JSON.stringify(read())!==original){notify(t('其他标签已修改列表，请重新打开','Reopen to load changes from another tab'));return}
     localStorage.setItem(key,JSON.stringify(items));manage();
    }catch{notify(t('保存失败，请导出流程','Save failed. Export your graph.'))}
   };
   const original=JSON.stringify(items);
   const unique=n=>n&&n.trim()&&n.trim().length<=48&&!items.some(x=>x.name===n.trim());
   const bad=()=>notify(t('请输入未用过的名称（最多 48 字）','Enter a unique name up to 48 characters'));
   $('#cases form').onsubmit=e=>{
    e.preventDefault();const name=$('#caseName').value.trim();if(!unique(name))return bad();
    items.unshift({name,at:Date.now(),g:validate(structuredClone(current()))});save()
   };
   $('#cases').onclick=e=>{
    const b=e.target.closest('[data-case-action]');if(!b)return;
    const i=+b.closest('section').dataset.case,v=items[i],act=b.dataset.caseAction;
    if(act==='load'){open(structuredClone(v.g));$('#modal').close();return}
    if(act==='del'){if(!confirm(t('删除方案 ','Delete ')+v.name+'?'))return;items.splice(i,1)}
    if(act==='write'){if(!confirm(t('用当前画布覆盖 ','Replace ')+v.name+'?'))return;v.g=validate(structuredClone(current()));v.at=Date.now()}
    if(act==='clone'){let n=2;while(!unique(v.name.slice(0,36)+' ('+n+')'))n++;items.unshift({...v,name:v.name.slice(0,36)+' ('+n+')',at:Date.now()})}
    if(act==='rename'){const name=prompt(t('方案名称','Case name'),v.name);if(name===null||name===v.name)return;if(!unique(name))return bad();v.name=name.trim()}
    save();
   };
  }
  $('#fs-save').insertAdjacentHTML('beforebegin','<button id="caseList">本机方案</button>');$('#caseList').onclick=manage;
 }
 function recentLinks(){
  const names=rows(recent.slice(0,4));
  if(!names.length&&!get('flow.v1'))return;
  $('.vQuick')?.insertAdjacentHTML('afterend',`<div class="resume22"><strong>最近使用</strong>${names.map(r=>`<a href="#m/${r.id}">${esc(r.zh)}</a>`).join('')}${get('flow.v1')?'<a href="#lab/flowsheet">流程草稿 →</a>':''}</div>`);
 }
 function action(id,text){return `<button id="${id}" class="soft">${text}</button>`}
 function mount(p,id,other){
  document.body.dataset.section=p||'home';
  if($('.front'))recentLinks();
  const r=collection.get(id);
  if(location.protocol!=='file:'&&['library','compare','prep','teaching','lab','spectra'].includes(p)){
   const slot=document.querySelector('#topicShare');slot.hidden=false;
   slot.onclick=()=>copy(base+'topic/'+p+'.html');
  }else $('#topicShare').hidden=true;
  if(p==='m'&&r){
   const tools=$('#citeM').parentElement,model=$('#viewer [data-mode=space]');
   tools.insertAdjacentHTML('beforeend',action('shareHere','分享本页')+action('portrait','知识卡 3:4'));
   $('#shareHere').onclick=()=>copy(base+'m/'+id+'.html');
   $('#portrait').onclick=()=>portrait([r]);
   const direct=`<div class="entry22">${Experiments[id]?`<a class="link" href="#spectra/${id}">查看实测谱图</a>`:''}${model?'<button id="measureNow" class="link">3D 测距</button>':''}<a class="link" href="#prep/${id}">带入备料单</a></div>`;
   tools.insertAdjacentHTML('afterend',direct);
   if(model)$('#measureNow').onclick=()=>{model.click();const sel=$('#pickMode');if(sel){sel.value='2';sel.dispatchEvent(new Event('change'))}$('#viewer').scrollIntoView({block:'center'})};
   if(id==='formaldehyde')$('.description').insertAdjacentHTML('afterend','<p>福尔马林是甲醛水溶液。此页列出甲醛分子，请另查实际溶液的浓度和安全资料。</p>');
  }
  if(p==='compare'&&$('#shareQuiz')){
   $('#shareQuiz').insertAdjacentHTML('afterend',action('portrait','知识卡 3:4'));
   $('#portrait').onclick=()=>portrait(Array.from(document.querySelectorAll('.pair select'),el=>collection.get(el.value)));
  }
  if(p==='prep'&&r){
   $('#eq').value=r.formula+' + ';$('#eq').oninput();
   $('#eq').insertAdjacentHTML('beforebegin',`<span class="prepHint">${esc(r.zh)} · ${esc(r.formula)} · ${r.mass.toFixed(3)} g/mol　${t('补全反应式后再配平。','Complete the equation to balance.')}</span>`);
  }
 }
 async function portrait(list,spec){
  try{
   const r=list[0],duo=list.length===2;
   const url=spec?base+location.hash:duo?base+'#compare/'+list.map(v=>v.id).join('/'):base+'#m/'+r.id;
   const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=1600;
   const g=canvas.getContext('2d'),ink='#14294d',blue='#175cd9',sea='#00756e';
   function rect(x,y,w,h,color,r=0){g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
   function label(v,x,y,size,color=ink,max=1040){
    do{g.font='600 '+size--+'px "Microsoft YaHei",Arial,sans-serif'}while(g.measureText(v).width>max&&size>24);
    g.fillStyle=color;g.fillText(v,x,y,max)
   }
   rect(0,0,1200,1600,'#eef5ff');rect(0,0,1200,22,blue);
   label(spec?spec.type:duo?t('分子对比','COMPARISON'):t('分子速查','MOLECULE'),80,118,38,blue);
   label(list.map(c=>en()?c.en:c.zh).join('  /  '),78,244,86);
   label(list.map(c=>c.formula.replace(/\d/g,k=>'₀₁₂₃₄₅₆₇₈₉'[k])).join('    /    '),80,320,46,sea);
   rect(64,385,1072,510,'white',34);
   for(const [i,c]of list.entries()){
    const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(drawingSVG(STRUCTURES[c.id][0],c.zh,true));await img.decode();
    const w=duo?452:spec?305:920,z=Math.min(w/img.width,390/img.height);
    g.drawImage(img,(duo?340+i*518:spec?275:600)-img.width*z/2,635-img.height*z/2,img.width*z,img.height*z);
   }
   let lines;
   if(spec){
    const data=spec.rec.xy,x=data.map(v=>v[0]),y=data.map(v=>v[1]),lo=x[0],span=x.at(-1)-lo,low=Math.min(0,...y),hi=Math.max(...y);
    g.beginPath();g.strokeStyle=blue;g.lineWidth=3;
    data.forEach(([a,b],i)=>{
     const f=span?(a-lo)/span:.5,X=498+552*(spec.ms?f:1-f),Y=762-275*(b-low)/(hi-low||1);
     if(!spec.ir)g.moveTo(X,762);if(i||!spec.ir)g.lineTo(X,Y);else g.moveTo(X,Y)
    });g.stroke();label(spec.unit,505,830,28,sea);
    label(String(+(spec.ms?lo:x.at(-1)).toFixed(2)),480,795,23);label(String(+(spec.ms?x.at(-1):lo).toFixed(2)),985,795,23);
    lines=[spec.read,spec.rec.conditions||spec.rec.title||'ATR-FTIR · neat liquid',spec.rec.ref+' · '+spec.credit];
   }else{
    const c=AtlasData.cards[r.cas],field=c?.fields?.[0];
    lines=['CAS     '+list.map(x=>x.cas).join('    /    '),t('摩尔质量','Molar mass')+'     '+list.map(x=>x.mass.toFixed(3)).join('    /    ')+' g/mol',duo?list.map(x=>en()?x.en:x.category).join('    /    '):field&&!en()?field.join('   ')+' · '+c.scope:r.en+' · '+r.formula];
   }
   lines.forEach((s,i)=>{label('0'+(i+1),80,1004+112*i,32,sea);label(s,175,1004+112*i,38,ink,940)});
   rect(64,1325,1072,222,ink,28);
   label('ChemAtlas   /   '+AtlasData.version,108,1418,38,'white',750);
   label(t('扫码查看结构、数据与来源','Scan for data and sources'),108,1490,30,'#c6dbfc',700);
   const code=qr(url),count=code.getModuleCount(),step=Math.floor(194/(count+8)),shift=Math.floor(count*step/2);
   rect(912,1338,196,196,'white',8);
   for(let i=0;i<count;i++)for(let j=0;j<count;j++)if(code.isDark(i,j))rect(1010-shift+j*step,1436-shift+i*step,step,step,'#000');
   canvas.toBlob(b=>b?saveBlob(b,r.id+'-card.png'):notify('PNG 导出失败'),'image/png');
  }catch{notify(t('知识卡生成失败','Unable to create card'))}
 }
 window.addEventListener('afterprint',()=>{
  const modal=$('#modal');if(modal.dataset.autoPrint){delete modal.dataset.autoPrint;modal.close()}
 });
 document.querySelector('#feed22').onclick=feedback;
 return {water,stamp,slots,mount,portrait,feedback,get,marked:()=>marked,copy,qr};
})();
