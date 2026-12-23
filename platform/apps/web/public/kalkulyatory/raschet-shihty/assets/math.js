/* Материальный баланс жидкого металла. Массы в кг, состав и ввод коэффициентов в %. */
(function(root){
'use strict';
const S=typeof module!=='undefined'&&module.exports?require('./solver.js'):root.MeltSolver;
const G=typeof module!=='undefined'&&module.exports?require('./grades.js'):root.MeltGrades;
const F=typeof module!=='undefined'&&module.exports?require('./feeds.js'):root.MeltFeeds;
const I=typeof module!=='undefined'&&module.exports?require('./induction.js'):root.Induction;
const K=typeof module!=='undefined'&&module.exports?require('./rates.js'):root.MeltRates;
const names={C:'Углерод',Si:'Кремний',Mn:'Марганец',S:'Сера',P:'Фосфор',Cr:'Хром',Ni:'Никель',Mo:'Молибден',Cu:'Медь',V:'Ванадий',Ti:'Титан',Al:'Алюминий',W:'Вольфрам',Co:'Кобальт',Sn:'Олово',B:'Бор',Mg:'Магний',N:'Азот',Nb:'Ниобий',As:'Мышьяк',Zn:'Цинк',Fe:'Железо',Pb:'Свинец',Zr:'Цирконий',Sb:'Сурьма'};
const processes={clean:'Плавка без остатка',heel:'Плавка с жидким остатком',furnace:'Доводка в печи',ladle:'Доводка в ковше'};
const targets={cost:'Минимум затрат',mass:'Минимум массы',few:'Минимум добавок',own:'Максимум имеющегося сырья',margin:'Запас по составу',recycle:'Максимум возврата'};
const sum=a=>a.reduce((s,v)=>s+v,0);
const fmts={};
function fmt(v,n=5){
  const fmt=fmts[n]||=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:n});
  return fmt.format(Math.abs(v)<1e-12?0:v);
}
function range(a,b,d=5){return Math.abs(a-b)<1e-10?fmt(a,d):fmt(a,d)+'–'+fmt(b,d);}
function check(v,msg,id=''){if(!v)throw Object.assign(new Error(msg),{field:id});}
const field=(v,k,n=25)=>check(typeof v==='string'&&v.length<=n&&!/[\u0000-\u001f\u007f-\u009f\uFFFE\uFFFF\uD800-\uDFFF]/u.test(v),'Проверьте длину и формат поля.',k);
const keys=(o,k)=>check(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(j=>Object.hasOwn(o,j)),'Неверный набор полей проекта.');
const limEls=14,limRows=12,limit=1000000;
function element(id,lo='',hi='',initial=''){return {id,lo,hi,initial};}
function row(n,name='',stock='',price='',v=[]){
  return {feed:null,burn:'',alt:null,name,stock,min:'',price,yield:'',chem:Array.from({length:n},(_,j)=>({value:v[j]??'',recovery:''}))};
}
function init(mode,demo){
  const plan=mode==='plan';
  const d={...G.blank(),guide:I.blank(),mode,demo,policy:demo?'sample':'strict',grade:'',ref:'',process:plan?'clean':'furnace',target:'',base:'',cap:'',goal:plan?'cost':'mass',tol:'',step:'',
    els:['C','Mn','Si'].map(id=>element(id)),rows:[row(3),row(3)]};
  if(!demo){d.goal='mass';return d;}
  Object.assign(d,{grade:'Учебная сталь',target:plan?'1000':'',base:plan?'':'1000',cap:plan?'1100':'1020',step:'1'});
  d.els=[element('C','0,38','0,44',plan?'':'0,41'),element('Mn','0,62','0,75',plan?'':'0,45'),element('Si','0,35','0,45',plan?'':'0,28')];
  d.rows=[row(3,'Сплав с марганцем','20','100',['0','60','0']),row(3,'Сплав с кремнием','20','90',['0','0','50'])];
  if(plan)d.rows.unshift(row(3,'Лом А','600','26',['0,15','0,25','0,10']),row(3,'Возврат Б','500','29',['0,80','0,50','0,20']));
  return d;
}
function shape(d,mode){
  const selected=mode==='plan'&&Object.hasOwn(d,'pick');
  keys(d,'mode demo grade ref process target base cap goal tol step els rows profile variant more manual inactive policy guide'.split(' ').concat(selected?['pick']:[],['wallMm','treat','finish','heatLink','weighed','furnace','method','basis','estimate'].filter(k=>Object.hasOwn(d,k))));
  if(Object.hasOwn(d,'furnace'))field(d.furnace,'',36);
  if(Object.hasOwn(d,'basis'))check(['before','after'].includes(d.basis),'Уточните этап задания массы.');
  if(Object.hasOwn(d,'method'))check(['ladle','stream','custom'].includes(d.method),'Уточните способ обработки.');
  if(Object.hasOwn(d,'estimate')){
    checkForm(d.estimate);check(d.estimate.kind==='estimate'&&['ladle','stream','custom'].includes(d.estimate.method),'Проверьте черновик обработки.');
  }
  if(Object.hasOwn(d,'heatLink'))field(d.heatLink,'',48);
  if(Object.hasOwn(d,'weighed')){
    check(mode==='trim'&&Array.isArray(d.weighed)&&d.weighed.length<=12,'Проверьте фактический расход.');
    for(const item of d.weighed){keys(item,['name','kg']);field(item.name,'',70);field(item.kg,'');num(item.kg,'','Расход',0,limit);}
  }
  if(Object.hasOwn(d,'finish')){
    check(mode==='plan'&&d.finish&&typeof d.finish==='object','Проверьте заказ чугуна.');
    keys(d.finish,['goal','grade','variant','process','recipe']);
    for(const k of ['goal','grade','variant','process'])field(d.finish[k],'',32);
    checkForm(d.finish.recipe);
    if(d.finish.recipe.kind)check(d.finish.recipe.kind==='estimate','Неизвестный вид баланса.');
    if(d.finish.recipe.method)check(d.finish.recipe.method===(d.method||'ladle')&&(d.finish.recipe.furnace||'')===(d.furnace||''),'Сверьте печь и способ обработки с заказом.');
    check((d.basis||'after')===(d.finish.recipe.side||'after'),'Проверьте этап задания массы.');
  }
  if(Object.hasOwn(d,'wallMm'))field(d.wallMm,'wallMm',16);
  if(Object.hasOwn(d,'treat')){
    check(d.treat&&typeof d.treat==='object'&&!Array.isArray(d.treat)&&Object.keys(d.treat).length<=48,'Повреждены данные модифицирования.');
    for(const [k,v] of Object.entries(d.treat)){
      check(/^[a-z][a-zA-Z0-9]{0,21}$/.test(k),'Проверьте поля модифицирования.');
      field(v,'treat',80);
    }
  }
  if(selected)check(typeof d.pick==='string'&&/^\d{1,7}(?:\.\d{1,14})?$/.test(d.pick)&&Number(d.pick)>=.001&&Number(d.pick)<=limit,'Проверьте выбранную массу расплава.');
  check(I.valid(d.guide),'Повреждены настройки справочной оценки.');
  check(['strict','open','guide'].includes(d.policy)||(d.policy==='sample'&&d.demo===true),'Неизвестный режим коэффициентов.');
  check(G.valid(d)&&(!d.profile||d.manual!==null),'Проверьте марку, толщину стенки и дополнительные ограничения.');
  check(d.mode===mode&&['plan','trim'].includes(mode)&&typeof d.demo==='boolean','Неверный режим проекта.');
  check((mode==='plan'?['clean','heel']:['furnace','ladle']).includes(d.process)&&(mode==='plan'?Object.hasOwn(targets,d.goal):['mass','cost'].includes(d.goal)),'Проверьте процесс и критерий.');
  field(d.grade,'grade',80);field(d.ref,'ref',100);
  ['target','base','cap','tol','step'].forEach(k=>field(d[k],k));
  check(Array.isArray(d.els)&&d.els.length>0&&d.els.length<=limEls&&new Set(d.els.map(e=>e?.id)).size===d.els.length,'Проверьте список элементов.');
  check(Array.isArray(d.rows)&&d.rows.length>=1&&d.rows.length<=limRows,'Проверьте число материалов.');
  d.els.forEach((e,j)=>{
    keys(e,['id','lo','hi','initial']);
    check(typeof e.id==='string'&&Object.hasOwn(names,e.id),'Неизвестный элемент.');
    for(const k of ['lo','hi','initial'])field(e[k],'e-'+j+'-'+k);
  });
  d.rows.forEach((r,i)=>{
    keys(r,['name','stock','min','price','yield','chem','feed','burn','alt',...(Object.hasOwn(r,'role')?['role']:[]),...(Object.hasOwn(r,'outside')?['outside']:[])]);
    check(!Object.hasOwn(r,'outside')||r.outside===true,'Неизвестное происхождение запаса.');
    check(!Object.hasOwn(r,'role')||['base','ferro','add','return'].includes(r.role),'Проверьте назначение партии.');
    field(r.burn,'burn-'+i);
    check(!(r.burn&&r.yield),'Нельзя одновременно вводить угар и выход.');
    if(r.alt!==null){
      keys(r.alt,['burn','yield','rec']);field(r.alt.burn,'');field(r.alt.yield,'');
      check(!(r.alt.burn&&r.alt.yield),'Некорректный черновик угара.');
      checkRec(r.alt.rec,false);
    }
    if(r.feed!==null)checkFeed(r.feed);
    field(r.name,'r-'+i+'-name',70);
    ['stock','min','price','yield'].forEach(k=>field(r[k],'r-'+i+'-'+k));
    check(Array.isArray(r.chem)&&r.chem.length===d.els.length,'Проверьте число значений состава.');
    r.chem.forEach((a,j)=>{keys(a,['value','recovery']);field(a.value,'v-'+i+'-'+j,40);field(a.recovery,'k-'+i+'-'+j);});
  });
  if(d.manual!==null){
    const m=d.manual;
    keys(m,['grade','limits']);field(m.grade,'grade',80);
    check(Array.isArray(m.limits)&&m.limits.length>0&&m.limits.length<=limEls&&new Set(m.limits.map(e=>e?.id)).size===m.limits.length,'Проверьте ручные требования.');
    for(const e of m.limits){
      keys(e,['id','lo','hi']);check(typeof e.id==='string'&&Object.hasOwn(names,e.id),'Неизвестный элемент задания.');
      field(e.lo,'');field(e.hi,'');
    }
  }
  check(d.inactive&&typeof d.inactive==='object'&&!Array.isArray(d.inactive),'Неверный формат сохранённых анализов.');
  for(const [id,p] of Object.entries(d.inactive)){
    keys(p,['initial','chem']);
    check(Object.hasOwn(names,id)&&!d.els.some(e=>e.id===id)&&Array.isArray(p.chem)&&p.chem.length===d.rows.length,'Проверьте сохранённые анализы.');
    field(p.initial,'');for(const a of p.chem){keys(a,['value','recovery']);field(a.value,'',40);field(a.recovery,'');}
  }
  return d;
}
function checkFeed(entry,own=false){
  if(entry?.code==='mine'){
    keys(entry,['code','label','values','demo']);field(entry.label,'',64);
    check(entry.label.trim()===entry.label&&entry.label&&typeof entry.demo==='boolean','Проверьте название сохранённого материала.');
    const obj=entry.values;
    check(obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length>0,'Нужен состав материала.');
    const data=Object.entries(obj).map(([id,val])=>{
      check(Object.hasOwn(names,id),'Неизвестный элемент сырья.');field(val,'',40);return chemistry(val,'',id);
    });
    check(sum(data.map(a=>a.lo))<=100+1e-9,'Сумма минимальных долей материала выше 100 %.');
    return;
  }
  keys(entry,['code','from']);
  check(!own&&typeof entry.code==='string'&&typeof entry.from==='string'&&F.catalog.has(entry.code),'Неизвестный материал проекта.');
  F.resolve(entry);
}
function checkRec(obj,strict){
  check(obj&&typeof obj==='object'&&!Array.isArray(obj),'Проверьте список коэффициентов.');
  for(const [k,val] of Object.entries(obj)){
    check(Object.hasOwn(names,k),'Неизвестный элемент усвоения.');field(val,'');
    check(!strict||K.pct(val),'Усвоение в карте должно быть от 0 до 100 %.');
  }
}
function checkCard(c){
  keys(c,['process','name','feed','demo','yield','rec','ref']);
  field(c.name,'',96);field(c.ref,'',100);field(c.yield,'');
  check(typeof c.process==='string'&&Object.hasOwn(processes,c.process)&&typeof c.demo==='boolean'&&K.pct(c.yield,.001),'Проверьте процесс и выход в карте.');
  if(c.feed!==null)checkFeed(c.feed);
  check(c.name.trim()&&K.material(c)&&K.name(c)===c.name,'Неизвестное обозначение материала в карте.');
  check(c.demo||!c.feed?.demo,'Нельзя использовать учебную запись как рабочую.');
  checkRec(c.rec,true);
}
const lotKey=r=>String(r.demo)+'|'+r.name.trim().toLowerCase();
function role(r){
  if(r.role)return r.role;
  const g=F.catalog.get(r.feed?.code)?.group;
  return g==='ferro'?'ferro':g==='extra'?'add':['cast','grey','ductile'].includes(g)?'return':'base';
}
function validateLot(l){
  keys(l,['name','demo','stock','price','feed','values','role']);
  field(l.name,'',70);
  check(l.name.trim()&&typeof l.demo==='boolean'&&['base','ferro','add','return'].includes(l.role),'Задайте название и тип партии.');
  if(l.feed!==null){checkFeed(l.feed);check(!l.feed.demo||l.demo,'Учебное сырьё в рабочей партии.');}
  field(l.stock,'');field(l.price,'');
  num(l.stock,'',l.name+', запас',0,limit);
  if(l.price.trim())num(l.price,'',l.name+', цена',0,10000000);
  check(l.values&&typeof l.values==='object'&&!Array.isArray(l.values),'Нет состава партии.');
  let total=0;
  for(const [id,v] of Object.entries(l.values)){
    check(Object.hasOwn(names,id),'Проверьте элемент партии.');field(v,'',40);
    if(v.trim())total+=chemistry(v,'',l.name+', '+id).lo;
  }
  check(total<=100+1e-9,l.name+' — сумма минимумов выше 100 %.');
  return l;
}
function project(o){
  const legacy=o?.version===1||o?.version===2;
  keys(o,['kind','version','active','plan','trim',...(legacy?[]:['library']),...(o?.version>=4?['cards']:[]),...(o?.version>=6?['lots']:[]),...(o?.version>=7?['lining']:[]),...(Object.hasOwn(o,'foundry')?['foundry']:[])]);
  check(o.kind==='melt'&&[1,2,3,4,5,6,7,8,9,10,11,12].includes(o.version)&&['plan','trim'].includes(o.active),'Выберите проект калькулятора металлурга версий 1–12.');
  if(legacy){
    for(const k of ['plan','trim']){
      if(o.version===1){
        keys(o[k],'mode demo grade ref process target base cap goal tol step els rows'.split(' '));
        o[k]={...o[k],...G.blank()};
      }
      check(Array.isArray(o[k]?.rows),'Проверьте партии проекта.');
      for(const r of o[k].rows){keys(r,['name','stock','min','price','yield','chem']);r.feed=null;}
    }
    o.library=[];o.version=3;
  }
  if(o.version===3){
    for(const k of ['plan','trim']){
      const v=o[k];
      check(Array.isArray(v?.rows)&&!Object.hasOwn(v,'policy'),'Проверьте партии версии 3.');
      for(const r of v.rows){
        keys(r,['name','stock','min','price','yield','chem','feed']);
        r.burn='';r.alt=null;
      }
      v.policy='open';
    }
    o.cards=[];o.version=4;
  }
  if(o.version===4){
    for(const k of ['plan','trim']){
      check(!Object.hasOwn(o[k],'guide'),'Неверный формат версии 4.');
      o[k].guide=I.blank();
    }
    o.version=5;
  }
  if(o.version===5){o.lots=[];o.version=6;}
  if(o.version===6){o.version=7;o.lining={plan:'',trim:''};}
  if(o.version===7){
    check(o.plan&&!Object.hasOwn(o.plan,'pick'),'Неизвестные поля версии 7.');
    o.version=8;
  }
  o.version=12;
  if(Object.hasOwn(o,'foundry'))checkLibrary(o.foundry);
  keys(o.lining,['plan','trim']);
  for(const k of ['plan','trim'])check(['','a','b','other'].includes(o.lining[k]),'Проверьте тип футеровки.');
  check(Array.isArray(o.lots)&&o.lots.length<=120,'Храните на складе до 120 партий.');
  for(const lot of o.lots)validateLot(lot);
  check(new Set(o.lots.map(lotKey)).size===o.lots.length,'На складе совпадают названия партий.');
  check(Array.isArray(o.cards)&&o.cards.length<=160,'В проекте допускается до 160 карт коэффициентов.');
  o.cards.forEach(checkCard);
  check(new Set(o.cards.map(K.cardKey)).size===o.cards.length,'В проекте повторяется карта для того же процесса и материала.');
  check(Array.isArray(o.library)&&o.library.length<=100,'В проекте допускается до 100 своих составов.');
  o.library.forEach(a=>checkFeed(a,true));
  check(new Set(o.library.map(a=>a.label.toLowerCase())).size===o.library.length,'Название состава повторяется.');
  shape(o.plan,'plan');shape(o.trim,'trim');return o;
}
function num(s,id,desc,min=0,max=100,optional=null){
  const str=s.trim();
  if(!str && optional!==null)return optional;
  check(str,desc+' — заполните поле.',id);
  check(/^(?:\d{1,9}(?:[.,]\d{1,6})?|[.,]\d{1,6})$/.test(str),desc+' — введите число без единиц, до шести знаков после запятой.',id);
  const x=Number(str.replace(',','.'));
  check(x>=min&&x<=max,desc+' — допустимо от '+fmt(min,6)+' до '+fmt(max,6)+'.',id);return x;
}
function chemistry(s,id,label){
  const one=s.trim().match(/^(≤|≥|<=|>=)\s*(.+)$/);
  if(one){
    const x=num(one[2],id,label);
    return ['≤','<='].includes(one[1])?{lo:0,hi:x}:{lo:x,hi:100};
  }
  const parts=s.split(/(?:–|—|-|\.\.)/);
  check(parts.length<=2&&parts.every(x=>x.trim()),label+' — укажите содержание или диапазон. Если элемента нет, введите 0.',id);
  const lo=num(parts[0],id,label),hi=parts.length===2?num(parts[1],id,label):lo;
  check(lo<=hi,label+' — начало диапазона выше конца.',id);
  return {lo,hi};
}
function parse(d,pooled=false){
  shape(d,d.mode);
  const plan=d.mode==='plan', hasBase=d.process!=='clean';
  if(plan&&G.info(d)?.iron&&d.basis==='after'&&!d.finish&&d.target.trim())check(false,'Задайте модификаторы для расчёта готового чугуна.','modifier');
  const requested=plan?num(d.target,'target','Масса жидкого металла, кг',.001,limit):0;
  const base=hasBase?num(d.base,'base',plan?'Масса остатка, кг':'Масса металла по пробе, кг',.001,limit):0;
  const cap=d.cap.trim()||!plan?num(d.cap,'cap','Предельная масса жидкого металла, кг',.001,limit):null;
  const allowed=plan?num(d.tol,'tol','Допуск по массе, кг',0,limit,0):0;
  const pick=d.pick||'',target=pick?Number(pick):requested,tol=pick?0:allowed;
  check(!pick||(d.step.trim()&&(asTicks(pick)<ticks(requested-allowed)||asTicks(pick)>ticks(requested+allowed))),'Проверьте шаг весов и выбранную массу.','step');
  check(!plan||allowed<requested,'Допуск должен быть меньше целевой массы.','tol');
  check(cap===null||cap>=base,'Предельная масса ниже уже имеющейся массы металла.','cap');
  check(!plan||cap===null||target<=cap+tol,'Цель даже с допуском превышает предел по жидкому металлу.','cap');
  check(!plan||base<=target+tol,'Масса остатка больше цели с учётом допуска.','base');
  const minMass=plan?Math.max(target-tol,base):base, maxMass=plan?Math.min(target+tol,cap??limit):cap;
  check(maxMass>=minMass,'Проверьте интервал массы.','tol');
  const step=d.step.trim()?num(d.step,'step','Шаг взвешивания, кг',.001,limit):0;
  const els=d.els.map((e,j)=>{
    const k='e-'+j+'-',label=names[e.id];
    check(e.lo.trim()||e.hi.trim(),label+' — задайте хотя бы одну границу.',k+'lo');
    const lo=num(e.lo,k+'lo',label+', минимум',0,100,0),hi=num(e.hi,k+'hi',label+', максимум',0,100,100);
    check(lo<=hi,label+' — минимум выше максимума.',k+'hi');
    const initial=hasBase?num(e.initial,k+'initial',label+(plan?' в остатке':' в пробе')):0;
    return {id:e.id,lo,hi,initial,hasLo:!!e.lo.trim(),hasHi:!!e.hi.trim()};
  });
  let planned=null;
  if(d.finish){
    const u=d.finish;
    check(u.grade===d.profile&&u.variant===d.variant&&u.process===d.process,'Изменились условия заказа. Сверьте карту обработки заново.','target');
    const si=els.find(e=>e.id==='Si');
    check(si&&si.hasLo&&si.hasHi,'Для расчёта обработки нужны обе границы кремния после неё.','target');
    const info=planIron(u.recipe,u.grade,u.goal,si);
    check(Math.abs(info.mass-requested)<1e-7,'Обновите расчёт массы до обработки.','target');
    planned=ironAt(info,target);
    si.lo=planned.lo;si.hi=planned.hi;
  }
  check(sum(els.map(e=>e.lo))<=100+1e-9,'Сумма минимальных содержаний превышает 100 %.','e-0-lo');
  check(sum(els.map(e=>e.initial))<=100+1e-9,'Сумма содержаний в исходном металле превышает 100 %.','e-0-initial');
  const rows=[];
  d.rows.forEach((r,i)=>{
    const k='r-'+i+'-',name=r.name.trim(),desc=name||'Материал '+(i+1);
    if(!plan&&!r.stock.trim()&&!r.name.trim()&&!r.min.trim()&&!r.feed&&!r.price.trim()&&!r.burn.trim()&&!r.yield.trim()&&r.chem.every(c=>!c.value.trim()&&!c.recovery.trim()))return;
    const stock=num(r.stock,k+'stock',desc+', доступно в кг',0,limit);
    const min=num(r.min,k+'min',desc+', обязательная масса',0,limit,0);
    check(min<=stock,desc+' — обязательная масса больше запаса.',k+'min');
    if(stock===0)return;
    check(name,'Укажите название материала или партии № '+(i+1)+'.',k+'name');
    check(!rows.some(o=>o.name.toLowerCase()===name.toLowerCase()),'Различайте партии по номеру или названию.',k+'name');
    const price=r.price.trim()||d.goal==='cost'?num(r.price,k+'price',desc+', цена за кг',0,10000000):null;
    const y=r.burn.trim()?(100-num(r.burn,'burn-'+i,desc+', угар',0,99.999))/100:num(r.yield,k+'yield',desc+', выход металла',.001,100,100)/100;
    const chem=r.chem.map((v,j)=>{
      const label=desc+', '+els[j].id;
      const interval=chemistry(v.value,'v-'+i+'-'+j,label);
      const rec=num(v.recovery,'k-'+i+'-'+j,label+', усвоение',0,100,100*y)/100;
      return {...interval,rec,inherited:!v.recovery.trim()};
    });
    const low=sum(chem.map(a=>a.lo)),coupled=sum(chem.map(a=>a.hi))>100+1e-9;
    check(low<=100+1e-9,desc+' — сумма минимальных содержаний выше 100 %. Проверьте состав.','v-'+i+'-0');
    // Наибольшее содержание каждого элемента при обязательных минимумах остальных.
    for(const a of chem)a.hi=Math.max(a.lo,Math.min(a.hi,100-(low-a.lo)));
    // Общий угар ограничивает сумму по завалке. При индивидуальных выходах проверяют каждую партию.
    const gained=F.maximum(chem,a=>a.rec)/100,lost=F.maximum(chem,a=>1-a.rec)/100;
    if(!pooled){
      check(gained<=y+1e-11,desc+' — масса перешедших элементов больше выхода металла. Сверьте выход и усвоение.',k+'yield');
      check(lost<=1-y+1e-11,desc+' — потери элементов больше общих потерь. Уточните выход металла и усвоение.',k+'yield');
    }
    const source=F.status(r,els);
    rows.push({i,name,role:role(r),outside:!!r.outside,stock,min,price,y,chem,gained,lost,ideal:!r.yield.trim()&&!r.burn.trim(),coupled,source:source?.note||'',
      given:r.chem.map((q,j)=>els[j].id+' '+q.value.trim()).join(', ')});

  });
  return {planned,pooled,plan,hasBase,base,cap,requested,allowed,pick,target,tol,minMass,maxMass,step,els,rows,goal:d.goal,demo:d.demo,grade:d.grade.trim(),selection:G.info(d),ref:d.ref.trim(),process:processes[d.process]};
}
function limits(p){
  const {base,minMass,maxMass,rows,els}=p;
  const mass=rows.map(r=>r.y);
  const basic=[{a:mass,b:maxMass-base},{a:mass.map(x=>-x),b:base-minMass}];
  rows.forEach((r,i)=>{
    const unit=rows.map((_,j)=>j===i?1:0);
    basic.push({a:unit,b:r.stock});
    if(r.min>0)basic.push({a:unit.map(v=>-v),b:-r.min});
  });
  if(p.pooled){
    basic.push({a:rows.map(r=>r.gained-r.y),b:0});
    basic.push({a:rows.map(r=>r.lost-(1-r.y)),b:0});
  }
  if(p.selection?.ti5){
    const c=els.findIndex(e=>e.id==='C'),ti=els.findIndex(e=>e.id==='Ti');
    check(c>=0&&ti>=0,'Для этой марки контролируйте углерод и титан вместе. Для других условий выберите своё задание.');
    // Проверка худшего сочетания с учётом остатка. Знаменатель у массовых долей общий.
    basic.push({a:rows.map(r=>5*r.chem[c].hi*r.chem[c].rec-r.chem[ti].lo*r.chem[ti].rec),
      b:base*(els[ti].initial-5*els[c].initial)});
  }
  const chem=els.map((e,j)=>{
    const lower={a:rows.map(r=>e.lo*r.y-r.chem[j].lo*r.chem[j].rec),b:base*(e.initial-e.lo)};
    const upper={a:rows.map(r=>r.chem[j].hi*r.chem[j].rec-e.hi*r.y),b:base*(e.hi-e.initial)};
    return [lower,upper];
  });
  return {basic,chem};
}
function diagnose(p,basic,chem){
  const {base,rows,els}=p,zero=rows.map(()=>0);
  const can=conditions=>!!S.linear(basic.concat(conditions),zero);
  if(p.pooled&&!can([]))return {ok:false,reason:'Нарушен баланс шихты',
    issues:['При выбранном угаре ни одна доступная завалка нужной массы не укладывается в баланс перехода и потерь элементов.'],
    tip:'Сверьте общий угар, анализы, обязательные массы и усвоение. Для пробы одиночной добавки используйте её собственный выход.'};
  const issues=[],conflicts=[];
  for(const [j,e] of els.entries()){
    const [l,u]=chem[j],s=e.id+' · '+names[e.id].toLowerCase();
    const least=can([l]),most=can([u]);
    for(const lower of [true,false]){
      if(lower?least:most)continue;
      let a=0,b=100;
      for(let iter=0;iter<28;iter++){
        const t=(a+b)/2,k=lower?1:-1;
        const works=can([{a:rows.map(r=>k*(t*r.y-r.chem[j][lower?'lo':'hi']*r.chem[j].rec)),b:k*base*(e.initial-t)}]);
        if(works===lower)a=t;else b=t;
      }
      conflicts.push({id:e.id,side:lower?'low':'high',limit:lower?e.lo:e.hi,best:lower?a:b});
      issues.push(s+'. '+(lower?'Для нижней границы нужно не менее '+fmt(e.lo,6)+' %. Достижимый максимум по нижним оценкам ≈ '+fmt(a,6):
          'Допустимо не более '+fmt(e.hi,6)+' %. Достижимый минимум по верхним оценкам ≈ '+fmt(b,6))+' %.');
    }
    if(least&&most&&!can(chem[j]))issues.push(s+'. Разброс сырья не позволяет одновременно выдержать обе границы.');
  }
  if(!issues.length){
    let subset=chem.map((_,i)=>i);
    for(const k of [...subset]){
      const reduced=subset.filter(i=>i!==k);
      if(!can(reduced.flatMap(j=>chem[j])))subset=reduced;
    }
    issues.push('По отдельности требования достижимы. Конфликтуют ограничения для '+subset.map(i=>els[i].id).join(', ')+'. Проверьте совместно составы, обязательные массы и запасы.');
  }
  return {ok:false,reason:'Состав недостижим',issues,conflicts,tip:'Оценка достижимости выполнена по каждому элементу без шага весов. Проверьте анализ партий, подберите другое сырьё или уточните допустимую массу.'};
}
function marginSearch(p,basic,chem,start){
  const {base,rows,els,step}=p;
  const widths=els.map(e=>e.hasLo&&e.hasHi?e.hi-e.lo:0);
  const deadline=Date.now()+850, zero=rows.map((r,i)=>r.price??(1+i));
  let best=start,lo=0,hi=.5,done=false;
  for(let it=0;it<14&&Date.now()<deadline;it++){
    const m=it===0?.5:(lo+hi)/2;
    const tightened=chem.flatMap((pair,j)=>pair.map(({a,b})=>({
      a:a.map((v,i)=>v+m*widths[j]*rows[i].y),b:b-m*widths[j]*base
    })));
    const all=basic.concat(tightened);
    let trial;
    try{
      const initial=S.linear(all,zero);
      trial=initial?S.discrete(all,zero,step,initial,deadline):{none:true,exact:true};
    }catch(e){break;}
    if(trial.none){if(!trial.exact)break;hi=m;}
    else {best=trial;lo=m;}
    if(hi-lo<=.000065){done=true;break;}
  }
  return {...best,exact:done,marginBound:lo};
}
// Масса новой шихты задаётся до 6 знаков, выход долей единицы — до 8.
// Для проверки кратности используем целые числа. Округление на экране не меняет цель.
const micro=x=>BigInt(Math.round(x*1e6)), factor=x=>BigInt(Math.round(x*1e8));
const ticks=x=>micro(x)*100000000n;
const tickString=x=>{
  const s=String(x).padStart(15,'0');
  return (s.slice(0,-14)+'.'+s.slice(-14)).replace(/0+$/,'').replace(/\.$/,'');
};
const asTicks=s=>{const [a,b='']=s.split('.');return BigInt(a+b.padEnd(14,'0'));};
function gridOf(p){
  const ys=p.rows.map(r=>factor(r.y));
  const gcd=(a,b)=>b?gcd(b,a%b):a;
  const step=micro(p.step),base=ticks(p.base);
  const unit=step*ys.reduce(gcd);
  const total=x=>x.reduce((n,v,i)=>n+BigInt(Math.round(v/p.step))*step*ys[i],base);
  return {unit,base,total};
}
// Необходимое условие для всех партий. При разных выходах часть кратных масс недостижима.
function alignMass(p,basic,grid){
  const {unit,base}=grid;
  const low=p.pick?asTicks(p.pick):ticks(p.minMass);
  const high=p.pick?asTicks(p.pick):ticks(p.maxMass);
  const a=(low-base+unit-1n)/unit,b=(high-base)/unit;
  if(a>b||high<base)return false;
  basic[0].b=Number(b*unit)/1e14;
  basic[1].b=-Number(a*unit)/1e14;
  return true;
}
function actualWindow(p,total){
  if(p.pick)return total===asTicks(p.pick);
  return total>=ticks(p.minMass)&&total<=ticks(p.maxMass);
}
// Перебираем обе стороны независимо. Учитываем
// ограничения состава и склада. Предельную массу и минимальные навески не ослабляем.
function nearby(p){
  const grid=gridOf(p), options=[], t=ticks(p.target),limitKg=p.cap??limit;
  let certain=true;
  for(const side of [-1,1]){
    const low=Math.max(p.base,side<0?.001:p.target);
    const high=Math.min(limitKg,side<0?p.target:limitKg);
    if(high<low)continue;
    const v={...p,minMass:low,maxMass:high}, {basic,chem}=limits(v);
    if(!alignMass(v,basic,grid))continue;
    const all=basic.concat(chem.flat());
    const c=p.rows.map(r=>side*r.y);
    try{
      const first=S.linear(all,c);
      if(!first)continue;
      const res=S.discrete(all,c,p.step,first,Date.now()+150);
      if(!res.exact)certain=false;
      if(res.none)continue;
      const z=grid.total(res.x);
      if(!actualWindow(v,z)||actualWindow(p,z)){certain=false;continue;}
      const value=tickString(z),liquid=Number(value),delta=Number(z-t)/1e14;
      // Повторный расчёт на фиксированной массе по критерию пользователя.
      const test=solve({...p,pick:value,minMass:liquid,maxMass:liquid,target:liquid,tol:0},true);
      if(!test.ok){certain=false;continue;}
      options.push({value,liquid,delta,gross:test.gross});
    }catch{certain=false;}
  }
  options.sort((a,b)=>Math.abs(a.delta)-Math.abs(b.delta)||a.delta-b.delta);
  return {options,certain,step:p.step,target:p.target,tol:p.tol,base:p.base,cap:p.cap,
    common:p.rows.every(r=>factor(r.y)===factor(p.rows[0].y))?p.rows[0].y:null};
}
// Ориентир до выбора сырья. Он не подтверждает достижимость по запасам и анализу.
function scalePreview(target,base,step,y,cap,tol){
  if(!(target>0&&target<=limit&&base>=0&&base<target&&step>=.001&&step<=limit&&y>0&&y<=1&&cap>=target&&tol>=0&&tol<target))return [];
  const u=micro(step)*factor(y),T=ticks(target),B=ticks(base);
  if(u<=0n||(T-B)%u===0n)return [];
  const down=B+(T-B)/u*u,up=down+u;
  const xs=[down,up].filter(x=>x>=ticks(.001)&&x<=ticks(cap)).map(x=>({liquid:Number(tickString(x)),delta:Number(x-T)/1e14,gross:Number((x-B)/u)*step}));
  if(xs.some(x=>Math.abs(x.delta)<=tol))return [];
  return xs.sort((a,b)=>Math.abs(a.delta)-Math.abs(b.delta));
}
function calculate(d,pooled=false,advise=false){
  if(d.policy==='guide')return K.use({calculate},{cards:[]},d,advise);
  const p=parse(d,pooled);
  const answer=solve(p);
  if(!answer.ok&&p.selection?.ti5)answer.issues=['Проверьте условие Ti ≥ 5 × C при максимальной доле углерода и минимальной доле титана.',...(answer.issues||[])];
  if(answer.ok&&p.planned){
    const z=p.planned,actual=ironAt(z,answer.liquid),si=answer.analysis.find(t=>t.id==='Si');
    const from=(si.from*answer.liquid+100*actual.siMin)/actual.end;
    const to=(si.to*answer.liquid+100*actual.siGain)/actual.end;
    check(from>=z.low-1e-8&&to<=z.high+1e-8,'После округления кремний выходит за пределы готового чугуна. Проверьте допуск массы или задайте нулевой допуск до обработки.','tol');
    answer.after={...actual,from,to};
  }
  if(answer.ok&&p.pick)answer.offset=Number(asTicks(p.pick)-ticks(p.requested))/1e14;
  if(!answer.ok&&advise&&p.plan&&p.step&&!p.pick&&p.rows.length){
    // При несовпадении с сеткой сначала проверяем исходную массу без округления.
    // Так видно, спасёт ли замена весов, даже если второй поиск не нашёл решения.
    if(answer.gridGap){
      const continuous=solve({...p,step:0},false);
      if(!continuous.ok){
        const gridMessage=answer.issues[0];
        Object.assign(answer,continuous,{gridMessage});
        answer.issues.push('Одной сменой шага весов это не исправить. '+gridMessage);
      }
    }
    const near=nearby(p);
    if(p.planned){
      near.options=near.options.filter(it=>{
        try{
          const z=calculate({...d,pick:it.value},pooled,false);
          if(!z.ok)return false;
          it.final=z.after.end;return true;
        }catch{return false;}
      });
      if(!p.planned.before)near.options.sort((a,b)=>Math.abs(a.final-p.planned.goal)-Math.abs(b.final-p.planned.goal));
      if(!near.options.length)answer.issues.push('При текущем шаге проверьте также допуски модификаторов и ограничения кремния.');
    }
    if(near.options.length)answer.near=near;
    else if(!near.certain)answer.issues.push('Ближайшую массу подтвердить не удалось.');
    else if(answer.gridGap&&!answer.gridMessage)answer.issues.push('При этом шаге других навесок, подходящих по составу и запасам, не найдено.');
  }
  return answer;
}
function solve(p,trial=false){
  const {pooled}=p;
  const {rows,els,base,minMass,maxMass,step}=p;
  const floor=base+sum(rows.map(r=>r.y*r.min)),ceil=base+sum(rows.map(r=>r.y*r.stock));
  if(ceil<minMass-1e-8)return {ok:false,reason:'Недостаточно сырья',issues:['Даже со всем запасом получится '+fmt(ceil,6)+' кг жидкого металла. Не хватает '+fmt(minMass-ceil,6)+' кг до нижней границы.'],tip:'Проверьте доступные массы и выход металла.'};
  if(floor>maxMass+1e-8)return {ok:false,reason:'Превышение массы',issues:['С обязательной загрузкой получится не менее '+fmt(floor,6)+' кг при пределе '+fmt(maxMass,6)+' кг.'],tip:'Проверьте обязательные массы в инженерных параметрах.'};
  if(!p.plan&&!rows.length){
    const outside=els.filter(e=>e.initial<e.lo-1e-10||e.initial>e.hi+1e-10);
    if(outside.length)return {ok:false,reason:'Нужна доводка',issues:outside.map(e=>e.id+' в пробе '+fmt(e.initial,6)+' % · требуется '+range(e.lo,e.hi,6)+' %.'),tip:'Проверьте анализ и выберите материалы для корректировки.'};
  }
  const {basic,chem}=limits(p);
  const grid=step&&rows.length?gridOf(p):null;
  if(grid&&!alignMass(p,basic,grid))return {ok:false,reason:'Шаг весов не подходит',gridGap:true,
    issues:['При шаге '+fmt(step,6)+' кг и заданном выходе металла нельзя получить '+fmt(p.target,8)+' кг'+(p.tol?' с допуском ±'+fmt(p.tol,6)+' кг':' точно')+'.'],
    tip:'Проверьте шаг весов, допустимое отклонение и условия плавки.'};
  const constraints=basic.concat(chem.flat());
  const ret=p.goal==='recycle',guard=p.goal==='margin';
  if(ret)check(rows.some(a=>a.role==='return'),'Для максимума возврата укажите тип «Возврат» у доступной партии.','goal');
  if(guard)check(els.some(e=>e.hasLo&&e.hasHi&&e.hi>e.lo),'Задайте хотя бы один двусторонний диапазон состава ненулевой ширины.','goal');
  const additions=r=>['ferro','add'].includes(r.role);
  const supplied=r=>!r.outside&&!additions(r);
  const c=rows.map((r,i)=>p.goal==='few'?Number(additions(r)):p.goal==='own'?-Number(supplied(r)):p.goal==='cost'?r.price:ret?(r.role==='return'?-1:0):guard?(r.price??(1+i)):1);
  const initial=S.linear(constraints,c);
  if(!initial)return trial?{ok:false}:diagnose(p,basic,chem);
  let res=S.discrete(constraints,c,step,initial,trial?Date.now()+130:Infinity);
  if(res.none)return {ok:false,reason:res.exact?'Шаг весов не подходит':'Поиск остановлен',
    issues:[res.exact?'При непрерывных массах решение есть. При шаге '+fmt(step,6)+' кг выполнить все ограничения нельзя.':'За отведённый поиск не найдено допустимое сочетание кратных масс. Это не доказывает отсутствие решения.'],
    tip:'Сверьте шаг с возможностями весов и допуск по массе. Для расчёта без округления оставьте шаг пустым.'};
  // Лексикографическая оптимизация без искусственных штрафных коэффициентов.
  if((p.goal==='few'||p.goal==='own')&&!trial&&res.exact){
    const locked=constraints.concat([{a:c,b:S.dot(res.x,c)}]);
    for(const next of [rows.map(r=>Number(r.outside)),rows.map(r=>Number(additions(r))),rows.map(r=>r.price??1)]){
      if(!next.some(Boolean))continue;
      try{
        const a=S.linear(locked,next);
        if(!a)break;
        const z=S.discrete(locked,next,step,a,Date.now()+220);
        if(z.none||S.dot(z.x,c)>S.dot(res.x,c)+1e-8)break;
        res=z;locked.push({a:next,b:S.dot(z.x,next)});
        if(!z.exact)break;
      }catch{break;}
    }
  }
  if(guard&&!trial)res=marginSearch(p,basic,chem,res);
  if(ret&&!trial&&res.exact&&rows.every(a=>a.price!==null)){
    // На грани максимального возврата ищем более дешёвое решение.
    const prices=rows.map(a=>a.price), tie=constraints.concat([{a:c,b:res.score}]);
    try{
      const first=S.linear(tie,prices);
      if(first){
        const other=S.discrete(tie,prices,step,first);
        if(!other.none&&Math.abs(S.dot(other.x,c)-res.score)<1e-8&&other.score<S.dot(res.x,prices))
          res={...res,x:other.x};
      }
    }catch{ /* Оптимум по возврату уже найден независимо от цен. */ }
  }
  const x=res.x;
  if(grid&&!actualWindow(p,grid.total(x)))return {ok:false,reason:'Шаг весов не подходит',
    issues:['Повторная проверка массы с учётом шага весов не прошла.'],tip:'Сверьте допуск и разрядность входных значений.'};
  const used=rows.map((r,i)=>({...r,x:x[i],net:x[i]*r.y,cost:r.price===null?null:r.price*x[i]}));
  const liquid=base+sum(used.map(r=>r.net)),gross=sum(x);
  if(pooled){
    check(sum(used.map(r=>r.gained*r.x))<=liquid-base+1e-7&&sum(used.map(r=>r.lost*r.x))<=gross-(liquid-base)+1e-7,
      'Баланс перехода и потерь элементов по шихте не сошёлся. Сверьте данные.');
    for(const a of used){a.net=null;a.y=null;}
  }
  const cost=used.every(r=>r.x===0||r.price!==null)?sum(used.map(r=>r.cost??0)):null;
  const analysis=els.map((e,j)=>{
    const mass=side=>(base*e.initial+sum(used.map(r=>r.x*r.chem[j][side]*r.chem[j].rec)))/100;
    const kgLo=mass('lo'),kgHi=mass('hi');
    return {...e,kgLo,kgHi,from:kgLo/liquid*100,to:kgHi/liquid*100};
  });
  check(liquid>0 && liquid>=minMass-1e-7&&liquid<=maxMass+1e-7&&
    used.every(r=>r.x>=r.min-1e-7&&r.x<=r.stock+1e-7&&(!step||Math.abs(r.x/step-Math.round(r.x/step))<1e-6))&&
    analysis.every(e=>e.from>=e.lo-1e-8&&e.to<=e.hi+1e-8),
    'Повторная проверка баланса не прошла. Проверьте разрядность исходных данных и допуски.');
  if(p.selection?.ti5)check(analysis.find(e=>e.id==='Ti').from+1e-8>=5*analysis.find(e=>e.id==='C').to,'Нижняя граница Ti должна быть не меньше 5 × C.');
  const margins=analysis.filter(e=>e.hasLo&&e.hasHi&&e.hi>e.lo).map(e=>Math.min(e.from-e.lo,e.hi-e.to)/(e.hi-e.lo));
  const margin=margins.length?Math.max(0,Math.min(...margins))*100:null;
  if(guard&&!trial)check(margin+1e-5>=100*res.marginBound,'Проверьте точность диапазонов состава.');
  const recycled=sum(used.filter(r=>r.role==='return').map(r=>r.x));
  return {ok:true,...p,used,margin,recycled,liquid,gross,loss:gross-(liquid-base),cost,analysis,exact:res.exact,
    intervals:used.some(r=>r.chem.some(q=>q.hi!==q.lo)),ideal:used.some(r=>r.x>0&&r.ideal)};
}
// Используются только нормы и границы, введённые по технологической карте.
function wallBand(profile,s){
  const n=K.n(s);
  if(!Number.isFinite(n)||n<=0)return '';
  const id=n<=50?'thin':n<=100?'medium':'thick';
  return Object.hasOwn(G.catalog.get(profile)?.conditions||{},id)?id:'';
}
// Массовый баланс модифицирования. Нормы, анализы и коэффициенты задаёт цех.
const valOf=(a,k,title,min=0,max=100)=>num(String(a[k]??''),k,title,min,max);
function idOf(a,k,title){
  const x=a[k]?.trim();
  check(x&&x.length<=80&&!/[\x00-\x1F<>]/.test(x),'Укажите '+title+'.',k);return x;
}
function checkForm(a){
  check(a&&typeof a==='object'&&!Array.isArray(a)&&Object.keys(a).length<=48,'Повреждено описание обработки.');
  for(const [k,v] of Object.entries(a)){
    check(/^[a-z][a-zA-Z0-9]{0,21}$/.test(k)&&!['prototype','constructor'].includes(k),'Неизвестное поле обработки.');
    field(v,k,80);
  }
}
// Только раздельные наблюдения одного материала. Среднее по плавкам, без привязки к массе заказа.
const contextKeys=['grade','variant','furnace','lining','process','method','role','material','cert'];
const obsKey=x=>JSON.stringify(contextKeys.map(k=>x[k]));
function testObs(list){
  check(Array.isArray(list)&&list.length<=500,'В журнале допускается до 500 наблюдений. Сохраните отдельный проект для архива.');
  const ids=new Set();
  for(const x of list){
    keys(x,[...contextKeys,'heat','si','y','rec','source']);
    for(const [k,a] of Object.entries(x))field(a,k,80);
    const g=G.catalog.get(x.grade),duct=g?.group==='ductile';
    check((duct&&Object.hasOwn(g.conditions,x.variant)||g?.group==='grey'&&!x.variant)&&
      (x.role==='in'||duct&&x.role==='mg')&&['ladle','stream','custom'].includes(x.method)&&['clean','heel'].includes(x.process)&&
      ['','a','b','other'].includes(x.lining)&&x.furnace.trim()&&x.material.trim()&&x.heat.trim()&&['journal','single'].includes(x.source),'Проверьте условия наблюдения и номер плавки.');
    const id=obsKey(x)+x.heat.trim().toUpperCase();
    check(!ids.has(id),'Такая плавка по этому материалу уже есть. Проверьте номер или удалите неверную запись.');
    ids.add(id);
    const hi=chemistry(x.si,'','Кремний материала').hi;
    const y=num(x.y,'','Выход добавки, %',.000001),r=num(x.rec,'','Усвоение Si, %');
    check(hi*r/100<=y+1e-7&&hi*(1-r/100)<=100-y+1e-7,'Проверьте выход, усвоение и содержание Si в материале наблюдения. Массы не согласуются.');
  }
}
function shopMean(list,scope){
  const rows=(list||[]).filter(x=>obsKey(x)===obsKey(scope));
  if(!rows.length)return null;
  const avg=k=>K.dec(sum(rows.map(x=>K.n(x[k])))/rows.length);
  return {n:rows.length,rows,y:avg('y'),rec:avg('rec')};
}
// Меняется только совокупная потеря шихты. Масса жидкого остатка не участвует в угаре.
function burnTrial(r,change){
  check(r?.gross>0&&Number.isFinite(change),'Укажите изменение угара в процентных пунктах.');
  const burn=100*r.loss/r.gross+change;
  check(burn>=-1e-9&&burn<100,'Угар должен быть от 0 до менее 100 %.');
  const before=r.liquid-r.gross*change/100;
  check(before>0&&(!r.cap||before<=r.cap+1e-8),'Проверьте вместимость печи и массу расплава.');
  const after=r.after?ironAt(r.after,before):null;
  const end=after?after.end:before;
  return {burn:Math.max(0,burn),before,end,after,delta:end-(r.after?.end??r.liquid)};
}

