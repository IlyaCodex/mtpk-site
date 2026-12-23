/* Каталог сырья. Целевые пределы и составы фактических партий хранятся отдельно. */
(function(root){
'use strict';
const G=typeof module!=='undefined'&&module.exports?require('./grades.js'):root.MeltGrades;
const groups={kind:'Лом по виду',pig:'Чушковый чугун',steel:'Сортированный стальной лом',cast:'Возврат стальных отливок',
  grey:'Возврат серого чугуна',ductile:'Возврат высокопрочного чугуна',ferro:'Ферросплавы',extra:'Другие добавки'};
const catalog=new Map();
const put=(code,group,name,std,values,tip='',family='')=>catalog.set(code,{code,group,name,std,values,tip,family});
const dec=n=>String(n).replace('.',',');
const cap=n=>'≤'+dec(n), min=n=>'≥'+dec(n), span=(a,b)=>dec(a)+'–'+dec(b);
const caps=limits=>Object.fromEntries(Object.entries(limits).map(([id,n])=>[id,cap(n)]));
const steelMix='Состав смешанного лома определяют по партии. Для однородного лома выберите известную марку.';
for(const kind of ['3А','5А','12А'])put(kind,'kind','Стальной лом '+kind,'ГОСТ 2787-2019',{},steelMix,'steel');
put('17А','kind','Чугунный лом 17А','ГОСТ 2787-2019',{},steelMix,'iron');
put('3Б','kind','Легированный лом 3Б','ГОСТ 2787-2019',{},steelMix,'alloy');
for(const c of G.catalog.values()){
  if(c.extended26&&!["grey","ductile"].includes(c.group))continue;
  const variants=c.group==='ductile'?Object.keys(c.conditions):[''];
  for(const variant of variants){
    const g=G.resolve(c.grade,variant,c.group!=='cast');
    const label=c.group==='steel'?'Лом стали ':'Возврат ';
    const name=label+c.grade+(variant?' · '+c.conditions[variant].toLowerCase():'');
    const values=Object.fromEntries(g.limits.map(e=>[e.id,e.lo?e.lo+'–'+e.hi:'≤'+e.hi]));
    put('metal-'+c.grade+(variant?'-'+variant:''),c.group,name,c.standard,values,
      g.iron?'Справочный состав чугуна. Сверьте анализ возврата.':'Для однородной партии с известной маркой. Сверьте с анализом.');
  }
}
// Типовые данные поставщика относятся только к этому виду чушкового чугуна.
// Сравнение для подтверждённого однородного проката. Примеси проверяют по партии.
put('metal-65Г','steel','Лом стали 65Г · сортовой прокат','ГОСТ 14959-2016',
 {C:span(.62,.70),Si:span(.17,.37),Mn:span(.90,1.20)},
 'Только раздельно собранный прокат 65Г с подтверждённой маркой. Исключены заготовки для патентированной проволоки. Проверьте анализ, примеси и пригодность для плавки.');
put('pig-stena','pig','Чушковый чугун для ВЧ · Stena Metal','Типовые показатели поставщика',
 {C:span(3.5,4.5),Si:cap(.50),Mn:cap(.05),S:cap(.015),P:cap(.05)},
 'Для предварительного подбора. Уточните состав по сертификату поставки.');
const baseNote='Диапазоны для оценки. Сверьте исполнение и паспорт партии.';
function silicon(mark,low,high,C,P,Al,Mn,Cr){
  put(mark,'ferro',mark+' · ферросилиций','ГОСТ 1415-93',
    {Si:span(low,high),...caps({C,S:.02,P,Al,Mn,Cr})},baseNote);
}
silicon('ФС75',74,80,.10,.04,3,.4,.3);
silicon('ФС65',63,68,.10,.05,2.5,.4,.4);
silicon('ФС45',41,47,.20,.05,2,1,.5);
function manganese(mark,low,high,C,Si,pA,pB){
  for(const cl of ['А','Б'])put(mark+cl,'ferro',mark+', кл. '+cl+' · ферромарганец','ГОСТ 4755-91',
    {Mn:span(low,high),...caps({C,Si,S:.02,P:cl==='А'?pA:pB})},'Класс по фосфору. Сверьте ограничения по углероду и кремнию в заказе.');
}
manganese('ФМн78',75,82,7,6,.05,.70);
manganese('ФМн90',85,95,.5,1.8,.05,.30);
for(const cl of ['А','Б'])put('МнС17'+cl,'ferro','МнС17, кл. '+cl+' · ферросиликомарганец','ГОСТ 4756-91',
  {Mn:min(65),Si:span(15,20),...caps({C:2.5,S:.02,P:cl==='А'?.10:.60})},'Класс по фосфору. Для более точной оценки уточните марганец по паспорту.');
put('ФХ010А','ferro','ФХ010А · феррохром','ГОСТ 4757-91',{Cr:min(65),...caps({C:.10,Si:1.5,P:.03,S:.02,Al:.2})},baseNote);
put('ФХ800А','ferro','ФХ800А · феррохром','ГОСТ 4757-91',{Cr:min(65),...caps({C:8,Si:2,P:.03,S:.06})},baseNote);
for(const n of [99,95])put('Н-'+n,'extra','Н-'+n+' · науглероживатель','ГОСТ Р 70857-2023',
  {C:min(n),S:cap(.10)},'Для стали. Проверьте базу анализа, влажность, выход и усвоение углерода.');
put('Мн965','extra','Мн965 · марганец','ГОСТ 6008-90',{Mn:min(96.5),...caps({C:.10,Si:.8,P:.05,S:.05})},baseNote);
put('Мн95','extra','Мн95 · марганец','ГОСТ 6008-90',{Mn:min(95),...caps({C:.20,Si:1.8,P:.07,S:.05})},baseNote);
put('Н-0','extra','Н-0 · никель','ГОСТ 849-2018',{Ni:min(99.99),...caps({C:.005,Mn:.001,Si:.001,Co:.005,S:.001,P:.001,Fe:.002,Cu:.001})},baseNote);
put('А7','extra','А7 · алюминий','ГОСТ 11069-2019',{Al:min(99.70),...caps({Si:.15,Fe:.16,Cu:.01,Mn:.03,Mg:.02,Zn:.04,Ti:.01})},baseNote);
put('electrode','extra','Электродный порошок для чугуна','Анализ партии',{},'Проверьте долю углерода и примеси. Справочная оценка только при вводе с твёрдой завалкой.');
put('coke','extra','Графитированный коксик для чугуна','Анализ партии',{},'Укажите состав партии и проверьте базу анализа. Справочная оценка только при вводе с твёрдой завалкой.');
const origins=code=>{
  const family=catalog.get(code)?.family;
  if(!family)return [];
  return [...catalog.values()].filter(c=>family==='iron'?c.group==='grey'||c.group==='ductile':
    family==='alloy'?c.code==='metal-40Х':(c.group==='cast'&&code!=='12А')||(c.group==='steel'&&c.code!=='metal-40Х'));
};
function resolve(feed){
  if(!feed)return null;
  if(feed.code==='mine')return {name:feed.label,values:feed.values,std:feed.demo?'Учебный состав проекта':'Состав проекта',tip:'Сверьте с анализом текущей партии.'};
  const a=catalog.get(feed.code);
  if(!a)throw Error('Нет такого материала в справочнике.');
  if(!feed.from)return a;
  const base=origins(feed.code).find(c=>c.code===feed.from);
  if(!base)throw Error('Марка не соответствует выбранному виду лома.');
  return {...base,name:feed.code+' · '+base.name,std:base.std};
}
const blank=()=>({value:'',recovery:''});
function replace(d,i,feed){
  const r=d.rows[i],a=resolve(feed);
  const name=a.group==='ferro'?a.name.split(' · ')[0]:a.name;
  let end=1,unique=name;
  while(d.rows.some((o,k)=>k!==i&&o.name.trim().toLowerCase()===unique.toLowerCase())){
    const suffix=' № '+(++end);unique=name.slice(0,70-suffix.length)+suffix;
  }
  delete r.role;r.name=unique;r.feed=feed;r.yield='';r.burn='';r.alt=null;
  r.chem=d.els.map(e=>({value:a.values[e.id]??'',recovery:''}));
  for(const [id,s] of Object.entries(d.inactive))s.chem[i]={value:a.values[id]??'',recovery:''};
}
// Указанные вручную значения, в том числе очищенные ячейки, имеют приоритет при смене цели.
function complete(d){
  const all=d.rows.map(r=>resolve(r.feed)?.values||{});
  for(const id of new Set(all.flatMap(a=>Object.keys(a)))){
    if(!d.els.some(e=>e.id===id)&&!Object.hasOwn(d.inactive,id)){
      d.inactive[id]={initial:'',chem:all.map(a=>({...blank(),value:a[id]??''}))};
    }
  }
}
function status(r,els){
  const a=resolve(r.feed);
  if(!a)return null;
  const missing=els.filter((e,j)=>!r.chem[j].value.trim()).map(e=>e.id);
  const edited=els.some((e,j)=>r.chem[j].value.trim()!==(a.values[e.id]??''));
  const origin=a.std+(edited?' · изменено вручную':'');
  return {...a,missing,edited,origin,note:a.name+' · '+origin};
}
// Максимум суммы долей с заданными весами при общем ограничении в 100 %.
function maximum(chem,weight){
  const low=chem.reduce((n,a)=>n+a.lo,0);
  let rest=Math.max(0,100-low),total=chem.reduce((n,a)=>n+a.lo*weight(a),0);
  for(const a of [...chem].sort((a,b)=>weight(b)-weight(a))){
    const extra=Math.min(rest,Math.max(0,a.hi-a.lo));
    total+=extra*weight(a);rest-=extra;
  }
  return total;
}
const api={groups,catalog,origins,resolve,replace,complete,status,maximum};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.MeltFeeds=api;
})(globalThis);

