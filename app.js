"use strict";
const $=id=>document.getElementById(id);
const S=PlannerStore;
const num=n=>n.toLocaleString('ar-SA-u-nu-arab');
const label=(d,opt)=>new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-arab',opt).format(d);
const keyDate=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const asDate=s=>new Date(s+'T12:00:00');
const addDays=(d,n)=>{const out=new Date(d);out.setDate(out.getDate()+n);return out;};
const weekOf=d=>addDays(d,-((d.getDay()+1)%7));
const advice=['ابدئي بأصغر خطوة تقدرين تسوينها اليوم.','أيّ مهمة لو خلصتِها اليوم، بتخلّي بكرة أسهل؟','إذا ثقلت عليكِ مهمة، اكتبي أول خطوة فيها بكلمتين.','اتركي في جدولك مساحة لشيء تحبّينه.','خذي لحظة تلاحظين فيها وش صار أسهل عليكِ مع التكرار.','اختاري وقت نشاطك للمهمة اللي تحتاج تركيزك.','إذا تغيّرت ظروفك، عادي تتغيّر خطّتك معها.','قبل ما تضيفين هدفًا جديدًا، احتفلي بشيء أتممتِه.'];
let view='day',selected=asDate(keyDate(new Date())),editing=null,undo=null,timer;
const dateText=d=>label(d,{day:'numeric',month:'long'});
const periodKey=()=>view==='month'?keyDate(selected).slice(0,7):keyDate(view==='week'?weekOf(selected):selected);
function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
function action(text,fn,cls,desc){const b=el('button',text,cls);b.type='button';b.onclick=fn;if(desc)b.setAttribute('aria-label',desc);return b;}
function meter(value){const bar=el('div',undefined,'meter');const fill=el('i');fill.style.width=Math.min(100,value)+'%';bar.append(fill);return bar;}
function notify(text,revert){clearTimeout(timer);const n=$('notice');n.hidden=false;n.querySelector('span').textContent=text;undo=revert;n.querySelector('button').hidden=!revert;timer=setTimeout(()=>{n.hidden=true;undo=null;},5500);}
$('notice').querySelector('button').onclick=()=>{if(undo)undo();$('notice').hidden=true;undo=null;};
function removeItem(item){S.set({...item,deleted:true});notify('حُذف العنصر',()=>S.set({...item,deleted:false}));}
const root = document.documentElement;
function showTheme() {
 const day = root.dataset.theme === 'day';
 $('theme').textContent = day ? '☾' : '☀';
 $('theme').setAttribute('aria-label', day ? 'تفعيل الوضع الليلي' : 'تفعيل الوضع النهاري');
 document.querySelector('meta[name="theme-color"]').content = day ? '#fbf3e7' : '#221527';
}
showTheme();
$('theme').onclick = () => {
 root.dataset.theme = root.dataset.theme === 'day' ? 'night' : 'day';
 try { localStorage.setItem('tssks.theme', root.dataset.theme); } catch {}
 showTheme();
};
function taskCard(item){
 const card=el('article',undefined,'task'+(item.done?' done':''));
 const check=action(item.done?'✓':'',()=>{
  if (!S.set({...item,done:!item.done}) || item.done) return;
  const flower = Array.from(document.querySelectorAll('.task')).find(row=>row.dataset.id===item.id)?.querySelector('.flower');
  if (flower && !matchMedia('(prefers-reduced-motion: reduce)').matches)
   flower.animate([{transform:'scale(.25) rotate(-28deg)',opacity:0},{transform:'scale(1.15) rotate(4deg)',opacity:1},{transform:'scale(1) rotate(0)'}],{duration:620,easing:'ease-out'});
 },'check',item.done?'إعادة فتح المهمة':'إنجاز المهمة');
 check.setAttribute('aria-pressed',String(item.done));
 const info=el('div',undefined,'info');
 info.append(el('h3',item.title,'title'),el('div',[item.start,item.end].filter(Boolean).join(' – ')+(item.start||item.end?' · ':'')+[item.category,item.priority].filter(Boolean).join(' · '),'hint'));
 card.dataset.id=item.id;
 const flower=el('img',undefined,'flower'); flower.alt=''; flower.src='lavender.svg';
 card.append(check,info);
 if(item.done) card.append(flower);
 card.append(action('تعديل',()=>openEditor(item),'minor'));return card;
}
function goalCard(item){
 const card=el('article',undefined,'goal'),top=el('div',undefined,'goal-top');
 top.append(el('h3',item.title),action('تعديل',()=>openEditor(item),'minor'));
 const ctr=el('div',undefined,'goal-controls'),count=item.count||0;
 const change=delta=>S.set({...item,count:Math.min(item.target,Math.max(0,count+delta))});
 const plus=action('+',()=>change(1),'','زيادة التقدم'),minus=action('−',()=>change(-1),'','إنقاص التقدم');
 plus.disabled=count>=item.target;minus.disabled=count<=0;
 ctr.append(plus,el('small',num(count)+' من '+num(item.target)+' '+(item.unit||'')+(count===item.target?' ✓':'')),minus,meter(count/item.target*100));
 card.append(top,ctr);return card;
}
function reviewMonth(all){
 const container=$('review'),month=keyDate(selected).slice(0,7),today=new Date();
 const last=new Date(selected.getFullYear(),selected.getMonth()+1,0,0,0,0);
 container.replaceChildren();container.hidden=view!=='month';if(container.hidden)return;
 container.append(el('h2','مراجعة الشهر'));
 const tasks=all.filter(r=>r.type==='day'&&r.period.startsWith(month)),done=tasks.filter(t=>t.done).length;
 const pct=tasks.length?Math.round(done*100/tasks.length):null;
 const row=el('div',undefined,'reviewbody'),ring=el('div',undefined,'ring');
 ring.style.setProperty('--n',(pct||0)+'%');ring.append(el('b',pct===null?'—':num(pct)+'٪'));
 row.append(ring,el('p',tasks.length?'أنجزتِ '+num(done)+' من '+num(tasks.length)+' مهمة يومية':'ما أضفتِ مهام لهذا الشهر.'));container.append(row);
 if(today<last){container.append(el('small','يتاح تقييمك الذاتي في '+dateText(last)+'.'));return;}
 const id='review-'+month;
 const saved=all.find(r=>r.id===id)||{type:'review',id,period:month};
 container.append(el('h3','كيف كان شهرك؟'));const choices=el('div',undefined,'choices');
 for(const value of ['خفيف','متوازن','مزدحم']){const b=action(value,()=>S.set({...saved,rating:value}));b.setAttribute('aria-pressed',String(saved.rating===value));choices.append(b);}
 const prompt=el('label','وش ساعدني أنجز، ووش أبغى أغيّر الشهر الجاي؟'),note=el('textarea');note.value=saved.note||'';note.maxLength=850;note.rows=2;
 note.onchange=()=>S.set({...S.list().find(r=>r.id===id)||saved,note:note.value.trim()});prompt.append(note);container.append(choices,prompt);
}
function render(){
 const all=S.list(),d=selected,w=weekOf(d),p=periodKey(),day=view==='day';
 document.querySelectorAll('[data-view]').forEach(b=>{if(b.dataset.view===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
 $('heading').textContent=day?(p===keyDate(new Date())?'مهام اليوم':'مهام '+label(d,{weekday:'long'})):view==='week'?'أهداف الأسبوع':'أهداف الشهر';
 $('dateline').textContent=day?label(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'}):view==='week'?dateText(w)+' – '+dateText(addDays(w,6)):label(d,{month:'long',year:'numeric'});
 $('add').textContent=day?'＋ إضافة مهمة':'＋ إضافة هدف';$('tip').hidden=!day;
 $('saying').textContent=advice[Math.floor(Date.UTC(w.getFullYear(),w.getMonth(),w.getDate())/604800000)%advice.length];
 $('period-name').textContent=day?dateText(d):$('dateline').textContent;$('date').value=keyDate(d);
 $('strip').hidden=!day;$('strip').replaceChildren();
 if(day)for(let i=0;i<7;i++){const dt=addDays(w,i),k=keyDate(dt);const b=action('',()=>{selected=dt;render();},k===p?'active':'');b.append(el('span',label(dt,{weekday:'long'})),el('b',num(dt.getDate())),el('i',undefined,all.some(t=>t.type==='day'&&t.period===k)?'':'blank'));$('strip').append(b);}
 const items=all.filter(t=>t.type===view&&t.period===p);
 const completed=items.filter(t=>day?t.done:t.count>=t.target).length;
 $('summary').hidden=view!=='month';$('summary').textContent='اكتمل '+num(completed)+' من '+num(items.length)+' أهداف';
 $('filter').hidden=!day;$('list-title').textContent=day?'قائمة المهام':'قائمة الأهداف';
 const shown=items.filter(t=>!day||!$('filter').value||t.category===$('filter').value);
 shown.sort((a,b)=>Number(!!a.done)-Number(!!b.done)||(a.start||'99').localeCompare(b.start||'99')||a.id.localeCompare(b.id));
 $('items').replaceChildren(...shown.map(day?taskCard:goalCard));
 if(!shown.length)$('items').append(el('p',items.length?'ما فيه مهام بهذا التصنيف.':day?'أضيفي أول مهمة.':'اختاري هدفًا صغيرًا وابدئي بخطوة.','empty'));
 $('daily-progress').hidden=!day;$('daily-progress').replaceChildren();
 if(day&&items.length)$('daily-progress').append(el('small','أنجزتِ '+num(completed)+' من '+num(items.length)+' مهام'),meter(100*completed/items.length));
 reviewMonth(all);
}
const form=$('item-form'),field=name=>form.elements.namedItem(name);
const deleteBtn=action('حذف',()=>{const item=editing;$('editor').close();removeItem(item);},'minor danger');
const tomorrowBtn=action('نقل إلى الغد',()=>{S.set({...editing,period:keyDate(addDays(asDate(editing.period),1))});$('editor').close();notify('نُقلت المهمة إلى اليوم التالي');},'minor');
form.append(tomorrowBtn,deleteBtn);
function openEditor(item=null){
 editing=item;form.reset();const day=view==='day';
 $('form-title').textContent=(item?'تعديل ':'إضافة ')+(day?'مهمة':'هدف');
 $('task-fields').hidden=!day;$('goal-fields').hidden=day;field('day').required=day;field('target').required=!day;
 field('title').value=item?.title||'';field('day').value=day?(item?.period||periodKey()):'';
 for(const key of ['start','end','unit'])field(key).value=item?.[key]||'';
 field('end').setCustomValidity('');field('target').value=item?.target||1;
 field('priority').value=item?.priority||'عادي';field('category').value=item?.category||'شخصي';
 deleteBtn.hidden=!item;tomorrowBtn.hidden=!item||!day;$('editor').showModal();field('title').focus();
}
for(const b of document.querySelectorAll('.close'))b.onclick=()=>b.closest('dialog').close();
$('add').onclick=()=>openEditor();field('end').oninput=field('start').oninput=()=>field('end').setCustomValidity('');
form.onsubmit=e=>{
 e.preventDefault();const title=field('title').value.trim();if(!title)return field('title').focus();
 const record={...editing,id:editing?.id||crypto.randomUUID(),type:view,title,period:periodKey()};
 if(view==='day'){
  const start=field('start').value,end=field('end').value;
  if(start&&end&&end<=start){field('end').setCustomValidity('وقت النهاية بعد البداية');field('end').reportValidity();return;}
  Object.assign(record,{start,end,period:field('day').value,category:field('category').value,priority:field('priority').value,done:editing?.done||false});
  selected=asDate(record.period);
 }else{record.target=Number(field('target').value);record.count=Math.min(editing?.count||0,record.target);record.unit=field('unit').value.trim();}
 if (S.set(record)) { $('editor').close(); notify('تم الحفظ'); }
};
$('today').onclick=()=>{selected=asDate(keyDate(new Date()));render();};
$('date').onchange=e=>{if(e.target.value){selected=asDate(e.target.value);render();}};$('filter').onchange=render;
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view;render();$('items').animate?.([{opacity:.5},{opacity:1}],{duration:matchMedia('(prefers-reduced-motion:reduce)').matches?0:180});});
window.addEventListener('plannerchange',()=>{if(!document.activeElement?.matches('#review textarea'))render();});
window.addEventListener('plannersaveerror', () => notify('تعذّر حفظ التغييرات. تحقّقي من مساحة التخزين وإعدادات المتصفح.'));
render();