function checkLibrary(lib){
  keys(lib,['routes','products','steps',...(Object.hasOwn(lib,'observations')?['observations']:[])]);
  if(Object.hasOwn(lib,'observations'))testObs(lib.observations);
  check(Array.isArray(lib.routes)&&lib.routes.length<=80&&Array.isArray(lib.products)&&lib.products.length<=160,'Проверьте размер справочника цеха.');
  keys(lib.steps,['scale','mgStep','inStep']);
  for(const [k,v] of Object.entries(lib.steps)){
    field(v,k);if(v)num(v,k,'Шаг весов',.000001,limit);
  }
  for(const a of lib.routes){
    keys(a,['grade','variant','process','data']);
    checkForm(a.data);
    check(!['net','temp','lab','carbon','manganese','silicon','sulfur','control','mgFact','siFact','orderMass'].some(k=>Object.hasOwn(a.data,k)),'Данные пробы нельзя хранить в карте цеха.');
    const g=G.catalog.get(a.grade);
    check(['clean','heel','ladle','furnace'].includes(a.process)&&(g?.group==='grey'?a.variant==='':g?.group==='ductile'&&Object.hasOwn(g.conditions,a.variant)),'Проверьте условия карты.');
    check(!a.data.kind,'Предварительную оценку нельзя сохранить как техкарту.');
    recipeSpec(a.data,a.grade,true);
  }
  for(const item of lib.products){
    keys(item,['type','data']);checkForm(item.data);materialSpec(item.data,item.type,true);
    keys(item.data,[item.type+'Name',item.type+'Cert',item.type+'Si',...(item.type==='mg'?['mgFraction']:[])]);
  }
  return lib;
}
function materialSpec(a,k,certRequired=false){
  check(['mg','in'].includes(k),'Проверьте назначение материала.');
  const title=k==='mg'?'Сфероидизатор':'Инокулянт';
  const label=idOf(a,k+'Name','материал по сертификату в поле «'+title+'»');
  const cert=certRequired||a[k+'Cert']?.trim()?idOf(a,k+'Cert','номер сертификата для «'+title+'»'):'';
  const content=valOf(a,k+'Si',title+' · кремний');
  const mg=k==='mg'?valOf(a,'mgFraction','Магний по сертификату',.000001):0;
  check(mg+content<=100+1e-10,'Сумма долей Mg и Si выше 100 %.',k+'Si');
  return {k,title,label,cert,content,mg};
}
function recipeSpec(a,grade,certRequired=false){
  const g=G.catalog.get(grade),duct=g?.group==='ductile';
  check(duct||g?.group==='grey','Выберите марку чугуна.');
  const ref=idOf(a,'card','номер техкарты'),unit=a.unit;
  check(['pct','kgt'].includes(unit),'Выберите единицы нормы.','unit');
  const base=unit==='pct'?100:1000;
  const low=valOf(a,'minT','Температура от',.001,10000),high=valOf(a,'maxT','Температура до',low,10000);
  const sMax=valOf(a,'maxS','Предел серы'),maxSi=valOf(a,'maxSi','Предел кремния после обработки',.000001);
  const step=valOf(a,'scale','Шаг весов для добавок',.000001,limit);
  const band=duct?[valOf(a,'mgLo','Минимальный остаточный Mg'),valOf(a,'mgHi','Максимальный остаточный Mg')]:null;
  if(duct)check(band[0]<band[1],'Уточните пределы остаточного Mg по карте.','mgHi');
  const specs=(duct?['mg','in']:['in']).map(k=>{
    const p=materialSpec(a,k,certRequired),title=p.title;
    const dose=valOf(a,k+'Dose',title+' · норма',.000001,base),tol=valOf(a,k+'Tol',title+' · допуск',0,base);
    check(tol<dose&&tol+dose<=base,'Сверьте норму и допуск материала «'+p.label+'».',k+'Tol');
    const siRec=valOf(a,k+'Rec',title+' · усвоение кремния'),y=valOf(a,k+'Yield',title+' · выход в металл',.000001);
    check(p.content*siRec/100<=y+1e-10&&p.content*(1-siRec/100)<=100-y+1e-10,'Выход материала «'+p.label+'» противоречит усвоению Si. Сверьте карту.',k+'Yield');
    const useStep=a[k+'Step']?.trim()?valOf(a,k+'Step',title+' · шаг весов',.000001,limit):step;
    return {...p,dose,tol,siRec,y,step:useStep};
  });
  const cap=a.vessel?.trim()?valOf(a,'vessel','Вместимость обработки',.001,limit):limit;
  return {grade,ref,base,unit:unit==='pct'?'%':'кг/т',low,high,sMax,maxSi,band,step,specs,cap};
}
// Для оценки задают только материальный баланс. Нормы берут на тонну расплава до обработки.
function estimateSpec(a,grade){
  const group=G.catalog.get(grade)?.group;
  check(group==='grey'||group==='ductile','Выберите чугун.');
  const step=valOf(a,'scale','Шаг весов обработки',.000001,limit);
  const specs=(group==='ductile'?['mg','in']:['in']).map(k=>{
    const title=k==='mg'?'Сфероидизатор':'Инокулянт';
    const label=idOf(a,k+'Name','название материала «'+title+'»');
    const si=chemistry(a[k+'Si']||'',k+'Si',title+' · кремний');
    const dose=valOf(a,k+'Dose',title+' · кг/т',.000001,1000);
    const y=valOf(a,k+'Yield',title+' · выход в металл',.000001);
    const siRec=valOf(a,k+'Rec',title+' · усвоение кремния');
    check(si.hi*siRec/100<=y+1e-10&&si.hi*(1-siRec/100)<=100-y+1e-10,'Для «'+label+'» выход и усвоение Si противоречат друг другу. Сверьте значения по вашей технологии.',k+'Yield');
    if(a.equal14)check(a.equal14==='yes'&&y===siRec&&(k!=='in'||group!=='ductile'||y===K.n(a.mgYield)),'При едином коэффициенте выход и усвоение должны совпадать.');
    return {title,k,label,cert:a[k+'Doc']||'',basis:a[k+'Basis']||'',origin:a[k+'Source']||'Ввод вручную',content:si.hi,contentLo:si.lo,dose,tol:0,step,y,siRec,mg:null};
  });
  const cap=a.vessel?.trim()?valOf(a,'vessel','Вместимость обработки',.001,limit):limit;
  if(a.trial15)check(/^Сравнение · (нижние|средние|верхние) значения диапазонов$/.test(a.trial15),'Проверьте название сценария.');
  return {estimate:true,grade,trial:a.trial15||'',ref:'Предварительно',base:1000,unit:'кг/т',step,specs,cap,maxSi:100};
}
function weighing(spec,mass,strict=true){
  check(Number.isFinite(mass)&&mass>0&&mass<=limit,'Проверьте массу до обработки.','net');
  const m=Math.abs(Number(micro(mass))/1e6-mass)<1e-10?ticks(mass):asTicks(mass.toFixed(14)),base=spec.base;
  const lines=spec.specs.map(t=>{
    const div=micro(t.step)*BigInt(base)*100000000000000n;
    const q=micro(t.dose),z=micro(t.tol),n=(m*q+div/2n)/div;
    const theory=mass*t.dose/base,x=Number(n*micro(t.step))/1e6;
    if(strict&&spec.estimate)check(n>0,t.title+' · при таком шаге навеска округляется до нуля. Уточните шаг весов или норму.',t.k+'Dose');
    if(strict&&!spec.estimate)check(n>0&&n*div>=(q-z)*m&&n*div<=(q+z)*m,
      t.title+' · теоретически '+fmt(theory,9)+' кг. При шаге '+fmt(t.step,6)+' кг ни одна навеска не попадает в допуск карты.',t.k+'Tol');
    return {...t,theory,x,rate:x*base/mass,mgIn:spec.estimate?null:x*t.mg/100,siMin:x*(t.contentLo??t.content)*t.siRec/10000,siIn:x*t.content*t.siRec/10000,gain:x*t.y/100};
  });
  const gain=sum(lines.map(t=>t.gain)),end=mass+gain,siGain=sum(lines.map(t=>t.siIn));
  if(strict)check(end<=spec.cap+1e-9,'Итоговая масса выше вместимости обработки. Сверьте данные.','vessel');
  return {lines,end,siGain,gain,siMin:sum(lines.map(t=>t.siMin))};
}
function ironAt(info,mass){
  const q=weighing(info.spec,mass);
  const lo=Math.max(0,(info.low*q.end-100*q.siMin)/mass),hi=Math.min(100,(info.high*q.end-100*q.siGain)/mass);
  check(lo<=hi&&hi>=0,'Кремний модификаторов превышает допустимый предел. Сверьте карту и сертификаты.','maxSi');
  return {...info,...q,mass,lo,hi,delta:(info.before?mass:q.end)-info.goal};
}
function planIron(a,grade,goalText,si){
  const spec=a.kind==='estimate'?estimateSpec(a,grade):recipeSpec(a,grade,true),goal=num(String(goalText),'goal','Масса заказа, кг',.001,limit);
  check(goal<=spec.cap,'Заказ превышает указанную вместимость обработки.','vessel');
  check(si&&Number.isFinite(si.lo)&&Number.isFinite(si.hi)&&si.hi<=100,'Проверьте пределы кремния заказа.','maxSi');
  const low=si.lo,high=Math.min(si.hi,spec.maxSi);
  check(low>=0&&low<=high&&high<=100,'Пределы кремния заказа и карты не согласованы.','maxSi');
  if(a.side==='before')return ironAt({spec,goal,low,high,before:true},goal);
  // Итоговая масса монотонно растёт. Найдём соседние значения с точностью 1 мг
  // до учёта отдельной сетки весов шихты. Не интерполируем скачки доз.
  let l=1000,h=Math.round(goal*1e6);
  const output=i=>weighing(spec,i/1e6,false).end;
  while(l<h){
    const mid=Math.floor((l+h)/2);
    if(output(mid)<goal-1e-10)l=mid+1;else h=mid;
  }
  const trials=[l,l-1].filter(i=>i>=1000).sort((a,b)=>Math.abs(output(a)-goal)-Math.abs(output(b)-goal)||a-b);
  let error;
  for(const i of trials)try{return ironAt({spec,goal,low,high},i/1e6);}catch(e){error=e;}
  throw error;
}
function treatment(data,grade,confirmed,cap=''){
  check(confirmed===true,'Подтвердите действующую карту и фактическую пробу этой плавки.');
  const spec=recipeSpec({...data,vessel:cap||data.vessel},grade),sample=idOf(data,'lab','номер пробы');
  const mass=valOf(data,'net','Масса до обработки',.001,limit),temperature=valOf(data,'temp','Температура по замеру',.001,10000);
  const c=valOf(data,'carbon','Углерод'),mn=valOf(data,'manganese','Марганец'),si=valOf(data,'silicon','Кремний'),s=valOf(data,'sulfur','Сера');
  check(c+mn+si+s<=100+1e-10,'Сумма долей в пробе превышает 100 %.','silicon');
  check(temperature>=spec.low&&temperature<=spec.high,'Температура вне диапазона карты. Расчёт остановлен.','temp');
  check(s<=spec.sMax,'Сера выше предела карты. Перепроверьте пробу и условия обработки.','sulfur');
  const q=weighing(spec,mass),siFinal=(mass*si+100*q.siGain)/q.end;
  check(siFinal<=spec.maxSi+1e-9,'Расчётный Si после обработки '+fmt(siFinal,6)+' % выше предела карты. Навески не выдаются.','silicon');
  const measured=spec.band&&data.mgFact?.trim()?valOf(data,'mgFact','Остаточный Mg по пробе'):null;
  const status=spec.band?(measured===null?'Остаточный Mg не проверен. Нужна контрольная проба.':('Остаточный Mg по пробе '+fmt(measured,6)+' % · '+(measured<spec.band[0]||measured>spec.band[1]?'вне пределов карты.':'в пределах карты.'))):'Проверьте состав и структуру по результатам обработки.';
  return {...spec,...q,sample,mass,c,mn,si,s,temperature,siFinal,status,measured};
}



// Оценка по известным данным. Выход добавки и удержание отдельного элемента независимы.
function prelim16(input,goal){
  const F=K.n(goal);if(!K.pct(goal,.001,1e6)||!input||!['before','after'].includes(input.side))return null;
  const roles=input.mgName!==undefined?['mg','in']:['in'];
  if(input.scale&&!K.pct(input.scale,.000001,1e6))return null;
  const step=K.n(input.scale||'0');
  let lo=0,hi=0,n=0,siBound=false;
  for(const k of roles){
    const rate=input[k+'Dose'],out=input[k+'Yield'];
    if(!input[k+'Name']||!K.pct(rate,.000001,1000)||out&&!K.pct(out,.000001,100))return null;
    const ratio=K.n(rate)/1000;
    const rec=input[k+'Rec'],value=input[k+'Si'];
    let low=0,high=1,minSi=0,maxSi=0;
    if(value){
      try{const x=chemistry(value,'','Si');minSi=x.lo/100;maxSi=x.hi/100;}catch{return null;}
    }
    if(rec!==undefined&&rec!==''){
      if(!K.pct(rec))return null;
      const r=K.n(rec)/100;
      if(out&&(maxSi*r>K.n(out)/100+1e-10||maxSi*(1-r)>1-K.n(out)/100+1e-10))return null;
      if(!out&&minSi>0){low=minSi*r;high=1-minSi*(1-r);siBound=true;}
    }
    if(out){low=high=K.n(out)/100;n++;}
    lo+=ratio*low;hi+=ratio*high;
  }
  const after=input.side==='after',slack=roles.length*step/2;
  const min=after?Math.max(0,F-slack)/(1+hi):F+Math.max(0,F*lo-slack);
  const max=after?Math.min(F,(F+slack)/(1+lo)):F*(1+hi)+slack;
  if(min>max+1e-8||min<.001||max>1e6)return null;
  return {min,max,after,step,siBound,rates:n,all:roles.length,exact:!step&&n===roles.length};
}
function measure16(data){
  const {before,after,weight,si0,si1,si}=data;
  for(const val of [before,after,weight])check(K.pct(val,.000001,1e6),'Введите три положительные массы в килограммах.');
  const b=K.n(before),a=K.n(after),m=K.n(weight);
  const y=(a-b)/m*100;
  check(y>0&&y<=100+1e-8,'Прирост должен быть положительным и не превышать навеску. Проверьте прочие потери и поступления.');
  const out={y:K.dec(Math.min(100,y))};
  check(K.pct(out.y,.000001,100),'Уточните точность замеров.');
  if(!si0&&!si1&&!si)return out;
  check(K.pct(si0)&&K.pct(si1)&&K.pct(si,.000001,100),'Для усвоения нужны три точных анализа Si или оставьте все три поля пустыми.');
  const r=100*(a*K.n(si1)-b*K.n(si0))/(m*K.n(si));
  check(r>=-1e-8&&r<=100+1e-8,'Значения Si не согласуются с массами. Проверьте исходные данные.');
  out.rec=K.dec(Math.min(100,Math.max(0,r)));out.si=si;
  check(K.n(si)*K.n(out.rec)/100<=K.n(out.y)+1e-10&&K.n(si)*(1-K.n(out.rec)/100)<=100-K.n(out.y)+1e-10,'Баланс кремния противоречит изменению массы.');
  return out;
}
function gradeBands16(v){
  const c=G.catalog.get(v.profile);
  if(c?.group==='ductile')return Object.entries(c.conditions).map(([key,label])=>({key,label,limits:G.resolve(v.profile,key,v.more).limits}));
  return [{key:v.variant,label:v.grade||'Свой состав',limits:v.els}];
}


// Все интервалы охватывают возможные значения. Их границы не являются допусками навесок.
function rough17(t,goal,settings={}){
  const F=K.n(goal),after=t.side==='after';
  check(K.pct(goal,.001,limit),'Укажите массу заказа от 0,001 до 1 000 000 кг.');
  check(['after','before'].includes(t.side),'Уточните этап заказа.');
  const step=K.n(t.scale||'0');
  check(!t.scale||K.pct(t.scale,.000001,limit),'Проверьте шаг весов добавок.');
  const keys=settings.bare?[]:t.mgName!==undefined?['mg','in']:['in'];
  check(!after||keys.length,'Выберите материалы для обработки.');
  const part=(k,j,min,max)=>{
    const str=t[k+j],a=t['l16'+k+j],b=t['h16'+k+j];
    if(settings.interval&&(a||b)){
      check(K.pct(a,min,max)&&K.pct(b,min,max)&&K.n(a)<K.n(b),'Уточните обе границы диапазона для материала «'+t[k+'Name']+'».');
      return [K.n(a),K.n(b)];
    }
    if(str==null||str==='')return null;
    check(K.pct(str,min,max),'Проверьте расход и проценты для материала «'+t[k+'Name']+'».');
    return [K.n(str),K.n(str)];
  };
  const parts=keys.map(k=>{
    const name=t[k+'Name'];check(name,'Сначала выберите материал для каждой добавки.');
    const rate=part(k,'Dose',.000001,1000);
    check(rate,'Для «'+name+'» нужен расход в кг/т. Проверьте технологию и условия ввода.');
    const y=part(t.equal14?keys[0]:k,'Yield',.000001,100),r=t.equal14?y:part(k,'Rec',0,100);
    const c=t[k+'Si']?chemistry(t[k+'Si'],'','Кремний в «'+name+'»'):null;
    let yl=0,yh=1,sl=0,sh=c?c.hi/100:1;
    if(c&&r){
      sl=c.lo*r[0]/10000;sh=c.hi*r[1]/10000;
      yl=sl;yh=1-c.lo*(100-r[1])/10000;
      if(y)check(y[1]/100+1e-10>=c.hi*r[0]/10000&&1-y[0]/100+1e-10>=c.hi*(100-r[1])/10000,'Выход и усвоение Si для «'+name+'» несовместимы.');
    }
    if(y){yl=Math.max(yl,y[0]/100);yh=Math.min(yh,y[1]/100);}
    check(yl<=yh+1e-10,'Проверьте баланс массы для «'+name+'».');
    return {k,name,rate,y,r,c,yl,yh,sl,sh:Math.min(sh,yh)};
  });
  return balance19(parts,F,after,step,settings);
}
// Одна система баланса для всех показателей. Нормировка на заказ,
// а для обратного прогноза Si — на массу до обработки.
function domain19(parts,after,delta,relative=false){
  const n=parts.length,size=2*n+2*parts.filter(p=>p.c&&p.r).length;
  const at=j=>Array.from({length:size},(_,i)=>+(i===j)),zero=at(-1);
  const op=(a,b,k=1)=>a.map((v,i)=>v+k*b[i]);
  const sumVec=v=>v.reduce((s,a)=>op(s,a),zero);
  const x=parts.map((_,i)=>at(i)),g=parts.map((_,i)=>at(n+i));
  const dose=sumVec(x),gain=sumVec(g),constraints=[],sil=[];
  const dep=after&&!relative?-1:0,eps=relative&&after?delta:0;
  let j=2*n;
  const bound=(a,b=0)=>constraints.push({a,b});
  const band=(u,v,l,h)=>{bound(op(u,v,-h));bound(op(zero.map((_,i)=>-u[i]),v,l));};
  parts.forEach((p,i)=>{
    const l=p.rate[0]/1000,h=p.rate[1]/1000;
    // x ограничена расходом на массу ванны. Допуск ± половина деления
    // описывает непрерывную внешнюю оценку, не дискретное взвешивание.
    bound(op(x[i],gain,-h*dep-eps),h+delta);
    bound(op(x[i].map(v=>-v),gain,l*dep-eps),delta-l);
    band(g[i],x[i],p.yl,p.yh);
    if(p.c&&p.r){
      const feed=at(j++),si=at(j++);sil[i]=si;
      band(feed,x[i],p.c.lo/100,p.c.hi/100);
      band(si,feed,p.r[0]/100,p.r[1]/100);
      bound(op(si,g[i],-1));
      bound(op(op(feed,si,-1),op(g[i],x[i],-1)));
    }
  });
  if(dep)bound(gain,1);
  const dot=(c,a)=>c.reduce((s,t,i)=>s+t*a[i],0);
  const extremum=(c,high)=>{
    const v=S.linear(constraints,high?c.map(k=>-k):c);
    check(v,'Расход, выход и состав не согласуются. Проверьте интервалы и единицы.');
    return v.x;
  };
  const edge=(c,high)=>dot(c,extremum(c,high));
  const span=(c,constant=0,scale=1)=>[false,true].map(hi=>Math.max(0,scale*(constant+edge(c,hi))));
  return {op,zero,x,g,sil,si:sumVec(sil),dose,gain,dep,dot,extremum,edge,span};
}
function balance19(parts,F,after,step,settings){
  check(!after||parts.length*step/2<F,'Шаг весов слишком велик для заданной массы.');
  const D=domain19(parts,after,step/(2*F));
  const {op,zero,x,g,sil,si,dose,gain,dep,dot,extremum,span}=D;
  const knownSi=parts.length>0&&parts.every(p=>p.c&&p.r);
  const gained=parts.length?span(gain,0,F):[0,0];
  const bath=after?[F-gained[1],F-gained[0]]:[F,F];
  check(bath[0]>=.001-1e-12&&bath[1]<=limit,'Уточните массу и шаг весов. Слишком широкий интервал для расчёта.');
  const end=after?[F,F]:gained.map(v=>F+v);
  check(end[1]<=limit+1e-9,'Масса за пределами расчёта.');
  const wasteVector=op(dose,gain,-1);
  const waste=parts.length?span(wasteVector,0,F):[0,0];
  const silicon=knownSi?span(si,0,F):null;
  parts.forEach((p,i)=>{
    p.kg=span(x[i],0,F);
    p.si=sil[i]?span(sil[i],0,F):[0,p.kg[1]*p.sh];
  });
  const b=settings.burn,base=settings.heel?K.n(settings.base):0;
  let gross=null,loss=null,total=null,reason='',u=0;
  if(!K.pct(b,0,99.999))reason='Для общей массы нужен общий угар или расчёт по партиям.';
  else if(settings.heel&&!K.pct(settings.base,.001,limit))reason='Укажите массу жидкого остатка.';
  else if(base>=bath[0])reason='Остаток достигает расчётной массы расплава. Проверьте исходные данные.';
  else{
    u=K.n(b)/100;
    gross=bath.map(v=>(v-base)/(1-u));
    if(gross[1]>limit){gross=null;reason='Расчётная загрузка выходит за предел 1 000 000 кг.';}
    else{
      loss=gross.map(v=>v*u);
      total=parts.length?span(op(wasteVector,gain,dep*u/(1-u)),(1-base/F)*u/(1-u),F):loss.slice();
    }
  }
  // В каждой паре строк совпадают нормы, масса до и после, добавки и потери.
  const ends=parts.length?[false,true].map(hi=>{
    const a=extremum(dose,hi),gainKg=F*dot(gain,a),bathKg=F+dep*gainKg;
    const weights=x.map(v=>F*dot(v,a)),add=sum(weights),grossKg=gross?(bathKg-base)/(1-u):null;
    const lost=Math.max(0,add-gainKg);
    return {bath:bathKg,weights,add,gain:gainKg,gross:grossKg,waste:lost,total:gross?grossKg*u+lost:null,end:bathKg+gainKg};
  }):[];
  return {bath,end,parts,after,step,additives:ends.length?ends.map(v=>v.add):[0,0],gain:gained,waste,loss,total,gross,base,reason,si:silicon,ends,goal19:F};
}
function siBath17(q,lo,hi){
  if(!q?.si||!K.pct(lo)||!K.pct(hi)||K.n(lo)>K.n(hi))return null;
  let a,b;
  if(q.goal19&&!q.planned&&q.parts.length&&q.parts.every(p=>p.c&&p.r)){
    const z=domain19(q.parts,q.after,q.step/(2*q.goal19),true);
    const target=(val,upper)=>val+z.edge(z.op(z.gain.map(x=>x*val),z.si,-100),upper);
    a=target(K.n(lo),false);b=target(K.n(hi),true);
  }else{
    a=(K.n(lo)*q.end[0]-100*q.si[1])/q.bath[1];
    b=(K.n(hi)*q.end[1]-100*q.si[0])/q.bath[0];
  }
  return b<0||a>100?[]:[Math.max(0,a),Math.min(100,b)];
}


// Частные случаи для сравнения. Источники и область применимости сохранены в журнале.
// Пригруз, предварительная обработка и модификаторы учитываются раздельно.
const cases18={
 sandBa:{name:'Сэндвич · ферросилиций с барием',scope:'Сэндвич-процесс с металлическим пригрузом. Совместный ориентир для классов материалов. Нормы для конкретной марки сплава требуют проверки.',method:'ladle',
   rows:[['Сфероидизирующий сплав',17,24,'mg'],['Ферросилиций с барием',1.5,2,'in'],['Металлический пригруз',15,20,'cover']]},
 sandSi:{name:'Сэндвич · ферросилиций',scope:'Сэндвич-процесс с металлическим пригрузом. Ферросилиций без бария. Уточните состав сплава и требования к структуре отливки.',method:'ladle',
   rows:[['Сфероидизирующий сплав',17,24,'mg'],['Ферросилиций',3,7,'in'],['Металлический пригруз',15,20,'cover']]},
 streamBase:{name:'В струе · с FeSi75',scope:'Крупные отливки из высокопрочного чугуна. Индукционная печь, опыт на 1 100 кг с FeSi75 перед обработкой. В опыте также был вкладыш в форме. Он не входит в массу жидкого металла.',method:'stream',mg:46.6,
   rows:[['FeSi75',4,4,'pre'],['FeSi44–48Mg6',15,15,'mg'],['INOLATE 190',.8,.8,'in']]},
 streamPre:{name:'В струе · с INOSET',scope:'Крупные отливки из высокопрочного чугуна. Индукционная печь, опыт на 1 400 кг с предварительной обработкой INOSET. Отдельный вариант без FeSi75 и вкладыша в форме.',method:'stream',mg:61.1,
   rows:[['INOSET',4.5,4.5,'pre'],['FeSi44–48Mg6',12,12,'mg'],['INOLATE 190',1.3,1.3,'in']]}
};
function study18(code,side,goal,st={},pick=-1){
  check(Object.hasOwn(cases18,code)&&[-1,0,1,2].includes(pick),'Проверьте условия расчёта.');
  const model=cases18[code],idx=(x,y)=>pick===0?x:pick===1?(x+y)/2:y;
  const parts=model.rows.map(([name,x,y,k])=>({name,k,rate:pick<0?[x,y]:[idx(x,y),idx(x,y)]}));
  check(['before','after'].includes(side),'Уточните этап заказа.');
  check(K.pct(goal,.001,limit),'Укажите массу заказа от 0,001 до 1 000 000 кг.');
  for(const p of parts){p.yl=0;p.yh=1;p.sl=0;p.sh=1;}
  const q=balance19(parts,K.n(goal),side==='after',0,st);
  q.model=model;
  return q;
}
function pool18(profile){
  const g=G.catalog.get(profile)?.group;
  if(!g)return [];
  const iron=['grey','ductile'].includes(g);
  const groups=iron?[g,'steel','pig']:['cast','steel'];
  const list=[...F.catalog.values()].filter(a=>(!['grey','ductile'].includes(a.group)||!G.catalog.get(a.code.split('-')[1])?.extended26||a.code.split('-')[1]===profile)&&groups.includes(a.group)&&(a.code!=='metal-65Г'||iron)&&(a.code!=='metal-40Х'||profile==='40Х'));
  const alloys=iron?['ФС75','ФС65']:['ФС75','ФС65','ФМн78А','ФМн90А'];
  return [...list,...alloys.map(code=>F.catalog.get(code))];
}
// Подбор долей сухой шихты. Для каждого элемента обе границы считаются раздельно.
// Среди пересекающихся с заданием диапазонов минимизируется наихудшее
// нормированное отклонение края диапазона от середины коридора.
function mix18(v,band,q,burn,allowed,plain=false,caps={},lowReturn=false,trace=null,noReturn19=false){
  check(v.process==='clean'&&v.mode==='plan'&&v.policy==='guide'&&!v.demo,'Подбор из справочника доступен для новой плавки без остатка со справочными коэффициентами.');
  check(K.pct(burn,0,99.999),'Для общего подбора укажите угар новой шихты.');
  const liquid=1-K.n(burn)/100,profile=v.profile,g=G.catalog.get(profile);
  check(g&&band&&(!g.conditions||Object.hasOwn(g.conditions,band.key)),'Уточните марку и стенку.');
  check(plain||q?.gross?.length===2&&q.gross[0]>0&&q.gross[1]>=q.gross[0]&&q.gross[1]<=limit,'Сначала проверьте массу загрузки.');
  const iron=['grey','ductile'].includes(g.group),post=iron&&!plain&&q.parts.length>0;
  const pool=pool18(profile);
  const ids=['C','Mn','Si',...(profile==='40Х'?['Cr']:[])];
  const controls=ids.map(id=>{
    const e=band.limits.find(z=>z.id===id);
    check(e&&K.pct(e.lo)&&K.pct(e.hi)&&K.n(e.hi)>K.n(e.lo),'Для сравнения требуются обе границы по '+id+'.');
    const raw=[K.n(e.lo),K.n(e.hi)];
    let target=raw;
    if(post&&id==='Si'){
      target=siBath17(q,e.lo,e.hi);
      if(target&&(!target.length||target[1]-target[0]<1e-8))return {id,raw,stop:true};
    }
    return {id,raw,target};
  });
  if(controls.some(x=>x.stop))return {error:'Ориентиры по кремнию несовместимы с этой обработкой. Проверьте расход и состав добавок.'};
  const fit=controls.filter(c=>c.target);
  const rows=[],skip=[];
  check(Array.isArray(allowed)&&allowed.every(k=>pool.some(c=>c.code===k)),'Проверьте набор материалов.');
  const scope=I.scope(v,false);
  for(const a of pool){
    if(!allowed.includes(a.code)||noReturn19&&return19(a))continue;
    const row={feed:{code:a.code,from:''}},values={};
    for(const id of ids){
      const s=a.values[id],fact=I.factor(v,row,scope,id);
      if(!s||!fact&&I.needsManual(v,row,scope,id))continue;
      const input=chemistry(s,'',id),r=fact?K.n(fact.value)/100:liquid;
      check(Number.isFinite(r)&&r>=0&&r<=1,'Проверьте усвоение '+id+'.');
      values[id]={lo:input.lo*r/liquid,hi:input.hi*r/liquid,r,note:fact?.note||'',input:s};
    }
    if(fit.some(x=>!values[x.id])){skip.push(a.name);continue;}
    rows.push({a,values});
  }
  if(!rows.length)return {error:'Выберите сырьё с известными составами и коэффициентами.',skip};
  const ones=rows.map(()=>1),cons=[];
  const push=(a,b,t=0)=>cons.push({a:a.concat(t),b});
  push(ones,1);push(ones.map(x=>-x),-1);
  for(let i=0;i<rows.length;i++){
    const cap=caps[rows[i].a.code];if(cap==null||cap==='')continue;
    check(!plain,'Для учёта запаса сначала выберите технологию, чтобы определить загрузку.');
    check(K.pct(cap,0,limit),'Проверьте запас в кг для «'+rows[i].a.name+'».');
    push(rows.map((_,j)=>Number(i===j)),K.n(cap)/q.gross[1]);
  }
  const stockRows19=cons.length;
  if(trace)trace.data={rows,cons,fit,stockRows:cons.length,mass:q?.gross?.[1]};
  for(const {id,target:[lo,hi]} of fit){
    const m=(lo+hi)/2,h=(hi-lo)/2,left=rows.map(x=>x.values[id].lo),right=rows.map(x=>x.values[id].hi);
    push(left,lowReturn?m:hi);push(right.map(x=>-x),lowReturn?-m:-lo);
    push(right,m,-h);push(left.map(x=>-x),-m,-h);
  }
  if(noReturn19){
    // Сначала максимизируем общий заход в целевые интервалы до их середин.
    // Вторая задача удерживает этот уровень и уменьшает разброс.
    const extra=rows.length,cap=ones.map(()=>0).concat(1);
    const goalRows=cons.slice(0,stockRows19);
    for(let j=0;j<fit.length;j++){
      const [l,h]=fit[j].target;
      for(const edge of cons.slice(stockRows19+4*j,stockRows19+4*j+2))
        goalRows.push({a:edge.a.slice(0,extra).concat((h-l)/2),b:edge.b});
    }
    goalRows.push({a:cap,b:1});
    const depth=S.linear(goalRows,cap.map(x=>-x));
    if(!depth)return {error:'При выбранных запасах и составе нет смеси без возврата.',skip};
    const level=Math.min(1,Math.max(0,depth.x[extra]));
    for(const edge of goalRows.slice(stockRows19,-1))
      push(edge.a.slice(0,extra),edge.b-edge.a[extra]*level);
  }

  if(lowReturn){
    const recycle=rows.map(x=>Number(['cast','grey','ductile'].includes(x.a.group)));
    // В первом проходе нет критерия по разбросу и его свободной переменной.
    const baseRows=cons.filter(z=>z.a[rows.length]===0).map(z=>({a:z.a.slice(0,-1),b:z.b}));
    const least=S.linear(baseRows,recycle);
    if(!least)return {error:'При выбранных запасах и составе не удалось охватить середины всех интервалов. Попробуйте подбор по составу или расширьте набор сырья.',skip};
    push(recycle,Math.max(0,least.score));
  }
  const sol=S.linear(cons,ones.map(()=>0).concat(1));
  if(!sol)return {error:'Доступный набор не даёт пересечения со всеми проверяемыми пределами. Расширьте выбор сырья или проверьте анализ партий.',skip};
  const used=rows.map((x,j)=>({...x,part:sol.x[j]})).filter(x=>x.part>1e-10);
  const total=sum(used.map(x=>x.part));
  check(Math.abs(total-1)<1e-7,'Не удалось свести массу шихты.');
  for(const r of used){
    r.part/=total;
    r.kg=plain?null:q.gross.map(n=>n*r.part);
    const cap=caps[r.a.code];
    if(r.kg&&cap!=null&&cap!=='')check(r.kg[1]<=K.n(cap)+1e-6,'Проверьте ограничение по запасу.');
  }
  let risk=false;
  for(const c of controls){
    if(!used.every(x=>x.values[c.id]))continue;
    const lo=sum(used.map(x=>x.values[c.id].lo*x.part)),hi=sum(used.map(x=>x.values[c.id].hi*x.part));
    c.range=[lo,hi];
    if(!c.target)continue;
    if(lowReturn){const mid=sum(c.target)/2;check(lo<=mid+1e-6&&hi>=mid-1e-6,'Проверьте ограничения по возврату.');}
    check(lo<c.target[1]+1e-6&&hi>c.target[0]-1e-6,'Пересечение диапазонов по '+c.id+' не подтверждено.');
    c.out=lo<c.target[0]-1e-8||hi>c.target[1]+1e-8;
    risk=risk||c.out;
  }
  return {used,controls,risk,skip,post,plain,liquid};
}


// Диагностика решает ту же задачу, исключая по одному ограничению.
// Независимые максимумы разных элементов нельзя считать одной смесью.
const return19=a=>['cast','grey','ductile'].includes(a.group);
function issue19(trace,low){
  if(!trace.data)return null;
  const {rows,cons,fit,stockRows,mass}=trace.data,n=rows.length;
  const base=cons.slice(0,stockRows).map(z=>({a:z.a.slice(0,n),b:z.b}));
  const zero=rows.map(()=>0);
  if(!S.linear(base,zero)){
    const have=sum(base.slice(2).map(t=>t.b*mass));
    return {kind:'stock',have,mass,gap:Math.max(0,mass-have)};
  }
  const bands=fit.map((c,i)=>{
    const [l,h]=c.target,m=(l+h)/2;
    return {id:c.id,lo:low?m:l,hi:low?m:h,
      limits:cons.slice(stockRows+4*i,stockRows+4*i+2).map(z=>({a:z.a.slice(0,n),b:z.b}))};
  });
  const causes=[];
  for(const test of bands){
    const others=bands.filter(b=>b!==test);
    // Если конфликтов несколько, ищем наибольший совместимый набор.
    for(let k=others.length;k>=0;k--){
      let found=false;
      for(let mask=0;mask<2**others.length;mask++){
        const kept=others.filter((b,i)=>mask&(1<<i));
        if(kept.length!==k)continue;
        const cons=base.concat(kept.flatMap(b=>b.limits));
        const min=S.linear(cons,test.limits[0].a);
        if(!min)continue;
        const max=-S.linear(cons,test.limits[1].a).score;
        const lack=max<test.lo-1e-8,extra=min.score>test.hi+1e-8;
        if(!lack&&!extra)continue;
        const gap=lack?test.lo-max:min.score-test.hi;
        causes.push({id:test.id,dir:lack?'lack':'extra',limit:lack?test.lo:test.hi,
          at:lack?max:min.score,gap,kept,low});
        found=true;break;
      }
      if(found)break;
    }
  }
  causes.sort((a,b)=>b.kept.length-a.kept.length||Number(b.id==='Mn')-Number(a.id==='Mn'));
  return {kind:'chem',causes};
}
function compare19(v,band,q,burn,allowed,plain=false,caps={}){
  const pool=pool18(v.profile),validCaps=plain?{}:caps;
  check(Array.isArray(allowed)&&allowed.every(c=>pool.some(a=>c===a.code)),'Проверьте набор материалов.');
  const rows=pool.filter(a=>allowed.includes(a.code));
  for(const a of rows){
    const cap=validCaps[a.code];
    if(cap!=null&&cap!=='')check(K.pct(cap,0,limit),'Проверьте запас в кг для «'+a.name+'».');
  }
  return [0,1,2].map(mode=>{
    const low=mode===1,selected=a=>mode!==2||!return19(a),trace={};
    const codes=rows.filter(selected).map(a=>a.code);
    const run=(list,record)=>mix18(v,band,q,burn,list,plain,validCaps,low,record,mode===2);
    const mix=run(codes,trace);
    const item={mode,mix,issue:null,offers:[],codes};
    if(!mix.error)return item;
    item.issue=issue19(trace,low);
    if(!codes.length){
      if(mode===2&&allowed.length)mix.error='В выборе только возврат. Отметьте первичное сырьё или сортированный лом.';
      return item;
    }
    if(!item.issue)return item;
    // Проверить эффект добавления, не меняя склад, состав или ограничения.
    const options=pool.filter(a=>selected(a)&&!codes.includes(a.code)&&
      (validCaps[a.code]==null||validCaps[a.code]===''||K.pct(validCaps[a.code],.000001,limit)));
    const attempt=extra=>{
      const add=extra.map(x=>x.code);
      const m=run([...codes,...add]);
      if(m.error||!add.every(c=>m.used.some(r=>r.a.code===c)))return;
      let focus=item.issue.causes?.[0];
      const row=focus?m.controls.find(c=>c.id===focus.id):null;
      const fields=extra.map(a=>({code:a.code,name:a.name,source:a.std,input:focus?a.values[focus.id]:null}));
      const quality=Math.max(...m.controls.filter(c=>c.target).map(c=>{
        const [lo,hi]=c.target,mid=(lo+hi)/2;
        return Math.max(mid-c.range[0],c.range[1]-mid)*2/(hi-lo);
      }));
      item.offers.push({fields,quality,risk:m.risk,focus:focus?.id,range:row?.range});
    };
    for(const x of options)attempt([x]);
    if(!item.offers.length&&options.length<=18){
      for(let i=0;i<options.length;i++)for(const x of options.slice(i+1))attempt([options[i],x]);
    }
    item.offers.sort((a,b)=>a.quality-b.quality);
    item.offers=item.offers.slice(0,3);
    return item;
  });
}



// Отдельный расчёт для справочного подбора ВЧ. Переменные — доли
// поступлений в жидкую ванну до ковша. Угар твёрдых добавок не дублируется.
const alloys20={
 m7:{name:'ФСМг7',si:[45,55],mg:[6.5,8.5],origin:'ТУ 14-5-134-86'},
 m9:{name:'ФСМг9',si:[50,60],mg:[8.5,10.5],origin:'ТУ 14-5-134-86'},
 ba:{name:'ФС65Ба17',si:[55,60],ba:[15,19],mn:.3,origin:'ТУ 08 2300–006-31178039-2010'},
 fs:{name:'ФС75',si:[74,80],mn:.4,origin:'ГОСТ 1415-93'}
};
const carbon20='desulco9012';
const active20=['C','Mn','Si'];
const span20=x=>[Math.min(...x),Math.max(...x)];
const one20=(x,label,defaultValue)=>{
  if(x==null||x==='')return defaultValue;
  check(K.pct(x),label+' — укажите от 0 до 100 % или очистите поле.');
  return [K.n(x)/100,K.n(x)/100];
};
function sources20(v,band,o){
  const y=1-K.n(o.burn)/100;
  const common=pool18(v.profile).filter(a=>a.group==='steel'||a.group==='pig'||(o.recycle&&a.code==='metal-'+v.profile+'-'+band.key));
  const e=(a,id)=>{const c=chemistry(a.values[id],'',id);return [c.lo,c.hi];};
  const rows=common.map(a=>({code:a.code,name:a.name,kind:a.group,origin:a.std,y:[y,y],chem:Object.fromEntries(active20.map(id=>[id,e(a,id)]))}));
  const sic=one20(o.fsi,'Усвоение Si в печи',v.guide.iron==='after'?[.90,.95]:v.guide.iron==='before'?[.8,.85]:null);
  for(const code of ['ФС75','ФС65']){
    const a=F.catalog.get(code),si=e(a,'Si').map(x=>x/100);
    if(!sic||!sic[1])continue;
    // В FeSi учитывается потеря неусвоенного кремния. Остальная масса
    // условно остаётся в металле. Отношение Si к выходу монотонно.
    const retained=(s,k)=>1-s*(1-k),f=(s,k)=>100*s*k/retained(s,k);
    const range=[retained(si[1],sic[0]),retained(si[0],sic[1])];
    const impurity=id=>[0,e(a,id)[1]/range[0]];
    rows.push({code,name:a.name,kind:'si',origin:a.std,si:e(a,'Si'),eta:sic,y:range,
      chem:{C:impurity('C'),Mn:impurity('Mn'),Si:[f(si[0],sic[0]),f(si[1],sic[1])]}});
  }
  const cc=one20(o.carbon,'Усвоение углерода',[.8,.85]);
  // Вклад графитированного кокса в массу — только усвоенный углерод.
  if(cc[1])rows.push({code:carbon20,name:'Desulco 9012',kind:'c',origin:'Superior Graphite',eta:cc,
    y:[.997*cc[0],cc[1]],chem:{C:[100,100],Mn:[0,0],Si:[0,0]}});
  return rows.map(r=>({...r,family:r.kind==='ductile'?'recycle':r.code}));
}
function ladle20(o,mgCode){
  const mg=alloys20[mgCode],ino=alloys20[o.ino];
  const kg=K.n(o.goal),after=o.side==='after',ba=o.ino==='ba';
  const rates=cases18[ba?'sandBa':'sandSi'].rows;
  const stages=rates.map((r,j)=>{
    const material=[mg,ino,{name:'Металлический пригруз',si:[0,0]}][j];
    const eta=j===2?[0,0]:one20(j?o.siIn:o.siMg,'Усвоение Si в ковше',[0,1]);
    const U=material.si.map(x=>x/100);
    const g=[U[0]*eta[0],1-U[0]*(1-eta[1])];
    const dose=[r[1],r[2]];
    const set=o[['mgRate','inRate','coverRate'][j]];
    if(set!=null&&set!==''){
      check(K.pct(set,.000001,999),'Проверьте расход в кг/т. Нужна положительная величина меньше 1 000.');
      dose.fill(K.n(set));
    }
    return {name:material.name,k:r[3],dose,g,eta,material,si:[U[0]*eta[0],U[1]*eta[1]]};
  });
  // Во всех расчётах один и тот же расход на кг ванны. Перебор вершин
  // даёт экстремумы дробно-линейных величин с положительным знаменателем.
  const ends=[];
  for(let mask=0;mask<8;mask++){
    const d=stages.map((p,j)=>p.dose[(mask>>j)&1]/1000);
    const dot=f=>sum(stages.map((p,j)=>d[j]*f(p,j)));
    const gains=[0,1].map(k=>dot(p=>p.g[k]));
    const loSi=dot(p=>p.si[0]),hiSi=dot(p=>p.si[1]);
    const hiMn=dot(p=>(p.material.mn||0)/100);
    const bound=(id,k)=>{
      const si=id==='Si';
      // Верх Si требует сохранить массу самого Si. Для Mn даём
      // внешнюю границу с поправкой на перенос самого элемента.
      const inc=si?(k?hiSi:loSi):(k&&id==='Mn'?hiMn:0);
      const gain=k?(si?hiSi:gains[0]+inc):gains[1];
      return {factor:1/(1+gain),offset:100*inc/(1+gain)};
    };
    const transforms=Object.fromEntries(active20.map(id=>[id,[bound(id,0),bound(id,1)]]));
    for(let k=0;k<2;k++){
      const bath=after?kg/(1+gains[k]):kg;
      const weights=d.map(q=>bath*q),add=sum(weights),end=bath*(1+gains[k]);
      ends.push({bath,weights,end,add,transforms,gain:end-bath,loss:bath+add-end});
    }
  }
  const range=f=>span20(ends.map(f));
  stages.forEach((p,j)=>{p.kg=range(u=>u.weights[j]);});
  const transforms=Object.fromEntries(active20.map(id=>[id,[0,1].map(j=>{
    const items=ends.filter((r,k)=>k%2===0).map(x=>x.transforms[id][j]);
    return items.filter((x,k)=>items.findIndex(t=>x.factor===t.factor&&x.offset===t.offset)===k);
  })]));
  return {stages,mgCode,mg,ino,ends,transforms,bath:range(u=>u.bath),added:range(u=>u.add),end:range(u=>u.end),
    mgInput:stages[0].kg.map((x,j)=>x*mg.mg[j]/100)};
}
function optimize20(rows,lad,limits,o,relax=false){
  if(!rows.length)return null;
  const n=rows.length,Ks=active20.length,cons=[];
  const push=(a,b)=>cons.push({a,b});
  const row=(arr,i=-1,x=0)=>arr.concat(Array.from({length:Ks},(_,j)=>j===i?x:0));
  push(row(rows.map(()=>1)),1);push(row(rows.map(()=>-1)),-1);
  rows.forEach((r,j)=>{
    const k=o.caps?.[r.family];
    if(k!=null&&k!=='')push(row(rows.map((_,p)=>Number(j===p))),K.n(k)*r.y[0]/lad.bath[1]);
  });
  for(const [i,id] of active20.entries()){
    const [l,h]=limits[id],mid=(l+h)/2,half=(h-l)/2;
    const frames=lad.transforms[id];
    // Минимизируем сумму наибольших отклонений по каждому элементу
    // в единицах половины интервала. Дозы в ковше зависят от массы ванны.
    for(let j=0;j<2;j++){
      const sign=j?1:-1;
      for(const t of frames[j]){
        push(row(rows.map(r=>sign*t.factor*r.chem[id][j]),i,-half),sign*(mid-t.offset));
      }
    }
    // Исключаем отсутствие пересечения даже по оптимистичной оценке.
    if(!relax){
      const minPossible=Math.min(...frames[1].map(t=>(l-t.offset)/t.factor));
      const maxPossible=Math.max(...frames[0].map(t=>(h-t.offset)/t.factor));
      push(row(rows.map(r=>-r.chem[id][1])),-minPossible);
      push(row(rows.map(r=>r.chem[id][0])),maxPossible);
    }
  }
  const solution=S.linear(cons,rows.map(()=>0).concat(active20.map(()=>1)));
  if(!solution)return null;
  const use=rows.map((r,i)=>({...r,x:solution.x[i]})).filter(r=>r.x>1e-10);
  const total=sum(use.map(r=>r.x));
  check(Math.abs(total-1)<1e-6,'Ошибка баланса долей.');
  for(const r of use){
    r.x/=total;
    r.kg=lad.bath.map((b,i)=>b*r.x/r.y[1-i]);
    const k=o.caps?.[r.family];
    if(k!=null&&k!=='')check(r.kg[1]<=K.n(k)+1e-5,'Превышен запас '+r.name+'.');
  }
  const controls=active20.map(id=>{
    const target=limits[id];
    const before=[0,1].map(i=>sum(use.map(r=>r.x*r.chem[id][i])));
    const after=[0,1].map(j=>span20(lad.transforms[id][j].map(t=>t.factor*before[j]+t.offset))[j]);
    const state=after[1]<target[0]-1e-7?'low':after[0]>target[1]+1e-7?'high':
      after[0]<target[0]-1e-7||after[1]>target[1]+1e-7?'risk':'ok';
    return {id,target,before,after,state};
  });
  const gross=lad.bath.map((b,j)=>b*sum(use.map(r=>r.x/r.y[1-j])));
  const bound=[];
  for(const end of lad.ends)for(const z of [0,1]){
    const weights=use.map(r=>end.bath*r.x/r.y[z]);
    const charge=sum(weights),loss=charge+end.add-end.end;
    check(loss>=-1e-6,'Не удалось согласовать потери металла.');
    bound.push({...end,weightsF:weights,charge,lossTotal:Math.max(0,loss)});
  }
  bound.sort((a,b)=>a.charge-b.charge||a.add-b.add);
  const critical=controls.filter(c=>c.state==='low'||c.state==='high').length;
  return {use,controls,lad,gross,critical,score:solution.score,loss:span20(bound.map(t=>t.lossTotal)),cases:[bound[0],bound.at(-1)]};
}


function quick20(v,settings={}){
  const o={goal:v.target,side:'after',mg:'auto',ino:'ba',recycle:false,caps:{},excluded:[],...settings};
  const g=G.catalog.get(v.profile);
  check(g?.group==='ductile'&&v.process==='clean'&&v.mode==='plan'&&!v.demo&&v.policy==='guide','Для подбора ВЧ нужна новая плавка без остатка со справочными коэффициентами.');
  check(['after','before'].includes(o.side)&&K.pct(o.goal,.001,limit),'Укажите массу от 0,001 до 1 000 000 кг и этап обработки.');
  check(K.pct(o.burn,0,99.999),'Укажите угар основной шихты от 0 до 99,999 %.');
  check(['auto','m7','m9'].includes(o.mg)&&['ba','fs'].includes(o.ino),'Проверьте марку модификатора.');
  const bands=gradeBands16(v);
  const selected=o.fixed?bands.filter(b=>b.key===o.fixed):bands;
  check(selected.length,'Для этой марки нет данных в выбранном диапазоне толщины стенки.');
  const options=(o.mg==='auto'?['m7','m9']:[o.mg]).map(code=>ladle20(o,code));
  const names=new Map();
  const results=selected.map(b=>{
    const limits=Object.fromEntries(G.resolve(v.profile,b.key,true).limits.map(e=>[e.id,[e.lo?K.n(e.lo):0,K.n(e.hi)]]));
    const all=sources20(v,b,o);
    for(const a of all)names.set(a.family,a.kind==='ductile'?'Возврат своей марки и группы':a.name);
    const eligible=all.filter(a=>!o.excluded.includes(a.family));
    const rows=eligible.filter(a=>{
      const stock=o.caps[a.family];
      if(stock==null||stock==='')return true;
      check(K.pct(stock,0,limit),'Проверьте запас в кг для «'+a.name+'».');
      return K.n(stock)>0;
    });
    const search=(materials,relax=false)=>{
      const out=[];
      if(!materials.some(r=>['steel','pig','ductile'].includes(r.kind)))return null;
      for(const lad of options){
        // Один вид ферросилиция в печи. Варианты с обеими марками
        // сравниваются раздельно, одновременный расход не навязывается.
        const fs=materials.filter(x=>x.kind==='si');
        for(const f of fs.length?fs:[null]){
          const m=optimize20(materials.filter(r=>r.kind!=='si'||r===f),lad,limits,o,relax);
          if(m)out.push(m);
        }
      }
      return out.sort((a,b)=>a.critical-b.critical||((Math.abs(a.score-b.score)<1e-7)?a.use.length-b.use.length||a.gross[1]-b.gross[1]:a.score-b.score))[0]||null;
    };
    const trial=search(rows);
    const best=trial||search(rows,true);
    const error=!best?'Недостаточно основного сырья или запаса на верхнюю границу. Проверьте доступные материалы и остатки.':
      best.gross[1]>limit||best.lad.end[1]>limit?'Расчётная масса превышает 1 000 000 кг. Уточните заказ и потери.':'';
    const base={key:b.key,label:b.label,limits,error};
    if(error)return base;
    return {...base,...best,rejected:!trial||!!best.critical,alternatives:()=>{
      const choices=[];
      for(const src of best.use){
        const alt=search(rows.filter(x=>x.family!==src.family));
        const valid=alt&&!alt.critical&&alt.gross[1]<=limit;
        choices.push({remove:src,alt:valid?alt:null});
      }
      return choices;
    }};
  });
  return {o,results,names:[...names].map(([code,name])=>({code,name})),count:names.size};
}


// Проверка одной неизменной завалки. После подготовки задания подбор не вызывается.
const input21=x=>String(+x.toFixed(6)).replace('.',',');
const copy21=x=>[x,x,x];
function job21(b,o,cap,selection31=false){
  check(b?.use?.length&&(selection31||!b.error&&!b.rejected),'Сначала выберите подходящий вариант шихты.');
  const j={quick:true,rows:[],fields:[],target:K.n(o.goal),before:o.side==='before',base:0,cap:K.n(cap)||0,
    ids:['C','Mn','Si'],limits:b.limits,wall:b.label,original:o.recycle,stocks:o.caps||{}};
  const field=(key,label,vals,section='Печь',optional=false)=>j.fields.push({key,label,vals,section,optional});
  const burn=K.n(o.burn);
  field('burn','Угар основы',[input21(burn),input21(burn),input21(o.own?burn:2)]);
  const order={pig:0,ductile:1,steel:2,c:3,si:4};
  for(const [i,r] of b.use.map((r,i)=>[i,r]).sort((a,b)=>order[a[1].kind]-order[b[1].kind])){
    const row={name:r.name,kind:r.kind,code:r.code,stock:o.caps?.[r.family],masses:selection31?['','']:b.cases.map(q=>input21(q.weightsF[i]))};
    if(r.kind==='c'||r.kind==='si'){
      const lo=input21(r.eta[0]*100),hi=input21(r.eta[1]*100);
      if(r.kind==='c'){
        row.chem={C:[99.7,100]};
        field('carbon','Усвоение C из кокса',[hi,lo,lo]);
      }else{
        const given=F.catalog.get(r.code).values;
        row.chem={Si:r.si,C:[0,chemistry(given.C,'','C').hi],Mn:[0,chemistry(given.Mn,'','Mn').hi]};
        field('fsi','Усвоение Si из '+r.code,[hi,hi,lo]);
      }
    }else row.chem=r.chem;
    j.rows.push(row);
  }
  b.lad.stages.forEach((p,i)=>{
    const cover=p.k==='cover',key='l'+i;
    const row={key,name:p.name,kind:'ladle',pan:true,masses:selection31?['','']:b.cases.map(q=>input21(q.weights[i])),
      chem:cover?{}:{Si:p.material.si},mn:(p.material.mn||0)/100,cover,rate:p.dose};
    if(row.mn)row.chem.Mn=[0,p.material.mn];
    if(p.name==='ФС75')row.chem.C=[0,chemistry(F.catalog.get('ФС75').values.C,'','C').hi];
    j.rows.push(row);
    if(!cover)field(key+'si','Усвоение Si из '+p.name,copy21(p.eta[0]===p.eta[1]?input21(p.eta[0]*100):''),'Ковш',true);
    field(key+'y',cover?'Выход пригруза':'Выход '+p.name,copy21(''),'Ковш',true);
  });
  return j;
}
function jobDetail21(r,all31=false){
  check(r?.ok&&(all31||r.used?.some(x=>x.x>0)),'Сначала рассчитайте партию.');
  const j={quick:false,ti5:!!r.selection?.ti5,rows:[],fields:[],base:r.base,cap:r.cap||0,panCap:r.after?.spec?.cap,
    init:{},pooled:r.pooled,ids:r.analysis.map(e=>e.id),limits:{},before:!!r.after?.before,
    target:r.after?.goal??(r.plan?(r.requested||r.target):r.liquid),trim:!r.plan,step:r.step,demo:r.demo};
  for(const e of r.analysis){
    j.init[e.id]=e.initial||0;
    j.limits[e.id]=e.id==='Si'&&r.after?[r.after.low,r.after.high]:[e.lo,e.hi];
  }
  const field=(key,label,value,section='Печь',optional=false)=>j.fields.push({key,label,vals:copy21(value),section,optional});
  const used=all31?r.used:r.used.filter(row=>row.x>1e-10);
  // Общие потери относятся к загрузке целиком. Индивидуальный выход
  // у позиции сводного расчёта отсутствует и не восстанавливается.
  const same=r.pooled;
  if(same)field('burn','Угар всей шихты',all31?input21(100*(1-r.used[0].y)):input21(100*r.loss/r.gross));
  used.forEach((a,i)=>{
    const key='r'+i,lossKey=same?'burn':key+'b',chem={},rec={};
    if(!same)field(lossKey,'Угар · '+a.name,input21(100*(1-a.y)));
    a.chem.forEach((v,k)=>{
      const id=j.ids[k];
      chem[id]=[v.lo,v.hi];
      if(v.hi>0){
        rec[id]=key+'e'+k;
        field(rec[id],a.name+' · '+id,v.inherited?'':input21(v.rec*100),'Усвоение по партиям',true);
      }
    });
    j.rows.push({kind:'lot',name:a.name,key,lossKey,price:a.price==null?'':input21(a.price),stock:input21(a.stock),min:a.min,masses:[input21(a.x)],chem,rec});
  });
  (r.after?.lines||[]).forEach((p,i)=>{
    const key='l'+i,name=p.label||p.title||'Добавка '+(i+1);
    j.rows.push({kind:'ladle',pan:true,key,name,chem:{Si:[p.contentLo??p.content,p.content]},mn:0,masses:[input21(p.x)]});
    field(key+'si','Усвоение Si из '+name,input21(p.siRec),'Ковш',true);
    field(key+'y','Выход '+name,input21(p.y),'Ковш',true);
  });
  return j;
}
// Для каждой позиции известны совместимые пары «масса расплава — масса элемента».
// Край отношения сумм найден по нулю суммы минимумов или максимумов (E − xM).
// Общая доля всех ковшевых материалов, перешедшая в массу металла.
// Пустые поля сохраняют исходную область. Никакого среднего по умолчанию.
const blank24=()=>({how24:'',min24:'',max24:'',pre24:'',post24:'',dose24:'',err24:'',same24:''});
function joint24(d){
  if(!d.how24)return null;
  const n=k=>K.n(d[k]);
  const validate=(k,l,h,msg)=>{
    check(typeof d[k]==='string'&&d[k].trim()!==''&&K.pct(d[k],l,h),msg);
    return n(k);
  };
  if(d.how24==='band'){
    const lo=validate('min24',0,100,'Укажите нижнюю границу выхода от 0 до 100 %.');
    const hi=validate('max24',0,100,'Укажите верхнюю границу выхода от 0 до 100 %.');
    check(lo<=hi,'Нижняя граница больше верхней. Проверьте обе границы.');
    return [lo/100,hi/100];
  }
  check(d.how24==='scales','Проверьте способ оценки выхода добавок в ковше.');
  const a=validate('pre24',.000001,limit,'Введите массу металла до обработки без тары, кг.');
  const b=validate('post24',.000001,limit,'Введите массу металла после обработки без тары, кг.');
  const dose=validate('dose24',.000001,limit,'Укажите общую массу введённых добавок с пригрузом, кг.');
  const error=validate('err24',0,limit,'Укажите предел погрешности разности масс в килограммах. При нулевом значении погрешность не учитывается.');
  const gain=b-a;
  check(gain>=-1e-9&&gain<=dose+1e-9,'Прирост должен быть от нуля до массы добавок. Проверьте тару, потери и другие поступления металла.');
  check(d.same24==='1','Подтвердите сопоставимость контрольной плавки и учёт посторонних изменений массы.');
  return [Math.min(1,Math.max(0,(gain-error)/dose)),Math.max(0,Math.min(1,(gain+error)/dose))];
}
// Нижняя или верхняя граница выпуклой оболочки пар (масса, масса элемента).
function hull24(raw,h){
  const sign=h?-1:1;
  const pts=raw.sort((a,b)=>a[0]-b[0]||sign*(a[1]-b[1])),r=[];
  for(const c of pts){
    if(r.length&&c[0]===r[r.length-1][0])continue;
    while(r.length>=2){
      const a=r[r.length-2],b=r[r.length-1];
      if(sign*((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]))>0)break;
      r.pop();
    }
    r.push(c);
  }
  return r;
}
function curve24(pan,gain,id,h){
  let pts=[[0,0]];
  for(const part of pan){
    const row=hull24(part.points.map(o=>[o.w,o[id]?.[h]||0]),h);
    pts=hull24(pts.flatMap(([m,e])=>row.map(([w,q])=>[m+w,e+q])),h);
  }
  const [lo,hi]=gain;
  const read=x=>{
    const i=pts.findIndex(t=>t[0]>=x);
    if(i<0)return pts[pts.length-1][1];
    if(i===0)return pts[0][1];
    const a=pts[i-1],b=pts[i];
    return a[1]+(x-a[0])/(b[0]-a[0])*(b[1]-a[1]);
  };
  const clip=[[lo,read(lo)],...pts.filter(([m])=>m>lo&&m<hi),[hi,read(hi)]];
  return {points:clip.map(([w,z])=>({w,[id]:[z,z]}))};
}
function parts24(parts,gain,id,h){
  if(!gain)return parts;
  const pre=parts.filter(t=>!t.pan),pan=parts.filter(t=>t.pan);
  return pre.concat(curve24(pan,gain,id,h));
}

function fraction21(parts,id,side){
  const rows=parts.map(p=>p.points.map(v=>[v.w,v[id]?.[side]||0]));
  let a=0,b=1;
  for(let k=0;k<52;k++){
    const x=(a+b)/2;
    let diff=0;
    for(const options of rows){
      let best=side?-Infinity:Infinity;
      for(const [m,e] of options)best=side?Math.max(best,e-x*m):Math.min(best,e-x*m);
      diff+=best;
    }
    if(diff>0)a=x;else b=x;
  }
  return (a+b)*50;
}
function fixed21(j,weights,p,assays={},unit31=false){
  const field=(key,message)=>{const e=Error(message);e.control=key;throw e;};
  const missing=x=>x===undefined||x===null||String(x).trim()==='';
  const value=(s,k,min,max,msg)=>{
    if(missing(s)||!K.pct(s,min,max))field(k,msg);
    return K.n(s);
  };
  const pct=(key,optional=false,burn=false)=>{
    if(optional&&missing(p[key]))return null;
    return value(p[key],key,0,burn?99.999999:100,burn?'Угар должен быть от 0 до значения меньше 100 %.':'Укажите процент от 0 до 100.')/100;
  };
  check(Array.isArray(weights)&&weights.length===j.rows.length,'Проверьте количество навесок.');
  const parts=[],warnings=[];
  let gainMax=0,lossMax=0,ySum=0,burnSum=0,bulk=0;
  if(j.base){
    const v={w:j.base};
    for(const id of j.ids)v[id]=[0,1].map(()=>j.base*j.init[id]/100);
    parts.push({points:[v],base:true});
  }
  const kg=unit31==='check'?weights:weights.map((q,i)=>value(q,'w'+i,0,limit,'Укажите массу «'+j.rows[i].name+'» от 0 до 1 000 000 кг.'));
  const furnace=sum(kg.filter((_,i)=>!j.rows[i].pan)),ladle=sum(kg.filter((_,i)=>j.rows[i].pan));
  check(furnace+j.base>0&&furnace<=limit&&ladle<=limit,'Проверьте массу загрузки. В печи должен быть металл. Лимит каждого этапа — 1 000 000 кг.');
  for(const def of j.fields)pct(def.key,!!def.optional,def.key==='burn'||/^r\d+b$/.test(def.key));
  for(const [i,row] of j.rows.entries()){
    const mass=kg[i],chem={},points=[],nm=row.name;
    if(!missing(row.stock)&&mass>K.n(row.stock)+.00000051)warnings.push(nm+' — не хватает запаса.');
    if(row.min&&mass+1e-7<row.min)warnings.push(nm+' — ниже обязательной массы.');
    if(!mass)continue;
    if(j.step&&!row.pan&&Math.abs(mass-Math.round(mass/j.step)*j.step)>1e-7)warnings.push(nm+' — проверьте шаг весов.');
    for(const [id,bounds] of Object.entries(row.chem)){
      const name='a'+i+id,manual=assays[name];
      const t=missing(manual)?null:value(manual,name,bounds[0],bounds[1],nm+' · '+id+' — укажите от '+fmt(bounds[0],6)+' до '+fmt(bounds[1],6)+' % или очистите поле.');
      chem[id]=(t===null?bounds:[t,t]).map(x=>x/100);
    }
    function add(y,content){
      check(y>=-1e-9&&y<=1+1e-9,'Ошибка выхода по массе.');
      const o={w:y*mass};
      for(const [id,values] of Object.entries(content))o[id]=values.map(x=>mass*x);
      points.push(o);
    }
    if(row.pan){
      const y=pct(row.key+'y',true);
      if(row.cover){
        for(const a of y==null?[0,1]:[y])add(a,{});
      }else{
        const u=pct(row.key+'si',true);
        if(u!=null&&y!=null&&(y+1e-10<chem.Si[1]*u||1-y+1e-10<chem.Si[1]*(1-u)))
          field(row.key+'y',nm+' — выход по массе несовместим с усвоением Si. Проверьте оба процента или уточните состав.');
        for(const s of chem.Si){
          const lo=u!=null?s*u:y==null?0:Math.max(0,y-(1-s));
          const hi=u!=null?s*u:y==null?s:Math.min(s,y);
          for(const si of [lo,hi]){
            // Из остальной части сплава массой 1 − s в расплав поступает z.
            // Известную примесь нельзя потерять сверх оставшихся потерь.
            const other=new Set(y==null?[0,1-s]:[Math.max(0,y-si)]);
            if(y==null)for(const id of ['Mn','C'])if(chem[id]){
              other.add(chem[id][1]);other.add(1-s-chem[id][0]);
            }
            for(const z of other){
              const comp={Si:[si,si]};
              for(const id of ['Mn','C'])if(chem[id]){
                const [a,b]=chem[id];
                comp[id]=[Math.max(0,a-(1-s-z)),Math.min(z,b)];
              }
              add(y??si+z,comp);
            }
          }
        }
      }
    }else if(row.kind==='lot'){
      const y=1-pct(row.lossKey,false,true),ct={};
      const qs=j.ids.map(id=>{
        const rec=(row.rec[id]?pct(row.rec[id],true):null)??y;
        ct[id]=chem[id].map(t=>t*rec);
        return {lo:100*chem[id][0],hi:100*chem[id][1],rec};
      });
      const mx=F.maximum(qs,a=>a.rec)/100,drop=F.maximum(qs,a=>1-a.rec)/100;
      if(!j.pooled&&(mx>y+1e-10||drop>1-y+1e-10))field(row.lossKey,nm+' — угар и усвоение элементов нарушают баланс массы.');
      gainMax+=mass*mx;lossMax+=mass*drop;ySum+=mass*y;burnSum+=mass*(1-y);
      add(y,ct);
    }else if(row.kind==='c'){
      const u=pct('carbon');
      for(const c of chem.C)add(c*u,{C:[c*u,c*u]});
    }else if(row.kind==='si'){
      const u=pct('fsi');
      for(const s of chem.Si)add(1-s*(1-u),{Si:[s*u,s*u],C:chem.C,Mn:chem.Mn});
    }else{
      const y=1-pct('burn',false,true);
      bulk+=mass;add(y,Object.fromEntries(j.ids.map(id=>[id,chem[id].map(t=>y*t)])));
    }
    parts.push({points,pan:!!row.pan,i});
  }
  if(unit31===true)return parts;
  check(!j.quick||bulk>0,'Оставьте в печи лом, чушковый чугун или разрешённый возврат.');
  check(!j.pooled||(gainMax<=ySum+1e-7&&lossMax<=burnSum+1e-7),'Угар и усвоение несовместимы по балансу всей шихты. Проверьте проценты.');
  const total=list=>[0,1].map(h=>sum(list.map(g=>span20(g.points.map(z=>z.w))[h])));
  const pre=parts.filter(r=>!r.pan),bath=total(pre),rawGain=total(parts.filter(r=>r.pan));
  const gain=rawGain.slice(),joint=p.joint24;
  if(joint){
    check(ladle>0,'Для общего выхода укажите положительную массу материалов в ковше или снимите ограничение.');
    gain[0]=Math.max(gain[0],ladle*joint[0]);
    gain[1]=Math.min(gain[1],ladle*joint[1]);
    check(gain[0]<=gain[1]+1e-9,'Общий выход не согласуется с данными по материалам. Проверьте границы, выход и усвоение кремния.');
    gain[0]=Math.min(gain[0],gain[1]);
  }
  const limited=joint&&(gain[0]>rawGain[0]||gain[1]<rawGain[1])?gain:null;
  const end=limited?bath.map((x,i)=>x+gain[i]):total(parts);
  check(bath[0]>=.000001&&end[1]<=limit+.000001,'Полученная масса вне диапазона 0,000001–1 000 000 кг.');
  const loss=[1,0].map(i=>Math.max(0,j.base+furnace+ladle-end[i]));
  const delta=(j.before?bath:end).map(t=>t-j.target);
  if(j.cap&&bath[1]>j.cap+1e-7)warnings.push('Возможно превышение вместимости печи.');
  if(j.panCap&&end[1]>j.panCap+1e-7)warnings.push('Возможно превышение вместимости ковша.');
  const after={},before={},state={};
  for(const id of j.ids){
    before[id]=[0,1].map(k=>fraction21(pre,id,k));
    after[id]=ladle>1e-10?[0,1].map(k=>fraction21(parts24(parts,limited,id,k),id,k)):before[id];
    const [l,r]=after[id],[a,b]=j.limits[id];
    state[id]=l>b+1e-8?'high':r<a-1e-8?'low':l<a-1e-8||r>b+1e-8?'risk':'ok';
  }
  if(j.ti5&&after.Ti[0]+1e-8<5*after.C[1]){
    state.Ti=after.Ti[1]<5*after.C[0]-1e-8?'low':'risk';
    warnings.push('Проверьте соотношение титана и углерода. Требуется Ti ≥ 5 × C.');
  }
  const doses=j.rows.map((r,i)=>r.pan?[1,0].map(h=>1000*kg[i]/bath[h]):null);
  const out=j.rows.filter((r,i)=>r.rate&&(doses[i][0]<r.rate[0]-1e-5||doses[i][1]>r.rate[1]+1e-5));
  if(out.length)warnings.push('Расход в кг/т может выйти за исходные границы. Проверьте '+out.map(x=>x.cover?'металлический пригруз':x.name).join(', ')+'.');
  return {kg,furnace,ladle,bath,gain,end,loss,delta,before,after,state,warnings,doses,parts,rawGain,limited};
}

// Один набор взвешиваний для расчёта, сравнения и фактической пробы.
function fields22(j){
  const d={...blank24(),mode:'',fact:'',step:j.step?input21(j.step):'',panStep:'',heat:'',lab:'',mass:'',case:'1',round:'',stepLab:'',cost:'',wallOK:''};
  j.rows.forEach((r,i)=>{
    d['w'+i]=r.masses[0];d['price'+i]=r.price??'';
    for(const id of Object.keys(r.chem))d['a'+i+id]='';
  });
  for(const def of j.fields){
    const v=def.vals.slice();
    if(j.quick&&def.key==='burn'&&!j.own)v.splice(0,3,'1','1,5','2');
    if(j.quick&&['carbon','fsi'].includes(def.key))v[1]=input21((K.n(v[0])+K.n(v[2]))/2);
    v.forEach((s,i)=>{d[i+'_'+def.key]=s;});
  }
  for(const id of j.ids)d['lab'+id]='';
  for(let i=0;i<3;i++){
    const k='u'+i;
    for(const key of ['name','y','stock','price','from'])d[k+key]='';
    for(const id of j.ids)d[k+id]=d[k+'r'+id]='';
  }
  return d;
}
const weights22=(j,d)=>j.rows.map((_,i)=>d['w'+i]);
const params22=(j,d,n)=>Object.fromEntries(j.fields.map(t=>[t.key,d[(t.section==='Ковш'&&!d.mode?1:n)+'_'+t.key]]));
function forecast22(j,d){
  for(const key of ['step','panStep'])check(!d[key]||K.pct(d[key],.000001,limit),'Укажите положительный шаг весов в кг, до шести знаков после запятой.');
  const joint=joint24(d),w=weights22(j,d),ps=[0,1,2].map(i=>params22(j,d,i));
  if(joint)for(const p of ps)p.joint24=joint;
  const out=ps.map((p,i)=>{
    try{
      const run=fixed21({...j,step:K.n(d.step)||0},w,p,d);
      const step=K.n(d.panStep);
      if(step)for(const [n,r] of j.rows.entries())if(r.pan&&Math.abs(run.kg[n]-step*Math.round(run.kg[n]/step))>1e-7)run.warnings.push(r.name+' — проверьте шаг весов ковша.');
      return run;
    }
    catch(e){if(joint&&!e.control)e.message='Сценарий '+['А','Б','В'][i]+'. '+e.message;
      if(e.control&&Object.hasOwn(p,e.control))e.control=(j.fields.find(t=>t.key===e.control).section==='Ковш'&&!d.mode?1:i)+'_'+e.control;throw e;}
  });
  const cost=prices22(j,d,out[1].kg);
  const moves=[];
  for(const {key,label} of j.fields){
    if(ps.every(p=>p[key]===ps[1][key]))continue;
    const diff=[0,2].map(i=>{
      try{
        const x=fixed21(j,w,{...ps[1],[key]:ps[i][key]},d);
        return {mass:x.delta.map((v,h)=>v-out[1].delta[h]),chem:Object.fromEntries(j.ids.map(id=>[id,x.after[id].map((v,h)=>v-out[1].after[id][h])]))};
      }catch{return null;}
    });
    moves.push({key,label,diff,impact:Math.max(...diff.flatMap(x=>x?x.mass.map(Math.abs):[0]))});
  }
  moves.sort((a,b)=>b.impact-a.impact);
  return {w,ps,out,cost,moves,joint};
}
function prices22(j,d,kg){
  let cost=0,unknown=0;
  for(const [i,x] of kg.entries()){
    if(!x)continue;
    const v=d['price'+i];
    if(!v){unknown++;continue;}
    check(K.pct(v,0,999999999),'Проверьте цену за килограмм для «'+j.rows[i].name+'».');
    cost+=x*K.n(v);
  }
  return {cost,unknown};
}
// При постоянных выходах каждой позиции обе границы массы пропорциональны навеске.
// Фактические навески, исходный металл и проба при поиске не меняются.
function change22(j,d,t,kind){
  check(!d.fact&&!d.mass&&!j.ids.some(id=>d['lab'+id]),'Фактическая загрузка или проба уже указана. Изменять план в этом режиме нельзя.');
  check(['economy','protect','round'].includes(kind),'Выберите цель расчёта.');
  const scale=key=>{
    if(!d[key])return 0;
    check(K.pct(d[key],.000001,limit),'Проверьте шаг весов в килограммах.');
    return K.n(d[key]);
  };
  const furnace=scale('step'),pan=scale('panStep'),kg=t.out[1].kg;
  const rises=kind!=='round',baseOnly=kind==='economy';
  const output=q=>j.before?q.bath:q.end;
  const score=values=>baseOnly?values[1]:Math.min(...values);
  const initial=score(t.out.map(q=>output(q)[0]));
  check(rises||furnace||pan,'Укажите шаг весов хотя бы для одного этапа.');
  check(!rises||initial<j.target-1e-7,baseOnly?'Базовый сценарий Б уже покрывает заказ.':'Все три сценария уже покрывают заказ.');
  check(!rises||initial>j.base+1e-10,'Нет выхода от новой загрузки для компенсации.');
  const modes=t.out.map(q=>q.parts.filter(h=>!h.base).map(h=>{
    const span=span20(h.points.map(o=>o.w));
    return {i:h.i,pan:h.pan,lo:span[0]/kg[h.i],hi:span[1]/kg[h.i]};
  }));
  const total=(g,weights,side,include)=>j.base+sum(g.map(r=>include||!r.pan?weights[r.i]*r[side]:0));
  const up=(m,h)=>Math.ceil(m/h-1e-9)*h;
  function simulate(k){
    const weights=j.rows.map((r,i)=>up(kg[i]*k,(r.pan?pan:furnace)||.000001));
    const conflicts=[];
    if(j.quick&&j.rows.some(r=>r.pan&&r.rate)){
      // Один набор навесок ковша. Сверяем границы кг/т для всех ванн,
      // в том числе когда задание по массе относится только к сценарию Б.
      const minBath=Math.min(...modes.map(g=>total(g,weights,'lo',false)));
      const maxBath=Math.max(...modes.map(g=>total(g,weights,'hi',false)));
      const h=pan||.000001;
      for(const [i,r] of j.rows.entries())if(r.pan&&r.rate&&kg[i]>0){
        const low=up(maxBath*r.rate[0]/1000,h);
        const high=Math.floor(minBath*r.rate[1]/1000/h+1e-9)*h;
        if(high+1e-9<low)conflicts.push(r.name);
        weights[i]=Math.max(h,Math.min(high,Math.max(low,weights[i])));
      }
    }
    const floor=t.joint&&!j.before?sum(weights.filter((_,i)=>j.rows[i].pan))*t.joint[0]:0;
    const lows=modes.map(g=>{
      const all=total(g,weights,'lo',!j.before);
      return floor>0?Math.max(all,total(g,weights,'lo',false)+floor):all;
    });
    return {k,weights,conflicts,low:score(lows)};
  }
  let trial;
  if(!rises){
    const weights=j.rows.map((r,i)=>{
      const h=r.pan?pan:furnace;
      return h?Math.round(kg[i]/h)*h:kg[i];
    });
    trial={k:1,weights,conflicts:[]};
  }else{
    // На делениях весов ищем наименьший общий множитель, при котором
    // закрывается выбранная нижняя граница. Загрузка монотонна по k.
    const upper=Math.min(...kg.filter(x=>x>0).map(x=>limit/x));
    let left=1,right=Math.min(upper,Math.max(1,(j.target-j.base)/(initial-j.base)));
    trial=simulate(1);
    if(trial.low<j.target){
      trial=simulate(right);
      while(trial.low<j.target&&right<upper){
        right=Math.min(upper,right*1.25);trial=simulate(right);
      }
      check(trial.low>=j.target,'При такой отдаче металла загрузка выходит за пределы расчёта.');
      for(let n=0;n<60;n++){
        const mid=(left+right)/2;
        if(mid===left||mid===right)break;
        const test=simulate(mid);
        if(test.low>=j.target){trial=test;right=mid;}else left=mid;
      }
    }
  }
  const after={...d};
  trial.weights.forEach((m,i)=>{after['w'+i]=input21(m);});
  const next=forecast22(j,after),issues=[...new Set(next.out.flatMap(q=>q.warnings))];
  const lows=next.out.map(q=>output(q)[0]),min=Math.min(...lows),max=Math.max(...next.out.map(q=>output(q)[1]));
  if(rises&&score(lows)<j.target-1e-7)issues.push('Не удалось перекрыть недобор по выбранному условию.');
  if(trial.conflicts.length)issues.push('Нет общего расхода в заданных пределах для всех трёх сценариев. Проверьте шаг весов и расход '+trial.conflicts.join(', ')+'.');
  return {after,next,issues,min,max,k:trial.k,kind,
    extra:sum(next.out[1].kg)-sum(kg),
    gap:Math.max(0,j.target-min),excess:Math.max(0,max-j.target)};
}

function probe22(j,d){
  const mass=K.n(d.mass),init={};
  check(K.pct(d.mass,.001,limit),'Укажите измеренную массу металла до обработки, кг.');
  const n=Number(d.case);
  check([0,1,2].includes(n),'Выберите сценарий.');
  for(const id of j.ids){
    check(K.pct(d['lab'+id]),'Внесите результат анализа по '+id+' в процентах.');
    init[id]=K.n(d['lab'+id]);
  }
  check(sum(Object.values(init))<=100+1e-9,'Сумма содержаний в пробе больше 100 %. Проверьте единицы.');
  const p=params22(j,d,n),assays={},w=[],rows=[];
  if(d.how24)p.joint24=joint24(d);
  for(const [i,r] of j.rows.entries())if(r.pan){
    for(const id of Object.keys(r.chem))assays['a'+rows.length+id]=d['a'+i+id];
    rows.push(r);w.push(d['w'+i]);
  }
  const tested={...j,quick:false,pooled:false,base:mass,init,rows,fields:j.fields.filter(f=>f.section==='Ковш'),step:0};
  const x=fixed21(tested,w,p,assays);
  const loaded=j.base+sum(j.rows.map((r,i)=>r.pan?0:K.n(d['w'+i])));
  check(mass<=loaded+.000001,'Расплав тяжелее загрузки с учётом остатка. Проверьте массу металла в печи и учтите все поступления.');
  return {x,p,assays,w,tested};
}
// Расчёт доводки до ковша. Линейное условие на каждую границу массовой доли
// учитывает общую массу и совместимые вклады всех ковшевых материалов.
function adjust22(j,d,trial){
  const {tested,w,x,assays}=trial,p={...trial.p},lots=[],y=[],max=[],cost=[];
  check(!j.quick||j.confirmed||d.wallOK,'Для доводки подтвердите группу по толщине стенки отливки согласно чертежу.');
  check(!d.stepLab||K.pct(d.stepLab,.000001,limit),'Проверьте шаг весов доводки в кг.');
  for(let i=0;i<3;i++){
    const k='u'+i,name=d[k+'name'].trim();
    if(!name&&!d[k+'stock']&&!d[k+'y']&&!d[k+'price']&&!j.ids.some(id=>d[k+id]||d[k+'r'+id]))continue;
    check(name,'Укажите название материала '+(i+1)+'.');
    if(d[k+'from']!==''){
      const n=Number(d[k+'from']),r=j.rows[n];
      check(r&&!r.pan&&name===r.name,'Проверьте партию для доводки.');
      check(!lots.some(a=>d[a.key+'from']===d[k+'from']),name+' — эта партия уже выбрана для доводки.');
      if(r.stock!==undefined&&r.stock!=='')check(K.n(d[k+'stock'])<=K.n(r.stock)-K.n(d['w'+n])+.00000051,name+' — заявлено больше свободного остатка. Сверьте расход на загрузку.');
      for(const id of j.ids){
        const known=d['a'+n+id],bounds=r.chem[id],value=d[k+id];
        if(known)check(K.n(known)===K.n(value),name+' — состав по '+id+' изменён. Сверьте данные партии.');
        else if(bounds&&value)check(K.pct(value,...bounds),name+' — содержание '+id+' вне диапазона выбранной партии.');
      }
    }
    check(K.pct(d[k+'stock'],.000001,limit),name+' — укажите доступный остаток в кг.');
    check(K.pct(d[k+'y'],.000001,100),name+' — укажите выход по массе в процентах.');
    check(!(d.cost||d[k+'price'])||K.pct(d[k+'price'],0,999999999),name+' — проверьте цену за кг.');
    const v=K.n(d[k+'y'])/100,chem={},rec={},coef={};
    let total=0,inMetal=0;
    for(const id of j.ids){
      check(K.pct(d[k+id]),name+' — укажите содержание '+id+' по анализу, включая подтверждённые нули.');
      const content=K.n(d[k+id]);
      check((!content&&!d[k+'r'+id])||K.pct(d[k+'r'+id]),name+' — укажите усвоение '+id+' в процентах.');
      const u=content?K.n(d[k+'r'+id]):0;
      rec[id]=k+'r'+id;p[rec[id]]=input21(u);
      chem[id]=[content,content];coef[id]=content*u/10000;
      total+=content/100;inMetal+=coef[id];
    }
    check(total<=1+1e-9&&inMetal<=v+1e-10&&total-inMetal<=1-v+1e-10,name+' — состав, выход и усвоение несовместимы по массе.');
    p[k+'b']=input21(100-v*100);
    lots.push({name,kind:'lot',key:k,chem,rec,coef,lossKey:k+'b'});
    y.push(v);max.push(K.n(d[k+'stock']));cost.push(K.n(d[k+'price']));
  }
  check(lots.length,'Добавьте хотя бы один разрешённый материал для доводки.');
  const cons=max.map((b,i)=>({a:max.map((_,h)=>+(i===h)),b}));
  const ceil=Math.min(limit-x.end[1],(j.cap||limit)-tested.base,(j.panCap||limit)-x.end[1]);
  check(ceil>=-1e-7,'Измеренная масса с обработкой превышает вместимость. Проверьте пределы.');
  cons.push({a:y,b:Math.max(0,ceil)});
  if(j.ti5)cons.push({a:lots.map(lot=>5*lot.coef.C-lot.coef.Ti),b:tested.base*(tested.init.Ti-5*tested.init.C)/100});
  const missed=[];
  for(const id of j.ids)for(const side of [0,1]){
    const sign=side?-1:1,bound=j.limits[id][side]/100;
    const b=sum(parts24(x.parts,x.limited,id,side).map(part=>Math.min(...part.points.map(z=>sign*((z[id]?.[side]||0)-bound*z.w)))));
    const a=lots.map((lot,i)=>-sign*(lot.coef[id]-bound*y[i]));
    if(b< -1e-9&&a.every(h=>h>=-1e-13))missed.push(id+(side?' выше максимума':' ниже минимума'));
    cons.push({a,b});
  }
  check(!missed.length,'Эти добавки не перекрывают весь диапазон. '+missed.join(', ')+'. Уточните параметры ковша или измените набор.');
  const c=d.cost?cost:max.map(()=>1);
  const first=S.linear(cons,c);
  check(first,'С доступным остатком, вместимостью и составом решения на весь диапазон нет. Проверьте анализ и разрешённые партии.');
  const res=S.discrete(cons,c,K.n(d.stepLab)||0,first,Date.now()+350);
  check(!res.none,res.exact?'На этом шаге весов решения нет.':'Поиск по шагу весов остановлен. Результат не подтверждён.');
  const quantities=res.x.map(v=>input21(Math.max(0,v)));
  const final=fixed21({...tested,rows:tested.rows.concat(lots)},w.concat(quantities),p,assays);
  check(Object.values(final.state).every(s=>s==='ok'),'После округления состав вышел за границы. Задайте шаг весов доводки.');
  return {lots,quantities,final,exact:res.exact,total:cost.every(Number.isFinite)?sum(quantities.map((z,i)=>K.n(z)*cost[i])):null};
}

// Отдельная постановка для расчёта стоимости шихты до плавки.
// Сырьё и параметры обработки берём из проекта. Цены вводит пользователь.
function prep31(source){
 const book=project(structuredClone(source.book)),v=book.plan;
 check(book.active==='plan'&&K.pct(v.finish?.goal??v.target,.001,limit),'Сначала укажите массу заказа в кг.');
 const info=G.info(v),lining=book.lining.plan;
 if(info?.group==='cast'&&v.variant&&['a','b'].includes(lining))check(lining===v.variant[0],'Проверьте вид стали и футеровку печи.');
 if(v.guide.steel==='basic'&&v.policy==='guide'&&info&&!info.iron&&lining)check(lining==='b','Сверьте тип футеровки с параметрами усвоения.');
 let j;
 if(source.quick){
  const o=structuredClone(source.options),heat=K.scope(book,v);
  check(info?.group==='ductile'&&v.process==='clean'&&v.policy==='guide'&&!v.demo&&!v.finish&&heat.common&&K.pct(heat.loss,0,99.999),'Проверьте исходные данные ВЧ. Укажите угар основной шихты.');
  check(v.els.length===3&&['C','Mn','Si'].every(id=>v.els.some(e=>e.id===id)),'Для расширенного состава ВЧ задайте свои материалы и обработку по карте.');
  check(o&&['auto','m7','m9'].includes(o.mg)&&['ba','fs'].includes(o.ino)&&typeof o.recycle==='boolean'&&Array.isArray(o.excluded)&&o.excluded.every(a=>typeof a==='string')&&o.caps&&typeof o.caps==='object','Проверьте параметры обработки.');
  check(o.goal===v.target&&o.side===(v.basis||'before')&&G.catalog.get(v.profile).conditions[source.wall]&&source.wall===v.variant,'Сверьте массу и группу толщины стенки.');
  const band=gradeBands16(v).find(e=>e.key===source.wall);
  check(band&&(!v.wallMm||wallBand(v.profile,v.wallMm)===band.key),'Проверьте толщину стенки.');
  const configKeys=['recycle','mg','ino','excluded','caps','fixed','goal','side','mgRate','inRate','coverRate','siMg','siIn','carbon','fsi'];
  check(Object.keys(o).every(k=>configKeys.includes(k))&&Object.values(o.caps).every(v=>typeof v==='string')&&Object.entries(o).every(([k,x])=>['excluded','recycle','caps'].includes(k)||typeof x==='string'),'Неизвестные настройки плавки ВЧ.');
  const cfg={...o,burn:heat.loss,own:heat.own,fixed:band.key};
  const all=quick20(v,cfg),b=all.results[0];
  const metal=sources20(v,band,cfg).filter(x=>!cfg.excluded.includes(x.family));
  const selected=b.use||[],order=new Set(selected.map(x=>x.code));
  const use=[...selected,...metal.filter(x=>!order.has(x.code))];
  const lad=b.lad||ladle20(cfg,cfg.mg==='auto'?'m7':cfg.mg);
  check(use.length,'Разрешите хотя бы одну партию для печи.');
  j=job21({...b,use,lad},all.o,v.cap,true);
  j.own=heat.own;j.step=K.n(v.step)||0;
  for(const r of j.rows)if(!r.pan){
   r.optional=!order.has(r.code);r.stock=r.stock||'';
   if(r.kind==='si')r.fsCode=r.code;
  }
  j.fields=j.fields.filter((t,k,a)=>a.findIndex(q=>q.key===t.key)===k);
  const fsi=j.fields.find(q=>q.key==='fsi');if(fsi)fsi.label='Усвоение Si из ферросилиция в печи';
  j.limits=Object.fromEntries(v.els.map(e=>[e.id,[K.n(e.lo||'0'),K.n(e.hi||'100')]]));
  j.before=cfg.side==='before';j.wall=band.label;j.heat=heat;
  check(!v.cap||K.pct(v.cap,.001,limit),'Проверьте вместимость печи.');
 }else{
  const w=structuredClone(v);
  delete w.pick;w.goal='mass';w.step='';w.tol='';
  for(const r of w.rows){
   if(!r.name.trim()&&!r.stock.trim()&&!r.feed&&!r.chem.some(e=>e.value.trim()))r.stock='0';
   if(!r.stock.trim())r.stock=String(limit);
  }
  const cap=w.cap;if(cap)check(K.pct(cap,.001,limit),'Проверьте вместимость печи.');
  w.cap='';
  const p=K.use({calculate:(raw,pooled)=>({p:parse(raw,pooled)})},book,w).p;
  check(p.rows.length,'Для подбора нужна хотя бы одна доступная партия. Выберите сырьё и укажите остатки.');
  check(p.rows.every(r=>!r.ideal||v.demo||v.policy==='open'),'Уточните выход для каждой партии.');
  const a=p.planned;
  j=jobDetail21({...p,ok:true,cap:K.n(cap)||0,used:p.rows.map(r=>({...r,x:0})),analysis:p.els,after:a},true);
  j.step=K.n(v.step)||0;j.heat=K.scope(book,v);j.assumed=p.rows.some(r=>r.ideal);
  p.rows.forEach((r,i)=>{
   const l=j.rows[i],orig=v.rows[r.i];
   if(!orig.stock.trim())l.stock='';
   l.role=r.role;l.feed=orig.feed?.code;
  });
  j.planned=a;
  if(a){
   j.rows.filter(x=>x.pan).forEach((row,k)=>{
    const t=a.lines[k],f=1000/a.spec.base;
    row.scale=t.step;row.fixed=t.x;row.rate=a.spec.estimate?null:[(t.dose-t.tol)*f,(t.dose+t.tol)*f];
   });
  }
 }
 j.sides=Object.fromEntries(v.els.map(e=>[e.id,[!!e.lo.trim(),!!e.hi.trim()]]));
 j.tol=v.tol;j.grade=v.profile||v.grade||'Плавка';j.wallMm=v.wallMm||'';j.iron=!!info?.iron;j.group=info?.group||'';
 j.standard=G.catalog.get(v.profile)?.standard||'';j.variant=G.catalog.get(v.profile)?.conditions?.[v.variant]||'';
 j.demo=v.demo;j.defaultStep=v.step;
 check(!j.trim&&j.ids.length>0,'Подбор доступен до плавки.');
 return j;
}
function fields31(j){
 const base=fields22(j),d={step:j.defaultStep,panStep:'',over:'',charges:'',cap:j.cap?input21(j.cap):'',vessel:j.panCap&&j.panCap<limit?input21(j.panCap):''};
 for(const id of j.ids)d['margin'+id]='';
 for(const [i,r]of j.rows.entries()){
  d['price'+i]=base['price'+i];d['stock'+i]=String(r.stock||'');d['on'+i]=r.optional?'':'1';
  for(const id of Object.keys(r.chem))d['a'+i+id]='';
 }
 for(const t of j.fields)d['p'+t.key]=base['1_'+t.key]||'';
 return d;
}
function ecoSearch31(cons,c,units){
 // Разные весы для печи и ковша. Непрерывные переменные не округляются.
 const n=c.length,root=S.linear(cons,c);
 if(!root)return {none:true,exact:true,continuous:true};
 const pending=[{bounds:[],sol:root}];let best=null,nodes=1;
 const start=Date.now();
 while(pending.length&&nodes<4800&&Date.now()-start<1450){
  let at=pending.length-1;
  for(let i=at-1;i>=0;i--)if(pending[i].sol.score<pending[at].sol.score-1e-8)at=i;
  const {sol,bounds}=pending.splice(at,1)[0];
  if(best&&sol.score>=best.score-1e-8)continue;
  let id=-1,max=0;
  for(let i=0;i<n;i++){
   if(!units[i])continue;
   const x=sol.x[i]/units[i],gap=Math.abs(x-Math.round(x)),rank=gap/Math.sqrt(1+x);
   if(gap>1e-7&&rank>max){max=rank;id=i;}
  }
  if(id===-1){
   const x=sol.x.map((v,i)=>units[i]?Number((Math.round(v/units[i])*units[i]).toFixed(6)):v<1e-11?0:v);
   check(!cons.some(t=>S.dot(t.a,x)>t.b+1e-8),'Уточните шаг и точность ограничений. Округление не прошло проверку.');
   if(!best||S.dot(c,x)<best.score)best={score:S.dot(c,x),x};
   continue;
  }
  const u=units[id],k=Math.floor(sol.x[id]/u);
  for(const sign of [1,-1]){
   const edge={a:c.map((v,i)=>i===id?sign:0),b:sign*u*(k+(sign<0?1:0))};
   const extra=bounds.filter(t=>!t.a[id]||t.a[id]!==sign).concat(edge);
   const next=S.linear(cons.concat(extra),c);nodes++;
   if(next&&(!best||next.score<best.score-1e-8))pending.push({bounds:extra,sol:next});
  }
 }
 return {...(best||{none:true}),nodes,exact:pending.every(t=>best&&t.sol.score>=best.score-1e-8)};
}
function solve31(j,d,doCompare=true){
 const numeric=(k,title,lo=0,hi=limit,def=null)=>{
  const v=d[k]?.trim();
  if(!v&&def!==null)return def;
  check(K.pct(v,lo,hi),title+' — укажите число от '+fmt(lo,6)+' до '+fmt(hi,6)+'.',k);
  return K.n(v);
 };
 const step=numeric('step','Шаг весов печи, кг',.000001,limit,0);
 const panStep=numeric('panStep','Шаг весов ковша, кг',.000001,limit,0);
 const upper=numeric('over','Допустимый избыток, кг',0,limit,j.tol?.trim()?K.n(j.tol):Math.floor(step*5e5)/1e6);
 check(Number.isFinite(upper)&&upper>=0&&upper<j.target,'Допустимый избыток должен быть меньше заказа.','over');
 const cap=numeric('cap','Вместимость печи, кг',.001,limit,limit),vessel=numeric('vessel','Вместимость ковша, кг',.001,limit,limit);
 if(j.planned)check(vessel<=j.planned.spec.cap,'Вместимость превышает предел карты.','vessel');
 const charges=numeric('charges','Прочие затраты, ₽',0,999999999,0);
 const hasPan=j.rows.some(x=>x.pan),after=hasPan&&!j.before,target=j.target;
 const top=Math.min(Number((target+upper).toFixed(6)),after?vessel:cap,limit);
 check(top>=target,'Заказ превышает вместимость. Проверьте предел массы.',after?'vessel':'cap');
 const margins={},spec={};
 if(j.planned)for(const def of j.fields.filter(t=>t.section==='Ковш'))check(d['p'+def.key]===def.vals[0],'Коэффициенты обработки не совпадают с заданием.');
 for(const id of j.ids){
  const [a,b]=j.limits[id],[lo,hi]=j.sides[id],x=numeric('margin'+id,id+' · запас',0,100,0);
  margins[id]=x;spec[id]=[lo?+(a+x).toFixed(6):0,hi?+(b-x).toFixed(6):100];
  check(spec[id][0]<=spec[id][1],id+' — запас слишком велик для этих границ.','margin'+id);
 }
 const ps=Object.fromEntries(j.fields.map(t=>[t.key,d['p'+t.key].trim()]));
 const rows=j.rows,active=rows.map((r,i)=>{
  const k='stock'+i;
  check(['','1'].includes(d['on'+i])&&(!r.pan||d['on'+i]),'Проверьте выбранные партии.');
  if(!d['on'+i]){check(!r.min,'Нельзя исключить обязательную загрузку «'+r.name+'».');return 0;}
  const stock=numeric(k,r.name+' · запас, кг',0,limit,limit);
  check(stock>=(r.min||0),r.name+' — запас ниже обязательной массы.',k);return stock;
 });
 check(rows.some((r,i)=>!r.pan&&active[i]),'Укажите доступное сырьё для печи.');
 const cost=rows.map((r,i)=>{
  if(!active[i])return 0;
  check(d['price'+i].trim(),'Укажите цену за килограмм для «'+r.name+'».','price'+i);
  return numeric('price'+i,r.name+' · цена за кг',0,999999999);
 });
 const discrete=rows.map(r=>r.pan?r.scale||panStep:step);
 for(const [i,r]of rows.entries())if(j.planned&&r.pan)for(const id of Object.keys(r.chem))check(!d['a'+i+id],'Измените состав добавок в задании на обработку.');
 const basis={...j,limits:spec,step,cap,panCap:vessel,rows:rows.map((r,i)=>({...r,stock:input21(active[i])}))};
 // Единичные вклады одного и того же материального баланса. Не разрываем
 // зависимость между массой перенесённого элемента и массой металла.
 let parts;
 try{parts=fixed21(basis,active.map(a=>a?'1':'0'),ps,d,true);}
 catch(e){if(e.control)e.field=Object.hasOwn(ps,e.control)?'p'+e.control:e.control;throw e;}
 const grid=rows.map((r,i)=>parts.find(a=>a.i===i)?.points||[{w:0}]);
 const ext=(f,high=false)=>grid.map((pts,i)=>(high?Math.max:Math.min)(...pts.map(p=>f(p,i))));
 const cons=[],unit=i=>rows.map((r,k)=>+(k===i)),push=(a,b)=>cons.push({a,b});
 const low=ext(q=>q.w),high=ext(q=>q.w,true),pre=low.map((a,i)=>rows[i].pan?0:a),preMax=high.map((a,i)=>rows[i].pan?0:a);
 const bottom=after?low:pre,ceiling=after?high:preMax;
 const furnace=rows.map(r=>+!r.pan),ladle=rows.map(r=>+!!r.pan);
 push(furnace,limit);push(ladle,limit);push(preMax,cap-j.base);
 if(hasPan)push(high,vessel-j.base);
 const avail=sum(bottom.map((a,i)=>a*active[i]))+j.base;
 check(avail>=target-1e-10,'Недостаточно сырья. До заказа не хватает не менее '+fmt(target-avail,6)+' кг по нижней границе.');
 const fixedMass=bottom.every((b,i)=>!active[i]||discrete[i]&&b===ceiling[i]&&Math.abs(b*1e8-Math.round(b*1e8))<1e-7);
 let min=target,max=top;
 if(fixedMass){
  const gcd=(a,b)=>b?gcd(b,a%b):a;
  const cell=bottom.reduce((x,b,i)=>gcd(x,micro(discrete[i])*factor(b)),0n);
  if(cell&&target>j.base){
   const req=ticks(target)-ticks(j.base),n=(req+cell-1n)/cell;
   const next=ticks(j.base)+n*cell;
   const kg=Number(next)/1e14;
   if(next>ticks(top)){
    const err=Error('При таком шаге весов и выходе металла первая возможная по массе точка — '+fmt(kg,9)+' кг. Состав и запасы нужно проверить отдельно.');
    if(kg<=Math.min(after?vessel:cap,limit)&&kg-target<target)err.plus=Number((next-ticks(target)+99999999n)/100000000n)/1e6;
    throw err;
   }
   min=kg;max=j.base+Number((ticks(top)-ticks(j.base))/cell*cell)/1e14;
  }
 }
 push(bottom.map(x=>-x),j.base-min);push(ceiling,max-j.base);
 for(const [i,r]of rows.entries()){
  if(active[i]<limit)push(unit(i),active[i]);
  if(r.min)push(unit(i).map(t=>-t),-r.min);
  if(r.fixed!=null){
   // Утверждённую навеску обработки не заменяем более дешёвой дозой.
   push(unit(i),r.fixed);push(unit(i).map(t=>-t),-r.fixed);
   if(j.planned.spec.estimate){
    const t=j.planned.lines[rows.filter((a,k)=>k<i&&a.pan).length];
    push(preMax,(r.fixed+t.step/2)*j.planned.spec.base/t.dose-j.base);
    push(pre.map(x=>-x),j.base-(r.fixed-t.step/2)*j.planned.spec.base/t.dose);
   }
  }
  if(r.rate){
   const [a,b]=r.rate;
   push(preMax.map((x,k)=>a/1000*x- +(k===i)),-a*j.base/1000);
   push(pre.map((x,k)=>+(k===i)-b/1000*x),b*j.base/1000);
  }
 }
 if(j.pooled){
  const transfer=rows.map((r,i)=>{
   if(r.pan||!active[i])return [0,0];
   const y=1-K.n(ps[r.lossKey])/100;
   const c=j.ids.map(id=>{
    const t=d['a'+i+id],u=ps[r.rec[id]];
    const [lo,hi]=t?[K.n(t),K.n(t)]:r.chem[id];
    return {lo,hi,rec:u?K.n(u)/100:y};
   });
   return [F.maximum(c,q=>q.rec)/100-y,F.maximum(c,q=>1-q.rec)/100-(1-y)];
  });
  for(const k of [0,1])push(transfer.map(u=>u[k]),0);
 }
 if(j.quick)push(rows.map(r=>['steel','pig','ductile'].includes(r.kind)?-1:0),-Math.max(.000001,step));
 for(const id of j.ids){
  const [a,b]=spec[id],init=j.init?.[id]||0;
  push(ext(q=>a/100*q.w-(q[id]?.[0]||0),true),j.base*(init-a)/100);
  push(ext(q=>(q[id]?.[1]||0)-b/100*q.w,true),j.base*(b-init)/100);
 }
 if(j.ti5)push(ext(q=>5*(q.C?.[1]||0)-(q.Ti?.[0]||0),true),j.base*(j.init.Ti-5*j.init.C)/100);
 // В одной быстрой плавке допускается одна марка печного ферросилиция.
 const si=rows.map((r,i)=>r.kind==='si'&&active[i]?i:-1).filter(i=>i>=0);
 const trials=(si.length>1?si:[null]).map(k=>ecoSearch31(k===null?cons:cons.concat(si.filter(i=>i!==k).map(i=>({a:unit(i),b:0}))),cost,discrete));
 const best=trials.filter(x=>!x.none).sort((a,b)=>a.score-b.score)[0],exact=trials.every(x=>x.exact);
 if(!best){
  const missing=j.fields.some(t=>t.section==='Ковш'&&!ps[t.key]);
  check(exact,'Поиск остановлен до подтверждения решения. Уточните шаг весов и ограничения партий.');
  const why=missing?'Уточните выход ковшевых добавок и усвоение кремния. Пустое поле сохраняет весь возможный интервал.':
    trials.some(t=>!t.continuous)?'Проверьте шаг весов, обязательные массы и допустимый избыток.':'Проверьте анализы партий, остатки, запас по составу и допустимый избыток.';
  throw Error('Без недобора вариант не найден. '+why);
 }
 const kg=best.x;
 const x=fixed21(basis,kg,ps,d,'check');
 const liquid=after?x.end:x.bath;
 const tol=1e-9;
 check(!x.warnings.length,x.warnings.join(' '));
 check(kg.every((a,i)=>a>=0&&a<=active[i]+tol&&a>=(rows[i].min||0)-tol&&(!discrete[i]||Math.abs(a-Math.round(a/discrete[i])*discrete[i])<tol)),'Навески не соответствуют складу или шагу весов.');
 check(liquid[0]>=target-tol&&liquid[1]<=top+tol&&x.bath[1]<=cap+tol&&(!hasPan||x.end[1]<=vessel+tol),'Проверка отклонила выход за пределы массы.');
 if(fixedMass){
  const net=bottom.reduce((z,y,i)=>z+micro(kg[i])*factor(y),ticks(j.base));
  check(net>=ticks(target)&&net<=ticks(top),'После взвешивания масса выходит за заданные пределы.');
 }
 for(const id of j.ids)check(x.after[id][0]>=spec[id][0]-tol&&x.after[id][1]<=spec[id][1]+tol,'За границей состава с запасом — '+id+'.');
 if(j.planned){
  const lines=ironAt(j.planned,x.bath[0]).lines;
  check(lines.every((a,i)=>Math.abs(a.x-kg[kg.length-lines.length+i])<tol),'Для результата изменились бы навески обработки. Проверьте карту и шаг весов.');
 }
 const lines=kg.map((v,i)=>cost[i]*v),total=sum(lines)+charges;
 const out={x,kg,after,hasPan,cost,lines,total,charges,exact,step,panStep,upper,top,target,liquid,spec,margins,ps,active,unit:[total/liquid[1],total/liquid[0]],rounded:kg.every((v,i)=>!v||!!discrete[i])};
 if(doCompare&&exact&&Object.values(margins).some(Boolean)){
  const raw={...d};for(const id of j.ids)raw['margin'+id]='';
  try{
   const base=solve31(j,raw,false);
   if(base.exact&&base.total<=total+.000001)out.compare={other:base.total,diff:Math.max(0,total-base.total)};
  }catch{}
 }
 return out;
}

const api={prep31,fields31,solve31,blank24,joint24,fields22,forecast22,change22,probe22,adjust22,fixed21,job21,jobDetail21,quick20,alloys20,compare19,pool18,mix18,study18,rough17,siBath17,prelim16,measure16,gradeBands16,shopMean,burnTrial,treatment,wallBand,planIron,ironAt,materialSpec,checkLibrary,recipeSpec,scalePreview,names,processes,targets,limEls,limRows,fmt,range,init,element,row,project,parse,calculate,checkFeed,checkCard,role,validateLot,lotKey,chemistry};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.Melt=api;
})(globalThis);

