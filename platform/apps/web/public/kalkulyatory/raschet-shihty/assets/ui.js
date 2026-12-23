(function(){
'use strict';
const K=window.MeltRates,F=window.MeltFeeds,G=window.MeltGrades,M=window.Melt,R=window.MeltReport,f=M.fmt,esc=R.esc,$=id=>document.getElementById(id);
const show=(id,b)=>{$(id).hidden=!b;}, set=(id,t)=>{$(id).textContent=t;}, html=(id,t)=>{$(id).innerHTML=t;};
const button=(id,disabled)=>{$(id).disabled=disabled;};
let book={kind:'melt',version:12,lining:{plan:'',trim:''},lots:[],library:[],cards:[],active:'plan',plan:M.init('plan',true),trim:M.init('trim',true)};
let adv={plan:false,trim:false},dirty={plan:false,trim:false},result=null,problem='',timer;
const batches={plan:'',trim:''};
const d=()=>book[book.active],plan=()=>book.active==='plan',sample=()=>d().process!=='clean';
const colors=['#11667c','#429267','#d29437','#7564a1','#5a8daf','#b86346','#7b9152','#c47794','#318e9c','#8c775b','#4572ac','#648682'];
const range=(a,b,k=6)=>M.range(a,b,k);
function toast(s){
  clearTimeout(timer);set('status',s);show('status',true);
  timer=setTimeout(()=>show('status',false),4600);
}
const alert=s=>{set('alert',s);show('alert',!!s);};
function input(id,label,v,placeholder='',text=false,cls='',length=25){
  return '<input id="'+id+'" value="'+esc(v)+'" aria-label="'+esc(label)+'" autocomplete="off" maxlength="'+length+'" class="'+cls+
    '" inputmode="'+(text?'text':'decimal')+'" placeholder="'+esc(placeholder)+'">';
}
const field=(id,label,v,placeholder='',isText=false,cls='',len=25)=>'<label class="'+cls+'"><span>'+label+'</span>'+input(id,label,v,placeholder,isText,'',len)+'</label>';
const option=(id,title,v)=>'<option value="'+id+'"'+(id===v?' selected':'')+'>'+esc(title)+'</option>';
const sel=(id,l,obj,v,cls='')=>'<label class="'+cls+'"><span>'+l+'</span><select id="'+id+'">'+Object.entries(obj).map(([key,title])=>option(key,title,v)).join('')+'</select></label>';
const del=(mode,i,desc,disabled)=>'<button class="remove" data-'+mode+'="'+i+'" aria-label="Удалить '+esc(desc)+'"'+(disabled?' disabled':'')+'>×</button>';
function picker(v){
  const opts=Object.entries(G.family26).map(([group,name])=>'<optgroup label="'+name+'">'+
    Array.from(G.catalog.values()).filter(c=>c.family26===group).sort((a,b)=>a.grade.localeCompare(b.grade,'ru',{numeric:true})).map(c=>option(c.grade,c.grade+' · '+name.toLowerCase(),v.profile)).join('')+'</optgroup>').join('');
  return '<label class="gradePicker full"><span>Марка по заказу</span><select id="gradePick">'+
    option('',v.profile?'Вернуться к своему заданию':'Выберите марку',v.profile)+opts+'</select></label>'+(G.catalog.get(v.profile)?.local26?'<p class="full manual26">Угар и усвоение укажите по своим данным или картам. После смены марки проверьте коэффициенты.</p>':'');
}
const I=window.Induction;
function refMarkup(v){
  return '<button class="quiet" id="refEnable">Включить справочные коэффициенты</button><div id="refPanel" class="refPanel">'+
    '<div class="refTop"><strong id="refHeading">Индукционная печь</strong><button class="quiet" id="editSource">Настроить</button></div>'+
    '<div id="refFamilyBox">'+sel('refFamily','Металл для расчёта',{'':'Укажите металл','steel':'Сталь','iron':'Чугун'},v.guide.family)+'</div>'+
    '<div id="heatFields"><label><span id="burnName">Угар шихты, %</span>'+input('heatBurn','Угар шихты, %','','По данным плавки')+'</label>'+
    '<div class="liquid"><span>Выход, %</span><strong id="heatY"></strong></div>'+
    '<button class="quiet" id="restoreHeat">Вернуть авто</button></div>'+
    '<p id="heatBasis"></p>'+
    '<div id="forSteel">'+sel('steelCase','Условия ввода ферросплавов',{general:'В жидкую сталь · общая оценка',basic:'В расплав · основная футеровка',early:'Вместе с завалкой'},v.guide.steel)+'</div>'+
    '<div id="forIron">'+sel('ironCase','Когда вводят ферросилиций',{after:'После усвоения углерода',before:'До науглероживания',other:'Другие условия · своё усвоение'},v.guide.iron)+'</div>'+
    '<p id="refHint"></p><button class="quiet" id="toFactors">Усвоение по партиям ↓</button></div>';
}
function refView(v,changed){
  const h=K.scope(book,v),guide=h.on;
  show('refPanel',guide);show('refEnable',!guide&&v.process!=='ladle');show('ruleBlock',guide&&plan());
  show('refFamilyBox',!v.profile&&v.process!=='ladle');
  show('forSteel',h.relevant&&!h.iron);
  show('forIron',h.relevant&&h.iron);
  show('heatFields',h.common);
  show('restoreHeat',h.own);
  set('burnName',v.process==='heel'?'Угар новой шихты, %':'Угар шихты, %');
  set('refHeading',h.relevant?'Индукционная печь · '+h.title.toLowerCase():v.process==='ladle'?'Доводка в ковше':'Индукционная печь');
  const val=h.loss;
  if(changed!=='heatBurn'&&$('heatBurn').value!==val)$('heatBurn').value=val;
  $('heatBurn').classList.toggle('manualRate',h.own);
  set('heatY',K.pct(val,0,99.999)?K.dec(100-K.n(val)):'—');
  let hint='',basis='';
  if(h.common){
    basis=h.local26?'Проверьте общий угар по данным своей плавки.':v.process==='heel'?'Укажите потери только новой шихты по своим плавкам. Масса остатка сохраняется.':
      (h.own?'Ручная поправка. Ориентир ':'Середина справочного диапазона ')+h.range+' %. Угар относится ко всей шихте.';
  }else if(v.process==='ladle')basis='Для ковша укажите собственные коэффициенты или выберите материал с картой доводки.';
  else if(!h.metal)basis='Выберите марку по заказу или укажите металл здесь. По одному названию партии тип плавки не определяется.';
  else if(!plan())basis='Для доводки укажите выход каждой добавки по своим данным. Общий угар плавки здесь не используется.';
  else basis=(h.individual&&v.guide.basis==='auto'?'Найдены карты или ручные потери. ':'')+'Действует угар по партиям. Проверьте выход каждого материала.';
  if(h.relevant){
    if(h.local26)hint='Для этой марки усвоение элементов берут из карты или задают вручную.';else if(h.iron)hint=v.guide.iron==='after'?'Кремний из ферросилиция · 92,5 % (90–95 %).':
      v.guide.iron==='before'&&plan()?'Кремний из ферросилиция · 82,5 % (80–85 %).':'Для этого порядка ввода задайте усвоение кремния из ферросилиция вручную.';
    else hint=v.guide.steel==='early'?'Для раннего ввода задайте усвоение добавок вручную.':
      'Кремний из ферросилиция · '+(v.guide.steel==='basic'?'85 %':'95 %')+'. Марганец из ферромарганца · 90 %.';
    if(v.variant?.startsWith('b')&&v.guide.steel==='general'&&!h.iron)hint+=' Для основной футеровки уточните условие выше.';
    if(v.variant?.startsWith('a')&&v.guide.steel==='basic'&&!h.iron)hint+=' Сверьте футеровку с выбранным видом стали.';
  }
  set('heatBasis',basis);set('refHint',hint?'До учёта ваших поправок и карт. '+hint:'');show('refHint',!!hint);
  set('policyNote',guide?'Сначала учитываются ваши правки и карты. Затем подставляются справочные значения для подходящих материалов. Проверяйте условия и поля «По выходу».':
    v.policy==='sample'?'Учебные карты предыдущей редакции. Без подходящей карты принят нулевой угар.':
    v.policy==='open'?'Если нет карты и ручного ввода, принят нулевой угар.':'Для каждой доступной партии нужен угар, выход или сохранённая карта.');
  set('policyHelp',h.common?'Общий угар меняется в задании. В строках ниже можно изменить усвоение элементов. Для своей карты отдельного материала выберите угар по партиям.':
    'Угар и выход партии в сумме дают 100 %. Укажите одно из этих значений. Усвоение показывает, какая часть исходной массы элемента переходит в металл.');
}
function refInput(el,v){
  const simple={refFamily:'family',steelCase:'steel',ironCase:'iron',massRule:'basis'};
  if(el.id==='heatBurn'){
    const h=K.scope(book,v);if(!h.common)return false;
    v.guide[h.slot]=el.value;
  }else if(Object.hasOwn(simple,el.id))v.guide[simple[el.id]]=el.value;
  else return false;
  dirty[book.active]=true;refresh(el.id);return true;
}
function refAction(b,v){
  if(b.id==='refEnable'){v.policy='guide';dirty[book.active]=true;advanced();refresh();return true;}
  if(b.id==='editSource'){toggle(true);focus('policy');return true;}
  if(b.id==='toFactors'){toggle(true);focus(K.scope(book,v).common?'k-0-0':'burn-0');return true;}
  if(b.id==='restoreHeat'){const h=K.scope(book,v);v.guide[h.slot]='';dirty[book.active]=true;refresh();return true;}
  if('toheat' in b.dataset){focus('heatBurn');return true;}
  if(b.id==='ironRef'){referenceExample(true);return true;}
  return false;
}
function referenceExample(iron=false,start=false,scroll=false){
  if(!start&&!confirm('Заменить данные до плавки учебным примером со справочными коэффициентами? Карты и свои составы сохранятся.'))return;
  const v=M.init('plan',true);v.policy='guide';v.step='0,1';v.tol='0,05';
  if(iron){
    v.rows=[M.row(3,'Лом','1100','23'),M.row(3,'Добавка','40','90')];
    G.apply(v,'СЧ20','',false);v.target='985';
    F.replace(v,0,{code:'17А',from:''});v.rows[0].name='17А · партия 1';
    ['3,4','0,85','1,2'].forEach((x,j)=>v.rows[0].chem[j].value=x);
    F.replace(v,1,{code:'ФС75',from:''});
  }else{
    G.apply(v,'20Л','',false);v.target='975';
    ['3А','metal-35','ФМн90А','ФС75'].forEach((code,i)=>{
      F.replace(v,i,{code,from:i===0?'metal-20':''});
      v.rows[i].stock=['950','100','15','15'][i];
    });
    v.rows[0].chem[0].value='0,20';
  }
  if(ready)captureHeat();stage=1;targetsOpen=false;book.lining.plan='';book.plan=v;book.active='plan';dirty.plan=false;adv.plan=false;batches.plan='';alert('');redraw();
  if(scroll||!start)$('order').scrollIntoView();
}


function params(){
  const v=d(),p=plan(),procs=Object.fromEntries((p?['clean','heel']:['furnace','ladle']).map(k=>[k,M.processes[k]])),c=G.catalog.get(v.profile);
  const mass=p?field('target','Нужно расплава, кг',v.finish?.goal??v.target,'Масса после плавки'):field('base','Фактически в '+(v.process==='ladle'?'ковше':'печи')+', кг',v.base,'Масса расплава');
  const other=!c?field('grade','Своё обозначение при ручном вводе',v.grade,'Марка или номер заказа',true,'full',80):
    c.conditions?sel('variant',c.group==='cast'?'Сера и фосфор по процессу и группе':'Толщина стенки отливки',c.conditions,v.variant,'full'):'';
  const second=!p?field('cap','Предельная масса, кг',v.cap,'Вместимость'):
    sample()?field('base','Жидкий остаток, кг',v.base,'До загрузки'):'';
  html('params',picker(v)+mass+groupField(c,v)+(second||other)+
    sel('process','Техпроцесс',procs,v.process,'full')+(p?field('qTol','Допуск по массе ±, кг',v.tol,'0',false,'fastTol'):'')+sel('goal','Критерий подбора',p?M.targets:{mass:M.targets.mass,cost:M.targets.cost},v.goal,'full')+(second?other:''));
  if($('wallMm'))$('variant').parentElement.hidden=!!v.wallMm;
  html('inductionControls',refMarkup(v));
  html('furnaceData',p?field('qCap','Предел печи, кг',v.cap,'Масса расплава')+field('qStep','Шаг весов, кг',v.step,'Без округления'):'');
  show('spectrum',sample());set('spectrum',p?'Загрузить анализ остатка':'Загрузить анализ пробы');
  $('params').classList.toggle('paired',!!second);
  $('params').classList.toggle('single',!second&&!other);
  set('stageNote',p?(sample()?'Остаток входит в итоговую массу. Укажите его анализ ниже.':'Укажите массу жидкого металла после потерь.'):'Укажите фактический анализ и допустимую массу после добавок.');
  if(c?.group==='ductile')set('stageNote','Проверьте толщину стенки. От неё зависят пределы углерода и кремния.'+(['ВЧ60','ВЧ70'].includes(v.grade)?' Для стенки свыше 100 мм задайте состав вручную.':''));
}
function describe(){
  const v=d(),s=G.info(v);
  show('specNote',!!s);
  if(!s){html('specNote','');return;}
  const limits=s.extra.map(e=>e.id+' ≤ '+e.hi+' %').join(' · ');
  const toggle=s.extra.length?'<div class="extraLine"><button class="quiet" id="gradeMore" aria-pressed="'+v.more+'">'+
    (v.more?'Оставить основные элементы':'+ Учесть '+s.extra.map(e=>e.id).join(', '))+'</button>'+
    (v.more?'':'<span>'+limits+'</span>')+'</div>':'';
  const reset=s.changed?'<button class="quiet" id="restoreGrade">Вернуть пределы марки</button>':'';
  html('specNote','<div class="headline"><strong>'+esc(s.title)+'</strong>'+reset+'</div><p>'+esc(s.about)+'</p>'+
    (s.extended26?'<div class="active26">'+s.limits.map(e=>'<span>'+esc(e.id)+' '+esc(e.lo?e.lo+'–'+e.hi:'≤ '+e.hi)+' %</span>').join('')+'</div>':'')+
    '<p id="scopeLine" class="'+(s.changed?'adjusted':'')+'">'+esc(s.summary)+'</p>'+toggle+
    (s.grade==='СЧ20'&&plan()&&v.demo?'<button id="ironDemo" class="quiet">Открыть учебный пример с СЧ20</button>':''));
}
function changeGrade(key,value){
  const v=d(),prev=G.info(v);
  const profile=key==='gradePick'?value:v.profile,c=G.catalog.get(profile);
  let variant=key==='variant'?value:v.variant,more=v.more;
  if(key==='gradePick'){
    if(c?.group!==prev?.group){variant=c?.conditions?Object.keys(c.conditions)[0]:'';more=false;}
    if(c?.conditions&&!Object.hasOwn(c.conditions,variant)){
      params();toast('Для этой марки нет пределов при выбранной толщине. Выберите своё задание и введите состав по карте.');return;
    }
  }
  if(key==='gradeMore')more=!more;
  if(prev?.changed&&!confirm('Заменить изменённые вручную требования к составу? Введённые анализы и параметры партий сохранятся.')){
    params();return;
  }
  const ids=v.els.map(e=>e.id).join();
  const next=profile?G.resolve(profile,variant,more).limits:v.manual?.limits;
  if(next&&ids!==next.map(e=>e.id).join()&&batches[book.active].trim()){
    if(!confirm('При смене столбцов очистится текст ещё не загруженных строк из Excel. Продолжить?')){params();return;}
    batches[book.active]='';
  }
  if((key==='gradePick'||key==='variant')&&(profile!==v.profile||variant!==v.variant))routeChange(v);
  F.complete(v);G.apply(v,profile,variant,more);
  if(key==='gradePick'&&plan()&&!v.demo&&isIron(v)&&!prev?.iron)v.basis='after';
  if(!isIron(v)){delete v.basis;delete v.method;delete v.estimate;}
  if(key==='gradePick')groupExpanded=false;
  if(key==='gradePick'||key==='variant')delete v.wallMm;
  if(key==='gradePick')wallChecked='';
  if(plan()&&key==='variant')wallChecked=wallKey(v);
  dirty[book.active]=true;redraw();
  ($(key)||$('gradePick')).focus({preventScroll:true});
}
function ironDemo(){
  if(!confirm('Открыть учебный расчёт СЧ20 на 1 000 кг? Задание, партии и параметры до плавки будут заменены условными данными.'))return;
  const v=M.init('plan',false);
  Object.assign(v,{target:'1000',cap:'1100',demo:true,policy:'open',step:'1',goal:'cost'});
  G.apply(v,'СЧ20','',true);
  v.rows=[M.row(5,'Возврат А','700','24',['3,10','0,72','1,60','0,05','0,12']),
    M.row(5,'Чугун Б','600','30',['3,60','0,90','2,10','0,08','0,10'])];
  captureHeat();book.lining.plan='';book.plan=v;dirty.plan=false;adv.plan=false;batches.plan='';alert('');redraw();$('order').scrollIntoView();
}

function targets(){
  const v=d(),has=sample(),bare=plan()?'Остаток':'Проба';
  const cl='tRow'+(has?' sample':'');
  html('targets','<div class="'+cl+' headers"><span>Элемент</span>'+(has?'<span>'+bare+'</span>':'')+'<span>Мин.</span><span>Макс.</span><span></span></div>'+
    v.els.map((e,j)=>{
      const key='e-'+j+'-',nm=M.names[e.id];
      return '<div class="'+cl+'"><strong title="'+nm+'">'+e.id+'<span>'+nm+'</span></strong>'+
        (has?input(key+'initial',nm+', '+bare+', %',e.initial,'%',false,'initial'):'')+
        input(key+'lo',nm+', минимум, %',e.lo,'—')+input(key+'hi',nm+', максимум, %',e.hi,'—')+
        del('removeel',j,nm,v.els.length===1)+'</div>';
    }).join(''));
  html('choose',Object.entries(M.names).filter(([id])=>!v.els.some(e=>e.id===id)).map(([id,nm])=>option(id,id+' · '+nm,'')).join(''));
  button('plusEl',v.els.length>=M.limEls);button('choose',v.els.length>=M.limEls);
}
const mineKey=a=>'mine-'+book.library.indexOf(a);
function materialTop(r,i){
  const ref=r.feed,own=ref?.code==='mine',a=F.resolve(ref);
  const same=own?book.library.find(x=>x.label===ref.label&&JSON.stringify(x.values)===JSON.stringify(ref.values)&&x.demo===ref.demo):null;
  const value=own?(same?mineKey(same):'snapshot'):(ref?.code||'');
  const custom=book.library.map(x=>option(mineKey(x),x.label+(x.demo?' · учебный':''),value)).join('');
  const local=(custom?'<optgroup label="Мои составы">'+custom+'</optgroup>':'')+
    (value==='snapshot'?option('snapshot',ref.label+' · копия партии',value):'');
  const groups=Object.entries(F.groups).map(([group,name])=>'<optgroup label="'+name+'">'+
    [...F.catalog.values()].filter(c=>c.group===group).map(c=>option(c.code,c.name,value)).join('')+'</optgroup>').join('');
  const from=a&&F.catalog.get(ref.code)?.family?'<label class="from"><span>Марка исходного металла</span><select id="from-'+i+'">'+
    option('','Неизвестна · ввести анализ',ref.from)+F.origins(ref.code).map(c=>option(c.code,c.name.replace(/^(Лом стали |Возврат )/,''),ref.from)).join('')+'</select></label>':'';
  return '<div class="feedTop"><label><span><b>'+(i+1)+'</b> Материал из справочника</span><select id="feed-'+i+'">'+
    option('',ref?'Перейти к ручному вводу':'Выбрать материал',value)+local+groups+'</select></label>'+
    '<button class="quiet" data-keep="'+i+'" aria-label="Сохранить состав строки '+(i+1)+' в проект">Сохранить состав</button></div>'+from+
    '<div class="feedHint" id="feedHint-'+i+'" hidden></div>';
}
function feedHint(v,r,i){
  const a=F.status(r,v.els),id='feedHint-'+i;
  show(id,!!a);
  if(!a)return;
  const unseen=Object.keys(a.values).filter(s=>!v.els.some(e=>e.id===s));
  const missing=a.missing.length?'<div class="missing">Уточните по партии — '+a.missing.join(', ')+'.</div>':'';
  const reset=a.edited&&Object.keys(a.values).length?'<button data-restore="'+i+'" class="quiet">Вернуть состав</button>':'';
  const outside=unseen.length?'<div class="notUsed">Вне расчёта · '+unseen.map(k=>{const x=v.inactive[k]?.chem[i].value??a.values[k];return k+' '+(x?esc(x)+' %':'—');}).join(' · ')+'</div>':'';
  html(id,'<strong>'+esc(a.origin)+'</strong> · '+esc(a.tip)+missing+outside+reset);
}
function libraryList(){
  set('libSummary','Мои составы · '+book.library.length);
  html('libList',book.library.map((a,i)=>'<div class="mineItem"><div><strong>'+esc(a.label)+(a.demo?' · учебный':'')+'</strong><br>'+
    Object.entries(a.values).map(([s,x])=>s+' '+esc(x)+' %').join(' · ')+'</div>'+
    '<button class="quiet" data-forget="'+i+'" aria-label="Убрать '+esc(a.label)+' из списка">Убрать</button></div>').join(''));
}
function changeFeed(i,id,value){
  const v=d(),r=v.rows[i],old=r.feed;
  if(id==='feed'&&!value){
    r.feed=null;delete r.role;dirty[book.active]=true;redraw();toast('Ручной ввод. Анализ и ручные правки сохранены. Проверьте карту по названию партии.');return;
  }
  let next;
  if(id==='restore'){
    if(!confirm('Восстановить видимые доли из справочника? Название партии, скрытые данные и инженерные параметры сохранятся.'))return;
    const data=F.resolve(old).values;
    r.chem.forEach((q,j)=>{q.value=data[v.els[j].id]??'';});
    dirty[book.active]=true;redraw();return;
  }
  else if(id==='from')next={code:r.feed.code,from:value};
  else if(value.startsWith('mine-'))next=structuredClone(book.library[Number(value.slice(5))]);
  else if(value==='snapshot')return;
  else next={code:value,from:''};
  const stale=Object.values(v.inactive).some(a=>a.chem[i].recovery||a.chem[i].value);
  const coefficients=!!r.alt||!!r.burn||!!r.yield||r.chem.some(q=>q.recovery)||Object.values(v.inactive).some(a=>a.chem[i].recovery);
  const demoRow=v.demo&&!old&&JSON.stringify(M.init(book.active,true).rows[i])===JSON.stringify(r);
  const manual=!old&&(stale||r.chem.some(q=>q.value)||r.name);
  const edited=old&&(F.status(r,v.els).edited||Object.entries(v.inactive).some(([s,a])=>
    a.chem[i].value!==(F.resolve(old).values[s]??'')&&a.chem[i].value));
  if((coefficients||edited||(!demoRow&&manual))&&
    !confirm('Заменить материал и его анализы? Ручные поправки к коэффициентам обоих процессов этой строки сбросятся. Подойдёт только карта нового материала. Запас, минимум и цена сохранятся.')){
    matrix();refresh();return;
  }
  F.replace(v,i,next);
  if(next.demo)v.demo=true;
  dirty[book.active]=true;redraw();
  const focusTo=id==='from'?'from-'+i:'feed-'+i;
  $(focusTo)?.focus({preventScroll:true});
  if(r.stock||r.price||r.min)toast('Проверьте запас, цену и минимум для выбранного материала.');
}
let saving=null;
function saveComposition(i){
  const v=d(),r=v.rows[i];
  const values=Object.fromEntries(v.els.map((e,j)=>[e.id,r.chem[j].value.trim()]).filter(([,x])=>x));
  saving={code:'mine',label:r.name.trim().slice(0,64),values,demo:v.demo};
  $('lotName').value=saving.label;
  set('savedValues',Object.entries(values).map(([s,x])=>s+' '+x+' %').join(' · ')||'Нет заполненных значений.');
  set('saveIssue','');set('savedKind',v.demo?'Учебный состав. При выборе расчёт будет помечен как учебный.':'Состав будет доступен на обеих вкладках проекта.');
  $('saveDialog').showModal();$('lotName').focus();$('lotName').select();
}
function keepComposition(){
  try{
    const item={...saving,label:$('lotName').value.trim()};
    if(!item.label)throw Error('Укажите название материала или партии.');
    M.checkFeed(item,true);
    const index=book.library.findIndex(x=>x.label.toLowerCase()===item.label.toLowerCase());
    if(index>=0){
      if(!confirm('Обновить состав в справочнике? Уже введённые партии сохранят свои значения.'))return;
      book.library[index]=item;
    }else{
      if(book.library.length>=100)throw Error('В проекте уже 100 составов. Уберите ненужные записи.');
      book.library.push(item);
    }
    $('saveDialog').close();matrix();refresh();toast('Состав добавлен в список. Сохраните проект перед закрытием.');
  }catch(e){set('saveIssue',e.message);}
}
function matrix(){
  libraryList();
  const v=d(),n=v.els.length;
  set('pasteHeaders',['Материал','Запас, кг','Цена, ₽/кг',...v.els.map(e=>e.id+', %')].join('  ·  '));
  $('batch').value=batches[book.active];
  show('batchError',false);
  show('feedDemo',plan());show('ironRef',plan());
  set('rowTitle',plan()?'Сырьё и присадки':'Материалы для доводки');
  $('matrix').style.setProperty('--n',n);
  $('matrix').classList.toggle('multi',n>3);
  html('matrix',
    v.rows.map((r,i)=>{
      const key='r-'+i+'-',suffix=', строка '+(i+1);
      function cell(id,title,val,hint,text=false,k=25,wide=false){
        return '<label><span>'+title+'</span>'+input(id,title+suffix,val,hint,text,wide&&val.length>6?'long':'',k)+'</label>';
      }
      return '<div class="lot" id="lot-'+i+'"><div class="lotQuick"><button data-ui="expand" data-lot="'+i+'" aria-expanded="false"><span id="brief-'+i+'"></span><span>Изменить</span></button></div><div class="lotFull">'+materialTop(r,i)+
        '<div class="lotTools">'+sel('role-'+i,'Назначение',W.roles,M.role(r))+'<button data-ui="assay" data-lot="'+i+'">Загрузить анализ</button></div>'+'<div class="mat" id="mat-'+i+'">'+cell(key+'name','Партия',r.name,'Партия '+(i+1),true,70)+
        cell(key+'stock','Запас, кг',r.stock,'кг')+cell(key+'price','Цена, ₽/кг',r.price,v.goal==='cost'?'₽':'—')+
        r.chem.map((q,j)=>cell('v-'+i+'-'+j,v.els[j].id+', %',q.value,'%',true,40,true)).join('')+
        del('removerow',i,'материал '+(i+1),v.rows.length===1)+'</div><div class="autoStrip"><div id="summary-'+i+'"></div><button class="quiet" data-rates="'+i+'">Угар и усвоение ↓</button></div></div></div>';
    }).join(''));
  button('plusRow',v.rows.length>=M.limRows);button('addRow',v.rows.length>=M.limRows);
}
function toggle(open){
  adv[book.active]=open;
  $('advanced').setAttribute('aria-expanded',String(open));show('extra',open);
}
function rateField(id,label){
  return '<label class="factor"><span>'+label+'</span>'+input(id,label,'','—')+'<small id="src-'+id+'"></small></label>';
}
function ratePanel(v){
  const opts={guide:'Справочные значения и свои карты',strict:'Требовать угар или карту',open:'Без карты — без общих потерь'};
  if(v.demo&&v.policy==='sample')opts.sample='Прежние учебные карты';
  return '<div class="ratesInfo">'+sel('policy','Источник коэффициентов',opts,v.policy)+
    '<div id="ruleBlock">'+sel('massRule','Как задавать потери массы',{auto:'Общий угар, если нет карт партий',parts:'Угар по партиям'},v.guide.basis)+'</div>'+
    '<p id="policyNote" class="hint"></p><details id="savedRates" class="metric"><summary id="rateCount"></summary><div id="cards"></div></details></div>'+
    '<p id="policyHelp" class="hint"></p>'+
    '<p class="hint">Измените любое поле для ручной поправки. Для возврата к автоматическому значению очистите поле и выйдите из него. Минимум задаёт обязательную навеску.</p>'+
    v.rows.map((r,i)=>'<div class="reco" id="reco-'+i+'"><div class="rateName"><strong id="rn-'+i+'"></strong><button data-backrow="'+i+'" class="quiet">К партии ↑</button></div>'+
      '<div class="rateOrigin" id="origin-'+i+'"></div><div class="recoGrid">'+
      rateField('burn-'+i,'Угар, %')+rateField('r-'+i+'-yield','Выход, %')+field('r-'+i+'-min','Минимум, кг',r.min,'0')+
      r.chem.map((q,j)=>rateField('k-'+i+'-'+j,'Усвоение '+v.els[j].id+', %')).join('')+'</div>'+
      '<p class="factorNotes" id="fact-'+i+'"></p><div class="rateActions"><button data-toheat="'+i+'" class="quiet">Угар всей шихты ↑</button><button data-record="'+i+'">Сохранить карту</button><button data-measure="'+i+'">По данным плавки</button><button class="quiet" data-reset="'+i+'">Вернуть авто</button></div></div>').join('');
}
function rateList(){
  const v=d(),items=book.cards.map((c,i)=>({c,i})).filter(o=>o.c.demo===v.demo);
  set('rateCount',(v.demo?'Мои учебные карты':'Мои карты')+' · '+items.length);
  html('cards','<p>Ключ карты — процесс и материал, включая исходную марку лома. Для разных печей и условий используйте отдельные проекты. Сохраните файл проекта до закрытия страницы.</p>'+
    items.map(({c,i})=>'<div class="mineItem"><div><strong>'+esc(c.name)+'</strong> · '+esc(M.processes[c.process])+'<br>'+
      'Угар '+K.dec(100-K.n(c.yield))+' %'+Object.entries(c.rec).map(([id,x])=>' · '+id+' '+esc(x)+' %').join('')+
      (c.ref?'<br>'+esc(c.ref):'')+'</div><button class="quiet" data-dropcard="'+i+'">Убрать</button></div>').join(''));
}
function syncRate(id,val,kind,edited,changed){
  const el=$(id);
  if(id!==changed&&el.value!==val)el.value=val;
  el.classList.toggle('manualRate',edited);set('src-'+id,kind);
}
function rateView(v,r,i,changed){
  const s=K.state(book,v,r),manual=s.changed?' · ручная правка':'';
  const facts=s.lines.filter(l=>l.fact),required=s.lines.filter(l=>l.required);
  const origin=s.pooled?(facts.length?'Справочное усвоение':'Общий баланс')+manual:
    s.card?s.type+(s.card.ref&&s.type!=='Учебная карта'?' · '+s.card.ref:'')+manual:
    s.hand?'Ручной ввод':s.assume?'Без карты · допущение':'Укажите угар партии';
  set('origin-'+i,M.processes[v.process]+' · '+origin);
  const box=$('reco-'+i);
  box.classList.toggle('chargeFactors',s.pooled);
  box.querySelector('[data-toheat]').hidden=!s.pooled;
  box.querySelector('[data-record]').hidden=s.pooled;
  box.querySelector('[data-measure]').hidden=s.pooled;
  for(const id of ['burn-'+i,'r-'+i+'-yield'])$(id).closest('label').hidden=s.pooled;
  syncRate('burn-'+i,s.pooled?'':s.loss,s.main,s.hand,changed);
  syncRate('r-'+i+'-yield',s.pooled?'':s.y,s.main,s.hand,changed);
  s.lines.forEach((q,j)=>syncRate('k-'+i+'-'+j,q.value,q.kind,q.edited,changed));
  const el=$('summary-'+i);
  el.classList.toggle('need',(!s.valid||!!required.length)&&K.n(r.stock)!==0);
  const portions=s.lines.filter(q=>q.explicit).map(q=>q.symbol+' '+q.value+' %');
  const same=s.lines.filter(q=>!q.explicit&&!q.required).map(q=>q.symbol);
  if(same.length&&s.valid)portions.push(same.join(', ')+(s.pooled?' по общему выходу':' по выходу'));
  const msg=[s.pooled?(s.valid?'':'Уточните общий угар'):s.valid?'Угар '+s.loss+' % · выход '+s.y+' %':'',
    portions.length?'Усвоение '+portions.join(', '):'',required.length?'Вручную · '+required.map(l=>l.symbol).join(', '):''].filter(Boolean).join(' · ');
  const scrap=facts.filter(l=>l.fact.note.includes('стального лома'));
  const notes=facts.filter(l=>!scrap.includes(l)).map(l=>l.fact.note+' — '+l.value+' %.');
  if(scrap.length)notes.unshift('Стальной лом и возврат в завалке · '+scrap.map(l=>l.symbol+' '+l.value+' %').join(', ')+'.');
  if(required.length)notes.push('Для '+required.map(l=>l.symbol).join(', ')+' нет подходящего ориентира. Введите значение по своим данным.');
  if(same.length&&s.valid&&v.policy==='guide')notes.push('Для '+same.join(', ')+' принято допущение по выходу. Сверьте по плавкам.');
  set('fact-'+i,notes.join(' '));show('fact-'+i,!!notes.length);
  html('summary-'+i,'<b>'+esc(origin)+'</b><span>'+esc(msg)+'</span>');
}

function rateSummary(){
  const v=d(),states=v.rows.map(r=>K.state(book,v,r));
  set('toStage',M.processes[v.process]+' · изменить ↑');
  const active=states.filter((s,i)=>K.n(v.rows[i].stock)>0);
  const unresolved=active.filter(s=>!s.valid).length,hand=active.filter(s=>s.changed).length;
  const maps=active.filter(s=>s.card).length;
  const fallback=active.filter(s=>s.assume).length;
  const txt=[maps?'по картам '+maps:'',hand?'с правками '+hand:'',unresolved?'нет данных '+unresolved:'',fallback?'без общих потерь '+fallback:''].filter(Boolean).join(' · ');
  if(K.scope(book,v).common)return 'общий угар '+(K.scope(book,v).loss?K.scope(book,v).loss+' %':'не указан')+(hand?' · с правками '+hand:'');
  return txt||'угар и усвоение';
}
let mapIndex=-1,measureIndex=-1;
function checkBalance(v,i,s){
  const r=v.rows[i];
  if(!r.chem.every(q=>q.value.trim()))return;
  const p=M.init('plan',false);
  p.target='1';p.goal='mass';p.els=v.els.map(e=>M.element(e.id,'','100'));
  const test=M.row(p.els.length,'Проверка партии','1','',r.chem.map(q=>q.value));
  test.yield=s.y;
  test.chem.forEach((q,j)=>q.recovery=s.lines[j].explicit?s.lines[j].value:'');
  p.rows=[test];M.parse(p);
}
function mapPreview(i){
  const v=d(),r=v.rows[i],s=K.state(book,v,r);
  const c=K.create(book,v,i,'');
  M.checkCard(c);checkBalance(v,i,s);
  mapIndex=i;
  set('mapTitle',M.processes[v.process]+' · '+c.name);
  set('mapValues','Угар '+s.loss+' % · выход '+s.y+' %. Усвоение '+s.lines.map(q=>q.symbol+' '+(q.explicit?q.value+' %':'по выходу')).join(', ')+'.');
  const exists=book.cards.find(x=>K.cardKey(x)===K.cardKey(c));
  $('mapRef').value=exists?.ref??'';
  set('mapNotice',(v.demo?'Учебная карта доступна только на учебных данных. ':'Карта будет применяться в этом проекте для выбранных процесса и материала. ')+
    (exists?'Обновятся видимые коэффициенты. Остальные элементы карты сохранятся. ':'')+'Ручные поправки других партий имеют приоритет.');
  set('commitMap',exists?'Заменить карту':'Сохранить карту');
  set('mapError','');$('mapDialog').showModal();$('mapRef').focus();
}
function commitMap(){
  try{
    const v=d(),i=mapIndex,c=K.create(book,v,i,$('mapRef').value);
    M.checkCard(c);checkBalance(v,i,K.state(book,v,v.rows[i]));K.save(book,c);
    const r=v.rows[i];r.yield='';r.burn='';r.chem.forEach(a=>a.recovery='');
    dirty[book.active]=true;$('mapDialog').close();rateList();refresh();toast('Карта применена. Сохраните проект, чтобы использовать её позже.');
  }catch(e){set('mapError',e.message);}
}
function startMeasure(i){
  measureIndex=i;
  const v=d(),r=v.rows[i],zero=v.process==='clean';
  set('calHeading',M.processes[v.process]+' · '+(r.name||'Партия '+(i+1)));
  html('measurement','<div class="measureMass">'+field('mb','В ванне до, кг',zero?'0':'')+field('mx','Внесено, кг','')+field('ma','В ванне после, кг','')+'</div>'+
    '<p class="hint">Для расчёта только угара оставьте пробы пустыми. Для усвоения укажите точную долю в навеске и анализ металла. Все доли в процентах по массе.</p>'+
    v.els.map((e,j)=>'<div class="measureEl"><strong>'+e.id+'</strong>'+field('mc-'+j,'В навеске',K.pct(r.chem[j].value)?r.chem[j].value:'')+
      (zero?'':field('mi-'+j,'До',''))+field('mf-'+j,'После','')+'</div>').join(''));
  $('mb').readOnly=zero;
  $('isolate').checked=false;set('calResult','Введите измеренные массы.');button('applyMeasure',true);
  $('calDialog').showModal();$(zero?'mx':'mb').focus();
}
function readMeasure(){
  const v=d(),zero=v.process==='clean',basis={before:$('mb').value,after:$('ma').value,charge:$('mx').value};
  if(!zero&&!(K.n(basis.before)>0))throw Error('Укажите фактическую массу металла до добавления.');
  const x=K.measure({...basis,initial:'',final:'',content:''}),rec={};
  let sumIn=0,sum0=0,sum1=0,entered=0,lost=0;
  v.els.forEach((e,j)=>{
    const initial=zero?'':$('mi-'+j).value,final=$('mf-'+j).value,content=$('mc-'+j).value;
    if(!initial.trim()&&!final.trim())return;
    try{
      const q=K.measure({...basis,initial,final,content});
      rec[e.id]=q.recovery;
      const amount=K.n(basis.charge)*K.n(content)/100;
      const gain=(K.n(basis.after)*K.n(final)-K.n(basis.before)*(zero?0:K.n(initial)))/100;
      sumIn+=K.n(content);sum0+=zero?0:K.n(initial);sum1+=K.n(final);entered+=gain;lost+=amount-gain;
    }catch(ex){throw Error(e.id+' — '+ex.message);}
  });
  const diff=K.n(basis.after)-K.n(basis.before);
  if(Math.max(sumIn,sum0,sum1)>100+1e-8||entered>diff+1e-8||lost>K.n(basis.charge)-diff+1e-8)throw Error('Суммарный баланс элементов несовместим с измеренными массами.');
  return {...x,rec};
}
function previewMeasure(){
  try{
    const c=readMeasure();
    set('calResult','Угар '+c.burn+' % · выход '+c.yield+' %'+Object.entries(c.rec).map(([k,v])=>' · усвоение '+k+' '+v+' %').join(''));
    button('applyMeasure',!$('isolate').checked);return c;
  }catch(e){set('calResult',e.message);button('applyMeasure',true);return null;}
}
function applyMeasure(){
  const c=previewMeasure();if(!c||!$('isolate').checked)return;
  const v=d(),r=v.rows[measureIndex];
  r.burn=c.burn;r.yield='';
  v.els.forEach((e,j)=>{if(Object.hasOwn(c.rec,e.id))r.chem[j].recovery=c.rec[e.id];});
  $('calDialog').close();dirty[book.active]=true;refresh();
  toast('Обновлены угар и усвоение рассчитанных элементов. Остальные поля сохранены. Проверьте баланс и сохраните карту.');
}
function rateAction(b){
  const a=b.dataset,v=d();
  if(refAction(b,v))return true;
  if(b.id==='toStage'){focus('process');return true;}
  if('rates' in a){
    toggle(true);focus(K.scope(book,v).common?'k-'+a.rates+'-0':'burn-'+a.rates);return true;
  }
  if('backrow' in a){focus('feed-'+a.backrow);return true;}
  if('record' in a){mapPreview(+a.record);return true;}
  if('measure' in a){startMeasure(+a.measure);return true;}
  if('reset' in a){
    const r=v.rows[+a.reset];
    r.burn='';r.yield='';r.chem.forEach(q=>q.recovery='');
    dirty[book.active]=true;refresh();toast('Видимые поля возвращены к подстановке для текущего процесса.');return true;
  }
  if('dropcard' in a){
    if(confirm('Удалить карту из проекта? Для партий без ручных правок изменится расчёт.')){
      book.cards.splice(+a.dropcard,1);dirty[book.active]=true;rateList();refresh();
    }
    return true;
  }
  if(b.id==='cancelMap'){$('mapDialog').close();return true;}
  if(b.id==='commitMap'){commitMap();return true;}
  if(b.id==='cancelMeasure'){$('calDialog').close();return true;}
  if(b.id==='applyMeasure'){applyMeasure();return true;}
  return false;
}


function advanced(){
  const v=d();
  html('extra','<div class="pair">'+field('step','Шаг весов, кг',v.step,'Без округления')+
    (plan()?field('tol','Допуск массы ±, кг',v.tol,'0')+field('cap','Предел по расплаву, кг',v.cap,'Без проверки'):'')+
    field('ref','№ плавки, карта или условия',v.ref,'Для отчёта',true,'full',100)+'</div>'+
    ratePanel(v));
  rateList();
  toggle(adv[book.active]);
}
function chart(a){
  const span=a.hi-a.lo;
  const left=span>0?Math.max(0,Math.min(100,100*(a.from-a.lo)/span)):50;
  const w=span>0?Math.max(0,Math.min(100-left,100*(a.to-a.from)/span)):0;
  return '<div class="an" title="'+M.names[a.id]+'"><strong>'+a.id+'</strong><div class="track"><span class="band" aria-hidden="true"><i style="left:'+left+'%;width:calc('+w+'% + 10px)"></i></span><span><span>'+(a.hasLo?f(a.lo,6):'—')+'</span><span>'+(a.hasHi?f(a.hi,6):'—')+'</span></span></div>'+
    '<b>'+range(a.from,a.to,6)+' %'+(sample()?'<span>Было '+f(a.initial,6)+' %</span>':'')+'</b></div>';
}
// Выбор относится к одному расчёту. Поля заказа и сохранённые настройки печи остаются прежними.
let advice=null,failed=null;
const pickInputs=new WeakMap(),priorAssay=new WeakMap();
const massValue=x=>f(x,Math.abs(x)<1?12:10)+' кг';
const massSmall=x=>x>0&&x<1?f(x*1000,10)+' г':massValue(x);
const deltaText=value=>{const x=Math.abs(value-Math.round(value*1e9)/1e9)<1e-11?Math.round(value*1e9)/1e9:value;return (x<0?'−':x>0?'+':'')+massSmall(Math.abs(x));};
const targetLabel=v=>v.mode==='plan'?(v.pick?v.pick.replace('.',',')+' (задано '+v.target+')':v.target):v.base;
function pickKey(v){
  const {goal,ref,pick,treat,heatLink,...basis}=v;
  return JSON.stringify([{...basis,rows:basis.rows.map(({price,...q})=>q)},book.lining.plan,book.cards]);
}
function trackChoice(v){
  advice=null;
  if(!v.pick)return;
  const now=pickKey(v);
  if(pickInputs.has(v)&&pickInputs.get(v)!==now){
    try{if(K.use(M,book,v,false).ok){pickInputs.set(v,now);return;}}catch{}
    delete v.pick;pickInputs.delete(v);
    if(!priorAssay.has(v))toast('Данные изменились. Расчёт снова ведётся по исходному заданию.');
  }else pickInputs.set(v,now);
}
function scaleEstimate(v){
  if(!plan()||pending(v)||!v.step.trim()||v.pick||selectedRows(v).length)return null;
  const h=K.scope(book,v);
  if(!h.common||!K.pct(h.loss,0,99.999))return null;
  const xs=M.scalePreview(K.n(v.target),v.process==='clean'?0:K.n(v.base),K.n(v.step),1-K.n(h.loss)/100,v.cap.trim()?K.n(v.cap):1e6,v.tol.trim()?K.n(v.tol):0);
  return xs[0]||null;
}
function whySteps(v){
  const x=scaleEstimate(v);
  return x?'<div class="earlyMass">По шагу весов ближе всего '+(v.finish?'до обработки ':'')+'<b>'+massValue(x.liquid)+'</b> ('+deltaText(x.delta)+'). Ориентировочно нужно '+massValue(x.gross)+' шихты. После выбора сырья проверим состав и запасы.</div>':'';
}
function massPanel(a){
  const n=a.near,{target,step,common,options,tol,certain}=n,one=options[0];
  const order=d().finish;
  const post=order&&basisOf(d())==='after';
  const tie=certain&&options.length===2&&(order&&basisOf(d())==='after'?Math.abs(Math.abs(one.final-K.n(order.goal))-Math.abs(options[1].final-K.n(order.goal)))<1e-9:Math.abs(one.delta)===Math.abs(options[1].delta));
  const title=!certain?'Доступная масса расплава':tie?'Оба варианта одинаково близки':'Ближайшая масса расплава';
  const h=K.scope(book,d());
  const origin=h.common&&!h.own?'справочном ':'';
  const why=a.reason==='Состав недостижим'?'При исходной массе не выполняются требования к составу. Ниже показаны варианты для тех же партий.':a.gridGap?'Шаг весов '+massSmall(step)+(common===null?', выход зависит от партии.':'. При '+origin+'угаре '+f(100*(1-common),6)+' % один шаг даёт '+massSmall(step*common)+' расплава.')+' Нельзя получить '+(tol?'':'ровно ')+massValue(target)+(post?' до обработки':'')+(tol?' с допуском ±'+massSmall(tol):'')+'.':
    a.reason==='Недостаточно сырья'||a.reason==='Превышение массы'?esc(a.issues[0]):
    'Для '+massValue(target)+' с текущими ограничениями подходящих навесок не найдено. Шаг весов '+massSmall(step)+'.';
  return '<section class="massPanel" aria-label="Подбор массы"><h3>'+(post?'Готовый чугун после обработки':order?'Масса до обработки':title)+'</h3><p>'+(post?'Заказ '+massValue(K.n(order.goal))+' после обработки. ':'')+why+'</p>'+
    options.map(({liquid,delta,value,gross,final},i)=>{
      const label=massValue(liquid),verb=i||tie?'Выбрать':'Принять';
      if(post&&Number.isFinite(final)){
        const diff=deltaText(final-K.n(order.goal));
        return '<div class="massRow order15'+(!i&&!tie?' firstMass':'')+'"><div><b>'+massValue(final)+'</b><span>К заказу '+diff+'</span><small>Шихта '+massValue(gross)+' · в печи '+label+'</small></div>'+
          navButton('acceptMass',verb,!i&&!tie?'primary':'','data-value="'+value+'" aria-label="'+verb+' '+massValue(final)+' готового чугуна"')+'</div>';
      }
      return '<div class="massRow'+(!i&&!tie?' firstMass':'')+'"><div><b>'+label+'</b><span>'+deltaText(delta)+'</span>'+
        (common===null?'':'<small>Шихта '+massValue(gross)+'</small>')+(final?'<small>После обработки '+massValue(final)+(basisOf(d())==='after'?' · к заказу '+deltaText(final-K.n(order.goal)):'')+'</small>':'')+'</div>'+
        navButton('acceptMass',verb,!i&&!tie?'primary':'','data-value="'+value+'" aria-label="'+verb+' '+label+' расплава"')+'</div>';
    }).join('')+
    '<p class="massNote">'+(certain?'':'Поиск ограничен. Может быть вариант ближе. ')+
    'Учтены составы и запасы. Исходное задание сохранится. Выбор можно отменить.</p></section>';
}
function pickedMessage(r){
  if(!r?.pick)return '';
  if(r.after&&!r.after.before)return 'Выбрано после обработки '+massValue(r.after.end)+' · к заказу '+deltaText(r.after.delta)+'. В печи '+massValue(r.liquid)+'.';
  return (r.after?'До обработки задано ':'Задано ')+massValue(r.requested)+(r.allowed?' ± '+massSmall(r.allowed):'')+'. Выбрано '+massValue(r.target)+' ('+deltaText(r.offset)+').';
}
function pickedPanel(r){
  if(!d().pick)return '';
  return betterPanel15(r)+'<div class="massPicked"><span>'+esc(pickedMessage(r)||'Выбранная масса требует повторной проверки.')+'</span>'+
    navButton('cancelMass','Отменить выбор','quiet')+'</div>';
}
function changeMass(b){
  const v=d();if(!plan())return;
  if(b.dataset.ui==='acceptMass'){
    const option=advice?.near.options.find(x=>x.value===b.dataset.value);
    if(!option)return;
    const test=K.use(M,book,{...v,pick:option.value});
    if(!test.ok){toast('Не удалось подтвердить навески. Сверьте исходные данные.');return;}
    v.pick=option.value;
  }else{
    delete v.pick;pickInputs.delete(v);
    if(quick&&stage>2)stage=1;
  }
  dirty.plan=true;refresh();
  if(quick&&stage===1&&result?.after&&v.pick){wantRun=false;overview();return;}
  if(wantRun&&result&&v.pick){continueRun();return;}
  const panel=$(quick&&stage===1?'live':'result');
  panel.scrollIntoView({block:'nearest'});
  panel.querySelector('button')?.focus({preventScroll:true});
}
function scales(){
  const v=d();
  panel('Шаг весов и допуск',
    '<p>Введите шаг с ваших весов. Например, для 100 г укажите 0,1 кг.</p><div class="pair">'+
    field('oneStep','Шаг весов, кг',v.step,'Без округления')+field('oneTol','Допуск расплава ±, кг',v.tol,'0')+'</div>'+
    '<p class="hint">Можно оставить допуск нулевым. Если точная масса недостижима, калькулятор проверит соседние варианты. Это разовая настройка.</p>'+
    '<div class="stockBar">'+navButton('useScales','Применить','primary')+navButton('close','Отмена','quiet')+'</div>');
  $('oneStep').focus();$('oneStep').select();
}
function applyScales(){
  const v=d(),step=$('oneStep').value.trim(),tol=$('oneTol').value.trim();
  if(step&&!K.pct(step,.001,1e6))throw Error('Введите шаг от 0,001 до 1 000 000 кг или оставьте поле пустым.');
  if(tol&&(!K.pct(tol,0,1e6)||(K.n(v.target)>0&&K.n(tol)>=K.n(v.target))))throw Error('Допуск должен быть неотрицательным и меньше цели.');
  v.step=step;v.tol=tol;dirty.plan=true;dismiss();redraw();
}
function loadMassExample(){
  const v=M.init('plan',true);
  Object.assign(v,{policy:'guide',step:'0,1',tol:'',target:'1000',cap:'1200',goal:'margin'});
  G.apply(v,'20Л','',false);
  ['metal-20','metal-35','ФМн90А','ФС65'].forEach((code,i)=>{
    F.replace(v,i,{code,from:''});
    Object.assign(v.rows[i],{stock:['900','250','8','8'][i],price:''});
  });
  book.plan=v;
}

function output(r){
  const active=r.used.filter(a=>a.x>1e-10);
  const title=r.plan?'Всего взвесить':'Добавить к расплаву';
  const tags=r.demo?'Учебный пример':'Предварительно';
  let memo=[];
  if(book.lining[book.active])memo.push('Футеровка — '+liningNames[book.lining[book.active]].toLowerCase()+'.');
  if(r.selection?.group==='cast'&&!r.selection.condition)memo.push('Требования к сере и фосфору проверьте отдельно.');
  if(r.selection)memo.push('Соответствие всей марке требует отдельной проверки.');
  if(!r.exact)memo.push('Допустимый вариант. Поиск ограничен, оптимальность не доказана.');
  if(!r.step)memo.push('Расчёт без шага весов. Перед взвешиванием задайте шаг в параметрах.');
  if(r.assumed)memo.push('Для партий без карты или заданного выхода приняты нулевые общие потери.');
  if(r.follows&&r.pooled)memo.push('«По общему выходу» — допущение для элементов без своего коэффициента.');
  if(r.follows&&!r.pooled)memo.push('Где усвоение не задано отдельно, принято значение выхода партии.');
  if(r.demo&&r.used.some(a=>a.lossBasis==='Учебная карта'))memo.push('Условные коэффициенты примера. Для производства не применять.');
  if(!r.cap)memo.push('Вместимость печи не указана.');
  if(r.used.some(a=>a.source))memo.push('Сверьте составы сырья с анализами партий.');
  if(r.used.some(a=>a.coupled))memo.push('Верхние доли ограничены остатком до 100 % после учёта других минимумов.');
  if(r.intervals)memo.push('Для интервалов состава проверены обе границы.');
  if(r.tol&&Math.abs(r.liquid-r.target)>1e-7)memo.push('Масса отличается от цели в пределах заданного допуска.');
  const amount=f(r.gross,6), gross=amount+' кг';
  const noAdd=r.hasBase&&active.length===0;
  const wasOpen=!!$('audit')?.open;
  const audit='<details class="metric" id="audit"'+(wasOpen?' open':'')+'><summary>Баланс массы и элементов</summary>'+
    '<p>Исходно '+f(r.base,7)+' кг. Новые материалы '+f(r.gross,7)+' кг. Потери '+f(r.loss,7)+' кг. Итог '+f(r.liquid,7)+' кг.</p>'+
    r.analysis.map(a=>'<p>'+M.names[a.id]+' · '+range(a.kgLo,a.kgHi,8)+' кг в расплаве.</p>').join('')+
    '<p>'+(r.step?'Шаг взвешивания '+f(r.step,6)+' кг. ':'Массы непрерывны. ')+(r.plan?'Допуск ± '+f(r.tol,6)+' кг. ':'')+'Затраты включают только новые навески.</p></details>';
  const bar=noAdd?'':'<div class="bar" aria-hidden="true">'+active.map(a=>'<i style="background:'+colors[a.i]+';flex:'+a.x+'"></i>').join('')+'</div>';
  html('result','<div class="badgeLine"><h2>'+title+'</h2><span class="tag">'+tags+'</span></div><div id="large">'+amount+' <small>кг</small></div>'+
    '<p class="caption">'+(noAdd?'Исходный металл уже в заданных границах.':'Жидкий металл после '+(r.plan?'плавки':'доводки')+' — <strong>'+f(r.liquid,6)+' кг</strong>.')+'</p>'+
    pickedPanel(r)+
    (r.selection?'<div class="origin"><b>'+esc(r.selection.title)+'</b><br>'+esc(r.selection.summary)+'</div>':'')+
    (r.pooled?'<div class="guideLine"><b>Угар всей шихты '+esc(r.heat.loss)+' %</b> · '+(r.heat.own?'задан вручную':'справочно')+'<br>'+esc(r.heat.condition)+'</div>':
      r.referenceUsed?'<div class="guideLine">Справочное усвоение · '+esc(r.heat.condition)+'</div>':'')+
    (r.loss>1e-8?'<div class="net"><span>Потери новых материалов</span><b>'+f(r.loss,6)+' кг</b></div>':'')+
    (active.length&&plan()?navButton('pro22','Рассчитать плавку','primary','id="pro22"'):'')+(active.length?navButton('fixedJob21','Проверить фиксированные навески','quiet','id="fixedJob21"'):'')+bar+active.map(a=>'<div class="resultRow"><i style="background:'+colors[a.i]+'"></i><span>'+esc(a.name)+'</span><b>'+f(a.x,7)+' кг</b></div>').join('')+
    '<div class="totalRow"><span>Стоимость материалов</span><b id="total">'+(r.cost===null?'Цены не заданы':f(r.cost,2)+' ₽')+'</b></div>'+
    '<div class="chemHead"><h3>Прогноз состава</h3><span class="ok">В заданных границах</span></div>'+
    r.analysis.map(chart).join('')+audit+(memo.length?'<p class="explain">'+memo.join(' ')+'</p>':''));
  set('jump','К результату · '+gross);set('peek',title+' '+gross+' ↓');
}
function refresh(changed=''){
  if(checkedTreatment&&checkedTreatment.key!==flowKey())checkedTreatment=null;
  const v=d();
  const assay=/^(v-\d+-\d+|e-\d+-(initial|lo|hi))$/.test(changed);
  if(assay&&v.pick)priorAssay.set(v,{field:changed,value:v.pick});
  const prev=priorAssay.get(v);
  if(prev&&prev.field!==changed)priorAssay.delete(v);
  if(assay&&!v.pick&&prev?.field===changed){
    try{if(K.use(M,book,{...v,pick:prev.value},false).ok){v.pick=prev.value;pickInputs.set(v,pickKey(v));}}catch{}
  }
  trackChoice(v);
  describe();
  show('demoLabel',v.demo);show('demoNote',v.demo);
  for(const a of document.querySelectorAll('[aria-invalid]'))a.removeAttribute('aria-invalid');
  v.rows.forEach((r,i)=>{
    $('mat-'+i).classList.toggle('off',!!r.stock.trim()&&Number(r.stock.replace(',','.'))===0);
    set('rn-'+i,r.name||'Материал '+(i+1));feedHint(v,r,i);rateView(v,r,i,changed);
  });
  const summ=['Шаг весов '+(v.step.trim()?v.step+' кг':'не задан')];
  if(plan())summ.push('допуск ± '+(v.tol||0)+' кг','предел '+(v.cap?v.cap+' кг':'не задан'));
  summ.push(rateSummary());refView(v,changed);
  set('extrasSummary',summ.join(' · '));
  result=null;problem='';failed=null;
  try{
    const lin=book.lining[book.active],heat=K.scope(book,v);
    if(heat.relevant&&!heat.iron&&v.guide.steel==='basic'&&lin&&lin!=='b')
      throw Object.assign(Error('Выбрана основная футеровка для усвоения, но в настройках печи указан другой тип. Сверьте условия ввода с картой плавки.'),{field:'steelCase'});
    if(G.info(v)?.group==='cast'&&v.variant&&['a','b'].includes(lin)&&lin!==v.variant[0])
      throw Object.assign(Error('Футеровка и выбранный процесс выплавки не согласованы. Сверьте требования для серы и фосфора по карте и чертежу.'),{field:'variant'});
    if(needWall(v))throw Object.assign(Error('Подтвердите толщину стенки отливки по чертежу.'),{field:'variant'});
    const r=runBalance(v,true);
    failed=r.ok?null:r;
    if(r.ok){result=r;annotate(r);output(r);addAfter(r);}
    else if(r.near){
      advice=r;
      html('result',massPanel(r));
      set('jump','К выбору массы');set('peek','Выбрать массу ↓');
    }
    else{
      html('result','<h2 class="statusBad">'+esc(r.reason)+'</h2><div class="bad">'+r.issues.map(s=>'<p>'+esc(s)+'</p>').join('')+'</div><p class="hint">'+esc(r.tip)+'</p>');
      set('jump',r.reason);set('peek',r.reason+' ↓');
    }
  }catch(error){
    result=null;problem=error.field||'';
    if(problem&&$(problem))$(problem).setAttribute('aria-invalid','true');
    const msg=esc(error.message);
    html('result','<h2 class="statusBad">Проверьте данные</h2><div class="bad">'+msg+'</div><p class="hint">Расчёт появится после ввода всех обязательных значений. Неизвестный состав нельзя заменять нулём.</p>'+(problem?'<button id="problem">Перейти к полю</button>':''));
    set('jump','Проверить ввод');set('peek','Проверить ввод ↓');
  }
  if(!result&&v.pick)$('result').insertAdjacentHTML('afterbegin',pickedPanel(null));
  ['excel','paper','handover'].forEach(id=>button(id,!result));
  if(result)document.dispatchEvent(new Event('charge:calculated'));
  show('handover',plan());button('adopt',false);
  updateWorkshop(changed);
  $('output').classList.toggle('short',$('output').offsetHeight<innerHeight-22);
}
function redraw(){
  for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(book.active===b.dataset.mode));
  params();targets();matrix();advanced();refresh();
}
function storeInput(el){
  const v=d(),[type,i,j]=el.id.split('-'),val=el.value;
  if(el.id==='target'&&isIron(v)){setOrder(v,val,basisOf(v));dirty.plan=true;refresh(el.id);return;}
  if(el.id==='wallMm'){wallInput(el);return;}
  if(refInput(el,v))return;
  if(type==='qCap'||type==='qStep'||type==='qTol'){
    const id=type==='qCap'?'cap':type==='qTol'?'tol':'step';$(id).value=val;v[id]=val;dirty[book.active]=true;refresh(el.id);return;
  }
  if(type==='role'){v.rows[i].role=val;dirty[book.active]=true;refresh();return;}
  if(el.id==='batch'){batches[book.active]=val;show('batchError',false);return;}
  if(type==='process'){if(v.process!==val&&(v.finish||v.estimate||v.treat&&!linked()))routeChange(v);K.switchStage(v,val);}
  else if(type==='policy')v.policy=val;
  else if(type==='burn'){v.rows[i].burn=val;v.rows[i].yield='';}
  else if(type==='e')v.els[i][j]=val;
  else if(type==='r'){if(j==='stock')delete v.rows[i].outside;v.rows[i][j]=val;if(j==='yield')v.rows[i].burn='';}
  else if(type==='v'||type==='k'){
    v.rows[i].chem[j][type==='v'?'value':'recovery']=val;
    if(type==='v')el.classList.toggle('long',val.length>6);
  }else if(['goal','target','base','cap','grade','ref','process','tol','step'].includes(type))v[type]=val;
  else return;
  dirty[book.active]=true;
  if(type==='process'){params();targets();advanced();$('process').focus({preventScroll:true});}
  if(type==='goal')matrix();
  refresh(el.id);
}
function save(blob,title){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=title;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),12000);
}
function focus(id){
  if(!id||!$(id))return;
  reveal(id);
  if($('extra').contains($(id)))toggle(true);
  $(id).focus({preventScroll:true});$(id).scrollIntoView({block:'center'});
}
function batchImport(){
  const v=d(), lines=$('batch').value.replace(/\r/g,'').split('\n').filter(line=>line.trim());
  const fail=message=>{set('batchError',message);show('batchError',true);};
  if(!lines.length||lines.length>M.limRows)return fail('Вставьте от 1 до 12 строк без заголовков.');
  const next=[];
  for(const [i,line] of lines.entries()){
    const cells=line.split('\t').map(s=>s.trim());
    const lead='Строка '+(i+1)+'. ';
    if(cells.length!==3+v.els.length)return fail(lead+'Ожидается столбцов — '+(3+v.els.length)+'. Получено — '+cells.length+'.');
    const [name,stock,price,...values]=cells;
    if(!name||name.length>70||next.some(r=>r.name.toLowerCase()===name.toLowerCase()))return fail(lead+'Укажите уникальное название длиной до 70 знаков.');
    const r=M.row(v.els.length,name,stock,price,values);
    try{
      const probe=M.init('plan',false);
      probe.target='1';probe.goal=v.goal;probe.els=v.els.map(e=>M.element(e.id,'','100'));probe.rows=[r];
      M.parse(probe);
    }catch(err){return fail(lead+err.message);}
    next.push(r);
  }
  if(!confirm('Заменить список партий и сбросить их ручные поправки? Общий угар и карты сохранятся. Строк в новом списке — '+next.length+'. Проверьте порядок элементов — '+v.els.map(e=>e.id).join(', ')+'.'))return;
  v.rows=next;for(const a of Object.values(v.inactive))a.chem=next.map(()=>({value:'',recovery:''}));dirty[book.active]=true;batches[book.active]='';$('pasteBox').open=false;
  redraw();toast('Партии загружены. Проверьте выход и усвоение.');
}
function act(b){
  if(do22(b)||do21(b))return;
  const v=d(),key=book.active;
  if(b.dataset.ui){workAction(b);return;}
  if(b.id==='handover'){handover();return;}
  if(b.id==='problem')reveal(problem);
  if(b.id==='toFeeds'&&quick){navigate(2);return;}
  if(['editSource','toFactors','toStage'].includes(b.id)||b.dataset.rates!==undefined)professional();
  if(rateAction(b))return;
  if(b.dataset.mode){
    if(b.dataset.mode===key)return;
    captureHeat();if(b.dataset.mode==='trim')pairProbe();targetsOpen=false;stage=1;book.active=b.dataset.mode;alert('');redraw();return;
  }
  if('keep' in b.dataset){saveComposition(+b.dataset.keep);return;}
  if('restore' in b.dataset){changeFeed(+b.dataset.restore,'restore','');return;}
  if('forget' in b.dataset){
    if(confirm('Убрать состав из справочника проекта? Взятые из него партии останутся в расчёте.')){
      book.library.splice(+b.dataset.forget,1);matrix();refresh();
    }
    return;
  }
  if('removeel' in b.dataset){
    const i=+b.dataset.removeel;
    if(v.els.length===1||!confirm('Удалить '+v.els[i].id+' из задания и анализов всех партий этой вкладки?'))return;
    v.rows.forEach(r=>{if(r.alt)delete r.alt.rec[v.els[i].id];});
    v.els.splice(i,1);v.rows.forEach(r=>r.chem.splice(i,1));dirty[key]=true;redraw();return;
  }
  if('removerow' in b.dataset){
    if(v.rows.length===1||!confirm('Удалить материал и его параметры с этой вкладки?'))return;
    for(const a of Object.values(v.inactive))a.chem.splice(+b.dataset.removerow,1);
    v.rows.splice(+b.dataset.removerow,1);dirty[key]=true;redraw();return;
  }
  switch(b.id){
    case 'feedDemo':referenceExample(false);break;
    case 'toFeeds':$('materials').scrollIntoView();break;
    case 'cancelLot':$('saveDialog').close();break;
    case 'storeLot':keepComposition();break;
    case 'ironDemo':ironDemo();break;
    case 'restoreGrade':case 'gradeMore':changeGrade(b.id);break;
    case 'applyBatch':batchImport();break;
    case 'fresh':case 'demo':
      if(dirty[key]&&!confirm('Заменить данные только этой вкладки? Несохранённые изменения на ней будут потеряны.'))return;
      captureHeat();stage=1;targetsOpen=false;book[key]=M.init(key,b.id==='demo');book[key].policy=b.id==='demo'?'open':'guide';book.lining[key]='';if(b.id==='fresh')applyPreset();dirty[key]=false;adv[key]=false;batches[key]='';alert('');redraw();break;
    case 'advanced':if(quick){professional();toggle(true);$('advanced').scrollIntoView();}else toggle(!adv[key]);break;
    case 'plusEl':
      if(v.els.length>=M.limEls||!$('choose').value)return;
      F.complete(v);G.columns(v,[...v.els,M.element($('choose').value)]);dirty[key]=true;redraw();focus('e-'+(v.els.length-1)+'-lo');break;
    case 'addRow':case 'plusRow':
      if(v.rows.length>=M.limRows)return;
      for(const a of Object.values(v.inactive))a.chem.push({value:'',recovery:''});
      v.rows.push(M.row(v.els.length));dirty[key]=true;redraw();focus('r-'+(v.rows.length-1)+'-name');break;
    case 'adopt':
      if(v.rows.some(r=>r.feed?.demo))throw Error('В списке есть учебный состав. Выберите рабочую партию или перейдите к ручному вводу и проверьте анализ.');
      if(!dirty[key]){toast('Сначала замените учебные данные своими или начните новый расчёт.');return;}
      if(confirm('Проверены границы, все партии, массы, составы, цены и коэффициенты? Условных данных больше нет? Учебные карты отключатся.')){v.demo=false;if(v.policy!=='guide')v.policy='strict';redraw();}break;
    case 'problem':focus(problem);break;
    case 'back':$('tool').scrollIntoView();break;
    case 'peek':case 'jump':$('result').scrollIntoView({block:'start'});break;
    case 'open':$('file').click();break;
    case 'save':{
      M.project(book);
      const file=new Blob([JSON.stringify(book)],{type:'application/json'});
      if(file.size>2000000)throw Error('Проект превышает 2 МБ. Сократите список составов или карт.');
      save(file,'Калькулятор металлурга — проект.json');break;
    }
    case 'paper':if(result){includeDifferences();forOperator=false;html('print',R.print(result));window.print();}break;
    case 'excel':
      includeDifferences();if(result)save(window.meltWorkbook(R.tables(result)),(plan()?'Расчёт шихты':'Доводка по пробе')+(v.demo?' — учебный пример':'')+'.xlsx');break;

  }
}
$('edit').addEventListener('change',e=>{
  const {id,value}=e.target;
  if(id==='gradePick'||id==='variant')changeGrade(id,value);
  const k=id.match(/^(feed|from)-(\d+)$/);
  if(k)changeFeed(+k[2],k[1],value);
});
$('edit').addEventListener('input',e=>storeInput(e.target));
document.addEventListener('click',e=>{
  const menu=document.querySelector('.pages');
  if(!menu.contains(e.target)||e.target.closest('a'))menu.open=false;
  const more=document.querySelector('.moreTools');if(!more.contains(e.target)||e.target.closest('button'))more.open=false;
  const b=e.target.closest('button');
  if(!b||b.disabled)return;
  try{act(b);}catch(err){if($('workPanel').open)return errPanel(err.message);toast('Действие не выполнено. '+err.message);}
});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'){document.querySelector('.pages').open=false;document.querySelector('.moreTools').open=false;}});
$('calDialog').addEventListener('input',previewMeasure);
$('extra').addEventListener('focusout',e=>{
  if(e.target.closest('.factor')&&!e.target.value){
    const v=d(),i=+e.target.id.split('-')[1];if(v.rows[i])rateView(v,v.rows[i],i,'');
  }
});
$('lotName').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();keepComposition();}});
$('file').addEventListener('change',async e=>{
  const file=e.target.files[0];if(!file)return;e.target.value='';
  try{
    if(file.size>2000000)throw new Error('Размер проекта превышает 2 МБ.');
    const loaded=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
    if(loaded?.kind==='ural-economy'){ecoOpen31(loaded);return;}
    if(loaded?.kind==='ural-heat'){restore22(loaded);return;}
    const obj=M.project(loaded);
    if((dirty.plan||dirty.trim||book.library.length||book.cards.length||book.lots.some(l=>!l.demo))&&!confirm('Открыть файл вместо текущих вкладок и карт? Склад из файла объединится с местным. Одноимённые партии будут обновлены.'))return;
    captureHeat();loadBook(obj);dirty={plan:true,trim:true};adv={plan:false,trim:false};batches.plan='';batches.trim='';redraw();alert('Проект открыт. Расчёт выполнен заново по сохранённым исходным данным.');$('tool').scrollIntoView();
  }catch(err){toast('Проект не загружен. '+(err instanceof SyntaxError?'Проверьте формат JSON.':err.message));}
});
$('inductionControls').addEventListener('focusout',e=>{
  if(e.target.id==='heatBurn'&&!e.target.value.trim())refView(d(),'');
});
window.addEventListener('beforeprint',()=>!document.body.classList.contains('color26')&&html('print',$('eco31').open?paper31():($('workPanel').open&&(print22()||print21()||print20()))||flowPrint||(forOperator&&result?ticket(result,true):R.print(result))));
window.addEventListener('afterprint',()=>{forOperator=false;flowPrint='';});
window.addEventListener('resize',()=>{$('output').classList.toggle('short',$('output').offsetHeight<innerHeight-22);});

// Общий проект обоих представлений. Отдельного дублирующего набора полей нет.
const W=window.Shop,A=window.Assay;
const localKey='ui.melt.v12.',clone=x=>structuredClone(x);
let quick=true,stage=1,openCompare=false,openTicket=false,forOperator=false,ready=false,advancedHeat=false,targetsOpen=false;
let archive=[],recent=null,remembering=true,storageOK=true,last='',draftTimer,checks={},operatorKey='',compareKey='',alternatives=[];
let measuring=[],importIndex=-1,importRows=null,exam=null,serial=0;
const navButton=(key,title,cls='',more='')=>'<button data-ui="'+key+'" class="'+cls+'" '+more+'>'+esc(title)+'</button>';
function getData(key,otherwise){
  try{
    const value=localStorage.getItem(localKey+key);
    const legacy=localStorage.getItem(localKey+'started')===null?(localStorage.getItem('ui.melt.v11.'+key)??localStorage.getItem('ui.melt.v10.'+key)??localStorage.getItem('ui.melt.v9.'+key)??localStorage.getItem('ui.melt.v8.'+key)??localStorage.getItem('ui.melt.v7.'+key)):null;
    return JSON.parse(value??legacy??'null')??otherwise;
  }catch{storageOK=false;return otherwise;}
}
function persist(key,x){
  if(!remembering&&key!=='enable')return false;
  try{localStorage.setItem(localKey+key,JSON.stringify(x));return true;}
  catch{storageOK=false;return false;}
}
function draft(){
  if(!ready||!remembering)return;
  clearTimeout(draftTimer);const s=JSON.stringify(book);
  if(s===last)return;
  last=s;
  if(!d().demo||dirty[book.active]){recent={book:clone(book),time:Date.now()};persist('draft',recent);}
}
function saveStock(){
  if(remembering&&!persist('lots',book.lots.filter(a=>!a.demo)))toast('Склад в памяти вкладки. Сохраните проект в файл.');
}
function loadBook(next,restore=false){
  targetsOpen=false;
  if(!next.foundry&&book.foundry)next.foundry=clone(book.foundry);
  next.lots=restore?W.merge(next.lots,book.lots):W.merge(book.lots,next.lots);
  wallChecked='';checkedTreatment=null;lastAddition=null;basket=null;book=next;stage=1;checks={};saveStock();
}
function startWorkshop(){
  remembering=getData('enable',true)===true;
  if(remembering){
    try{
      const saved=getData('lots',[]);book.lots=W.merge([],saved.filter(x=>x.demo===false));
      archive=getData('history',[]);if(!Array.isArray(archive))archive=[];
      recent=getData('draft',null);
    }catch{storageOK=false;archive=[];recent=null;}
  }
  initFoundry();setupShift();
  if(remembering&&storageOK&&!getData('started',false)){
    for(const k of ['enable','lots','history','draft','lastHeat','equipment','foundry']){
      const old=getData(k,null);if(old!==null)persist(k,old);
    }
    if(storageOK)persist('started',true);
  }
  if(location.hash==='#sravnenie-20l'&&book.plan.profile==='20Л'){
    const v=book.plan,r=M.row(v.els.length,'','290','32');
    v.rows.push(r);for(const a of Object.values(v.inactive))a.chem.push({value:'',recovery:''});
    F.replace(v,v.rows.length-1,{code:'metal-20Л',from:''});
    r.chem.forEach((q,i)=>q.value=['0,20','0,55','0,35'][i]);
  }
  if(selectedRows(book.plan).length)book.lots=W.merge(book.lots,W.collect(book.plan));
  if(coachExample)book.lots=W.merge(book.lots,[coachExample]);
  if(!book.plan.demo&&(!book.plan.profile||location.hash==='#marshrut'))applyPreset();
  if(book.plan.profile==='20Л'){
    const add=W.lot(book.plan,3);
    const alt=F.resolve({code:'ФС65',from:''});
    book.lots=W.merge(book.lots,[{...add,feed:{code:'ФС65',from:''},name:'ФС65',price:'85',stock:'10',values:clone(alt.values)}]);
  }
  ready=true;last=JSON.stringify(book);show('level',true);redraw();
  if(recent?.book&&!location.hash){
    html('alert','Сохранён черновик плавки. '+navButton('draft','Продолжить расчёт','quiet'));show('alert',true);
  }else if(!storageOK)alert('Локальное хранение недоступно. Сохраните проект в файл.');
  window.addEventListener('pagehide',draft);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)draft();});
}
function errPanel(msg){set('workError',msg);show('workError',!!msg);if(msg)$('workError').scrollIntoView({block:'nearest'});}
function panel(title,body){
  serial++;set('workName',title);html('workBody',body);errPanel('');$('workPanel').showModal();$('workPanel').scrollTop=0;
}
function dismiss(){cache16();serial++;$('workPanel').close();}
function alertBar(s){show('supplyNote',!!s);set('supplyNote',s);}
function bench(){
  const v=d(),p=plan(),h=K.scope(book,v),cap=K.n(v.cap),kg=K.n(p?(pending(v)?'':v.pick||v.target):v.base),valid=kg>0&&cap>0;
  const ratio=valid?Math.max(0,Math.min(1,kg/cap)):0,y=177-126*ratio;
  const U=K.n(h.loss),ok=U>=0&&U<100,loss=h.common?(ok?f(U,4)+' %':'Уточните угар'):!h.relevant&&!selectedRows(v).length?'—':'По партиям';
  const body='<svg class="crucible" viewBox="0 0 236 228" role="img" aria-label="Отношение массы расплава к пределу печи">'+
    '<defs><clipPath id="pot"><path d="M58 46 L70 164 Q72 183 93 183 H143 Q164 183 166 164 L178 46Z"/></clipPath></defs>'+
    '<path fill="#376070" stroke="#a6c6ce" stroke-width="2" d="M36 32H200L188 171Q185 203 150 204H86Q51 203 48 171Z"/>'+
    '<path fill="#bed5d8" d="M46 37H190L177 166Q175 194 146 194H90Q61 194 59 166Z"/>'+
    '<path fill="#102f3c" d="M58 46 L70 164 Q72 183 93 183 H143 Q164 183 166 164 L178 46Z"/>'+
    '<g clip-path="url(#pot)">'+(valid?'<rect x="45" width="150" y="'+y+'" height="165" fill="#dc7434"/><rect x="45" width="150" y="'+y+'" height="7" fill="#ffdd94"/><path d="M75 '+(y+13)+'h86" stroke="#f3a94d" stroke-width="3"/>':'')+'</g>'+
    '<g stroke="#edb36c" stroke-width="7" stroke-linecap="round">'+[0,1,2,3,4,5,6].map(i=>'<path d="M'+(33+i*1.7)+' '+(61+i*18)+'h-9M'+(203-i*1.7)+' '+(61+i*18)+'h9"/>').join('')+'</g>'+
    '<path d="M26 34H57M179 34H210M52 207H184" fill="none" stroke="#86afbb" stroke-width="7"/>'+
    '<path stroke="#f2f9fb" stroke-dasharray="5 4" d="M49 51H188"/>'+
    (valid?'<text x="118" y="126" style="font:bold 23px InterUI, sans-serif;fill:white;stroke:#183d49;stroke-width:3px;paint-order:stroke;text-anchor:middle">'+esc(f(kg/cap*100,1))+' %</text>':'')+'</svg>';
  const over=valid&&kg>cap;
  const need=p&&ok&&h.common&&kg>0&&(v.process==='clean'||K.n(v.base)>0)?(kg-(v.process==='clean'?0:K.n(v.base)))/(1-U/100):NaN;
  const head=pending(v)&&K.n(v.target)>0?'Массу в печи определим с учётом обработки':over?'Выше предела печи':valid?'Доля от предела по массе':(kg>0?'Задайте предел в разделе «Моя печь»':'Укажите массу расплава');
  const spec=G.info(v),estimate=scaleEstimate(v);
  html('vessel','<div class="furnace"><div><p>'+(p?(pending(v)&&K.pct(v.target,.001,1e6)?'Заказ после обработки':v.finish?'До обработки':v.pick?'Выбрано для расчёта':'План по расплаву'):'Масса расплава')+'</p><strong>'+(kg>0?f(kg,6)+' <small>кг</small>':pending(v)&&K.pct(v.target,.001,1e6)?f(K.n(v.target),6)+' <small>кг</small>':'—')+'</strong><p class="kilnLabel">'+esc(v.grade||'Марка не выбрана')+'</p><p class="capacityText'+(over?' excess':'')+'">'+head+(cap>0?' · '+f(cap,6)+' кг':'')+'</p></div>'+body+'</div>'+
    '<div class="vesselData">'+(p?'<div><span>Угар шихты'+(h.common&&!h.own?' · справочно':'')+'</span><b>'+loss+'</b></div>':'')+
    (p&&result?'<div><span>Масса шихты</span><b>'+massValue(result.gross)+'</b></div>':
      estimate?'<div><span>Шихта по шагу весов</span><b>≈ '+massValue(estimate.gross)+'</b></div>':
      p&&K.n(v.step)>0?'<div><span>Шаг весов</span><b>'+massSmall(K.n(v.step))+'</b></div>':
      need>=0&&!over?'<div><span>Ориентир по завалке</span><b>≈ '+f(need,3)+' кг</b></div>':'')+
    '<p>'+(needWall(v)?'Для выбора пределов состава нужна толщина стенки.':spec?esc(spec.title)+'. '+esc(spec.summary):'Укажите требования к составу по заказу.')+'</p>'+
    '<p>'+(v.demo?'Учебный пример. Для своей плавки нажмите «Новый расчёт».':'Проверьте пригодность сырья, вместимость печи и результаты анализа.')+'</p>'+
    (p?'<div class="refExamples">'+navButton('steelExample','Пример 20Л','quiet')+navButton('ironExample','Пример СЧ20','quiet')+'</div>':'')+'</div>');
}
function layout(){
  const v=d(),p=plan(),pages=p?['Задание','Сырьё','Варианты','Навески']:['Проба','Добавки','Навески'];
  const tool=$('tool');
  tool.classList.toggle('quick',quick);tool.dataset.page=stage;
  tool.classList.toggle('isTrim',!p);
  $('quick').setAttribute('aria-pressed',String(quick));$('pro').setAttribute('aria-pressed',String(!quick));
  show('steps',quick);show('vessel',quick&&stage===1);
  show('order',!quick||stage===1);show('spec',!quick||stage===1&&(sample()||targetsOpen));
  show('materials',!quick||stage===2);
  show('output',!quick||stage!==1);
  show('variants',p&&(quick?stage===3:openCompare));
  show('weigh',quick?stage===4:openTicket);
  show('compare',p);show('moveStep',quick);
  show('inductionControls',!quick);
  show('furnaceData',false);
  show('quickOrder',quick);
  show('operator',!quick||stage!==4);
  if(quick){
    html('steps',pages.map((s,i)=>{const k=!p&&i===2?4:i+1;return '<button data-ui="stage" data-p="'+k+'"'+(stage===k?' aria-current="step"':'')+'><b>'+(i+1)+'</b><span>'+s+'</span></button>';}).join(''));

    const prev=stage===4&&!p?2:stage-1;
    html('moveStep',(stage>1?navButton('stage','Назад','','data-p="'+prev+'"'):'')+
      (stage===4?navButton('ticket','Печать листа','primary'):navButton('next',stage===1?(p?'Выбрать сырьё':'Выбрать добавки'):stage===2?(p?'Рассчитать шихту':'Рассчитать добавки'):'К навескам','primary')));
    if(stage===1)bench();
  }
  if(!$('variants').hidden)variants();
  html('weigh',$('weigh').hidden?'':ticket(result));
  $('output').classList.toggle('noResult',!result);
  shiftLayout();renderPath();paintOrder();
  $('also31')?.remove();
  if(plan()&&!$('variants').hidden)$('variants').insertAdjacentHTML('afterbegin','<button id="also31" type="button" data-eco31="main">Экономичная шихта без недобора</button>');
}
function updateWorkshop(changed){
  if(!ready)return;
  const v=d();
  if(plan()){
    if(changed!=='qCap')$('qCap').value=v.cap;
    if(changed!=='qStep')$('qStep').value=v.step;
    if(changed!=='qTol')$('qTol').value=v.tol;
  }
  if(!changed)alertBar('');
  for(const [i,r] of v.rows.entries()){
    const node=$('lot-'+i);
    const short=esc(r.name||'Партия '+(i+1));
    html('brief-'+i,'<b>'+short+'</b><small>'+W.roles[M.role(r)]+' · '+(r.stock?esc(r.stock)+' кг':'Нет запаса')+(r.price?' · '+esc(r.price)+' ₽/кг':'')+'</small>');
    if(node.dataset.open===undefined){
      node.dataset.open=String(!r.name||!r.stock||r.chem.some(a=>!a.value));
      node.querySelector('[data-ui=expand]').setAttribute('aria-expanded',node.dataset.open);
    }
  }
  const key=JSON.stringify([v,book.cards,book.lining[book.active]]);
  if(operatorKey!==key){operatorKey=key;checks={};}
  layout();
  button('operator',!result);button('remember',!result);
  if(remembering){
    clearTimeout(draftTimer);draftTimer=setTimeout(draft,350);
  }
}
function professional(){
  if(!quick)return;
  quick=false;openTicket=stage===4;openCompare=stage===3;layout();
}
function reveal(id){
  if(!quick||!$(id))return;
  if(['target','gradePick','base'].includes(id)){stage=1;layout();return;}
  const target=$(id);
  if($('extra').contains(target)||$('inductionControls').contains(target)||['goal','process','variant','grade','qCap','qTol','qStep'].includes(id)){professional();return;}
  if($('materials').contains(target)){
    stage=2;const l=target.closest('.lot');if(l){l.dataset.open='true';l.querySelector('[data-ui=expand]').setAttribute('aria-expanded','true');}
  }else{stage=1;targetsOpen=true;advancedHeat=true;}
  layout();
}
function navigate(to){
  stage=Number(to);if(!plan()&&stage===3)stage=4;
  if(stage===4&&result&&!d().demo)captureHeat();
  layout();
  $(quick?'steps':'tool').scrollIntoView({block:'start'});
}
function variants(){
  const v=d(),key=JSON.stringify([v,book.cards,book.lining[book.active]]);
  if(advice){html('variantList','<p class="hint">Сначала выберите массу расплава для сравнения навесок.</p>'+navButton('seeMass','К выбору массы'));return;}
  if(needWall(v)){html('variantList',navButton('wallEdit','Уточнить толщину стенки'));return;}
  if(['variant','steelCase'].includes(problem)&&!result){html('variantList','<p class="notice">Проверьте процесс и футеровку до сравнения шихты.</p>');return;}
  if(compareKey!==key){alternatives=W.compare(book,v);compareKey=key;}
  if(result&&['few','own'].includes(v.goal)&&!alternatives.some(a=>a.goal===v.goal))alternatives.unshift({goal:v.goal,r:result});
  const activeCase=alternatives.find(x=>x.goal===v.goal);
  if(activeCase&&result){activeCase.r=result;delete activeCase.error;}
  const signatures=new Set();
  const available=alternatives.filter(x=>!quick||x.r);
  if(quick&&result&&available.length<2&&!available.some(x=>x.goal==='mass')){
    try{
      const simple=v.goal==='mass'?result:K.use(M,book,{...v,goal:'mass'});
      if(simple.ok)available.unshift({goal:'mass',r:simple});
    }catch{}
  }
  if(!available.length){html('variantList','<p>Нет доступных вариантов. '+esc(problem?$('result').querySelector('.bad')?.textContent||'Проверьте входные данные.':failed?.reason||'Уточните задание.')+'</p>'+navButton('raw','Проверить сырьё'));return;}
  html('variantList','<p class="hint">Выберите вариант для навесок, отчёта и доводки. Суммы относятся к материалам. '+(v.pick?esc(pickedMessage(result)):'Итоговая масса может различаться в пределах допуска.')+'</p>'+
    available.map(({goal,r,error})=>{
      const title=W.names[goal]||M.targets[goal];
      if(!r)return '<div class="variant locked"><b>'+title+'</b><p>'+esc(error)+'</p></div>';
      const sign=r.used.map(a=>a.x.toFixed(6)).join('|'),same=signatures.has(sign);signatures.add(sign);
      const active=v.goal===goal;
      return '<div class="variant'+(active?' chosen':'')+'"><div><h3>'+title+'</h3>'+navButton('choose',active?'Выбран':'Выбрать',active?'primary':'','aria-pressed="'+active+'" data-goal="'+goal+'"')+'</div>'+
        '<div class="vNumbers">'+(!quick||r.cost!==null?'<span>Сырьё<b>'+(r.cost===null?'Нет цен':f(r.cost,2)+' ₽')+'</b></span>':'')+'<span>Запас<b>'+(r.margin===null?'—':f(r.margin,2)+' %')+'</b></span>'+(!quick||r.recycled>0?'<span>Возврат<b>'+f(r.recycled,5)+' кг</b></span>':'')+'</div>'+
        comparison(goal,r,alternatives)+(same?'<p>Совпадает с одним из вариантов выше.</p>':'')+(!r.exact?'<p>Найден допустимый вариант. Оптимальность не доказана.</p>':'')+
        '<details><summary>Навески · '+f(r.gross,6)+' кг</summary>'+r.used.filter(a=>a.x>0).map(a=>'<p>'+esc(a.name)+' — '+f(a.x,6)+' кг</p>').join('')+'</details></div>';
    }).join('')+'<p class="hint">Запас показан в процентах ширины диапазона. Чем он больше, тем дальше прогноз от ближайшего предела. Учитываются двусторонние интервалы. Наибольший возможный запас — 50 %.</p>'+
    (quick&&result&&result.cost===null?'<p class="hint">Для сравнения по цене укажите стоимость партий.</p>':'')+
    (v.goal==='mass'&&available.length>1?'<p>Пока выбран минимум массы. Можно сохранить текущие навески или выбрать другой вариант.</p>':''));
}
function ticket(r,print=false){
  if(!r)return '<h2>Лист плавильщика</h2><p>Сначала устраните замечания к расчёту.</p>';
  const rows=r.used.filter(a=>a.x>1e-10),n=rows.filter(a=>checks[a.i]).length;
  const mass=x=>x<1?f(x*1000,6)+' г':f(x,7)+' кг';
  return '<div class="ticket"><div class="split"><h2>Лист плавильщика</h2><strong>'+esc(r.grade||'Без марки')+'</strong></div>'+
    '<p>'+esc(r.ref||'')+' '+esc(r.process)+' · '+M.targets[r.goal]+'</p>'+
    (r.demo?'<p class="notice">Учебный пример. Для производства не применять.</p>':'<p>Сверить с утверждённой картой плавки. Порядок строк не задаёт порядок загрузки.</p>')+
    (warnings(r)?'<p class="notice">'+esc(warnings(r))+'</p>':'')+

    (r.pick?'<p>'+esc(pickedMessage(r))+'</p>':'')+
    '<p>Расплав '+f(r.liquid,9)+' кг · потери '+f(r.loss,6)+' кг</p>'+
    (rows.length?'<p id="picked">Отмечено '+n+' из '+rows.length+'</p>':'<p>Добавки не требуются.</p>')+
    rows.map(a=>'<label class="ticketLine">'+(print?'<b>'+(checks[a.i]?'[✓]':'[  ]')+'</b>':'<input type="checkbox" data-weigh="'+a.i+'" '+(checks[a.i]?'checked':'')+'>')+
      '<span>'+esc(a.name)+'</span><strong>'+mass(a.x)+'</strong></label>').join('')+
    '<div class="ticketSum"><b>Всего</b><strong>'+f(r.gross,7)+' кг</strong></div>'+
    (!print&&isIron(d())?'<div class="routeActions">'+navButton('ironFact','Проба и обработка')+navButton('ironSheet','Открыть итоговый лист','primary')+'</div>':'')+
    (r.wallText?'<p>'+esc(r.wallText)+'</p>':'')+
    (print?'':'<details><summary>Запасы и назначение партий</summary>'+balanceTable(r)+'</details>')+
    (r.treatmentNotes?.length?'<div class="ticketTr">'+r.treatmentNotes.map(t=>'<p>'+esc(t)+'</p>').join('')+'</div>':'')+
    (print?'<p>Плавка __________________ &nbsp; Дата ____________ &nbsp; Сверил __________________</p>':
     '<div class="stockBar">'+navButton('floor','Экран плавильщика','primary')+(quick?'':navButton('ticket' ,'Печать / PDF'))+navButton('uncheck','Снять отметки','quiet')+(r.plan?navButton('transfer','К пробе по факту','primary'):'')+'</div>')+'</div>';
}

function timestamp(ms){return new Date(ms).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'});}
function history(){
  const line=(x,i)=>{
    const v=x.book[x.book.active];
    return '<div class="saved"><div><b>'+esc(v.grade||'Своя марка')+(v.demo?' · пример':'')+' · '+esc(targetLabel(v))+' кг</b><p>'+esc(v.ref||M.processes[v.process])+' · '+timestamp(x.time)+'</p></div>'+
      (i===-1?navButton('draft','Продолжить'):navButton('repeat','Повторить','','data-index="'+i+'"')+navButton('erase','Удалить','quiet','data-index="'+i+'"'))+'</div>';
  };
  panel('Мои плавки','<p>'+(remembering&&storageOK?'Хранятся в профиле этого браузера. Для переноса используйте «Сохранить проект».':'Хранение в браузере отключено или недоступно. Сохраните проект в файл.')+'</p>'+
    (recent?'<h3>Последний черновик</h3>'+line(recent,-1):'')+
    '<h3>Сохранённые расчёты</h3>'+(archive.length?archive.map(line).join(''):'<p>Здесь появится до 20 последних записей.</p>')+
    '<div class="stockBar">'+navButton('remember','Запомнить текущую','primary',result?'':'disabled')+navButton('forgetAll','Очистить историю','quiet')+navButton('persistence',remembering?'Отключить хранение':'Включить хранение','quiet')+'</div><p class="hint">Повтор открывает копию с прежними навесками, ценами и анализами. Сверьте их со складом. Склад из текущего проекта имеет приоритет.</p>');
}
function repeat(x){
  if(!x)return;
  const b=M.project(clone(x.book));
  if(!confirm('Открыть обе вкладки сохранённой плавки? Текущие несохранённые изменения будут заменены.'))return;
  if($('workPanel').open)dismiss();
  loadBook(b,true);dirty={plan:true,trim:true};batches.plan='';batches.trim='';adv={plan:false,trim:false};redraw();navigate(1);
  alert('Плавка открыта как копия. Сверьте запасы, цены и анализы с текущими данными.');
}
function remember(){
  if(!result)throw Error('Запомнить можно расчёт с результатом.');
  const x={time:Date.now(),book:clone(M.project(book))};
  const next=[x,...archive].slice(0,20);
  const saved=persist('history',next);archive=next;setPrevious(x);refreshReplay();
  if($('workPanel').open)dismiss();
  toast(saved?'Расчёт добавлен в «Мои плавки».':'Запись сохранена в этой вкладке. Для переноса сохраните файл проекта.');
}
let stocks=[];
function stock(){
  stocks=clone(book.lots);
  const rows=stocks.map((l,i)=>({l,i})).filter(x=>x.l.demo===d().demo);
  const current=new Set(d().rows.map(r=>r.name.trim().toLowerCase()));
  panel('Склад материалов','<p>'+(d().demo?'Сейчас показаны только учебные партии. Для рабочего склада нажмите «Новый расчёт».':'Рабочие партии хранятся в проекте. Обновляйте запасы по факту.')+'</p>'+
    '<p class="hint">Чтобы создать партию или изменить её состав, заполните строку в разделе сырья и нажмите «Записать на склад». Для доводки выбирайте только допустимые добавки.</p>'+
    (rows.length?'<label><span>Поиск по названию</span><input id="stockFilter" type="search" placeholder="Лом, ФС75 или номер партии"></label>'+
      '<div id="stockList">'+rows.map(({l,i})=>{
        const exists=current.has(l.name.toLowerCase());
        return '<div class="stockItem" data-stock="'+i+'"><label class="mark"><input type="checkbox" id="selectLot-'+i+'"><span>'+esc(l.name)+(exists?' · в расчёте':'')+'</span></label>'+
          '<div class="triple">'+field('stockKg-'+i,'Запас, кг',l.stock)+field('stockCost-'+i,'Цена, ₽/кг',l.price)+sel('stockRole-'+i,'Тип',W.roles,l.role)+'</div>'+
          '<p class="hint">'+(Object.entries(l.values).filter(([k,v])=>v).map(([k,v])=>k+' '+esc(v)+' %').join(' · ')||'Нет анализа')+'</p>'+
          navButton('removeLot','Убрать со склада','quiet','data-index="'+i+'"')+'</div>';
      }).join('')+'</div>':'<div class="notice">Пока нет партий. Начните со списка ваших материалов.</div>')+
    '<div class="stockBar stick">'+(rows.length?navButton('addLots','Добавить отмеченные','primary')+navButton('replaceLots','Заменить список')+navButton('storeLots','Сохранить склад','quiet'):'')+navButton('goMaterials','К сырью','quiet')+'</div>');
}
function currentStock(){
  let chosen=[];
  const next=stocks.map((l,i)=>{
    if(!$('stockKg-'+i))return l;
    const copy={...l,stock:$('stockKg-'+i).value.trim(),price:$('stockCost-'+i).value.trim(),role:$('stockRole-'+i).value};
    M.validateLot(copy);if($('selectLot-'+i).checked)chosen.push(copy);return copy;
  });
  return {chosen,next};
}
function stockAction(act,i){
  const {chosen,next}=currentStock();
  let w=null;
  if(act==='removeLot'){
    if(!confirm('Убрать со склада «'+next[i].name+'»? В открытых расчётах партия сохранится.'))return;
    next.splice(i,1);stocks=next;book.lots=next;saveStock();dismiss();layout();stock();return;
  }else if(act!=='storeLots'){
    if(!chosen.length)throw Error('Отметьте партии, которые нужно взять в расчёт.');
    w=W.add(d(),chosen,act==='replaceLots');
    if(act==='replaceLots'&&!confirm('Заменить список выбранными партиями? Ручные поправки и обязательные массы заменяемых строк сбросятся.'))return;
  }
  book.lots=next;saveStock();dismiss();
  if(w){delete w.pick;book[book.active]=w;dirty[book.active]=true;stage=2;redraw();$('materials').scrollIntoView();}
  if(!w)layout();
  toast(w?'Партии перенесены. Сверьте состав и коэффициенты.':'Склад сохранён. Текущий расчёт остаётся прежним.');
}
function pickAlloys(){
  const {w,pool,skipped}=W.alloys(book,d());
  if(pool.length){delete w.pick;book[book.active]=w;dirty[book.active]=true;redraw();}
  const used=result?.used.filter(a=>a.role==='ferro'&&a.x>0).map(a=>a.name+' '+f(a.x,6)+' кг')||[];
  const text=(pool.length?'Добавлено со склада '+pool.length+'. ':'Новых подходящих партий на складе нет. ')+
    (skipped.length?'Пропущены партии. '+skipped.join('. ')+'. ':'')+
    (result?(used.length?'В выбранном варианте нужны '+used.join(', ')+'.':'По введённым ограничениям ферросплавы не понадобились.'):'Проверьте условия расчёта и коэффициенты по партиям.');
  alertBar(text);$('supplyNote').scrollIntoView({block:'center'});
}
function importer(idx){
  importRows=null;exam=null;importIndex=idx;
  panel(idx<0?'Анализ '+(plan()?'остатка':'пробы'):'Анализ партии № '+(idx+1),
    '<p>'+(idx<0?'Укажите фактический состав расплава.':'Будет обновлён состав выбранной партии.')+' Первая строка содержит символы элементов. Выберите строку пробы и проверьте единицы.</p>'+
    '<label><span>Файл XLSX, CSV, TXT или TSV до 2 МБ</span><input type="file" accept=".csv,.tsv,.xlsx,.txt" id="assayFile"></label>'+
    '<p class="hint">Из книги Excel читается первый лист без формул. Можно вставить ячейки вместе с заголовками.</p>'+
    '<label><span>Вставить таблицу или строку с названиями</span><textarea id="pasteAssay" rows="3" maxlength="80000" placeholder="C;Mn;Si&#10;0,20;0,55;0,32"></textarea></label>'+
    '<div class="stockBar">'+navButton('parseAssay','Разобрать текст')+'</div><div id="chooseSample"></div><div id="assayPreview"></div>'+
    '<p class="hint">Без указания единицы число считается массовой долей в процентах. Явно указанные ppm делятся на 10 000. Переносятся только элементы задания. При смене набора элементов потребуется новый анализ.</p>'+
    '<label class="mark"><input id="verifyUnits" type="checkbox">Сверены проба, элементы и единицы</label>'+
    navButton('applyAssay','Применить анализ','primary','id="applyAssay" disabled'));
}
function clearImport(){
  exam=null;html('assayPreview','');$('verifyUnits').checked=false;button('applyAssay',true);errPanel('');
}
function loadAssay(rows){
  clearImport();importRows=rows;A.header(rows);
  html('chooseSample',sel('sampleRow','Строка анализа',Object.fromEntries(rows.slice(1).map((row,i)=>[String(i+1),(i+2)+' · '+row.join(' / ').slice(0,95)])),'1'));
  previewAssay();
}
function previewAssay(){
  clearImport();
  exam=A.sample(importRows,+$('sampleRow').value,d().els);
  html('assayPreview','<div class="readings">'+d().els.map(e=>'<div><b>'+e.id+'</b> '+(exam.data[e.id]===undefined?'Нет данных':esc(exam.data[e.id])+' %'+(exam.units[e.id]==='ppm'?' из '+esc(exam.raw[e.id])+' ppm':''))+'</div>').join('')+'</div>'+
    (exam.missing.length?'<p class="bad">Отсутствуют '+exam.missing.join(', ')+'. Дополните протокол. Прежние данные не изменены.</p>':'')+
    (exam.ignored.length||exam.other.length?'<p>Вне расчёта — '+esc([...exam.other,...exam.ignored].join(', '))+'.</p>':''));
}
function handover(){
  if(!plan()||!result)return;
  const v=d();
  measuring=v.rows.map((r,i)=>K.dec(result.used.find(a=>a.i===i)?.x||0));
  panel('Передача на доводку','<p>Внесите фактические навески вместо расчётных и отметьте партии, разрешённые для доводки. На вкладку пробы попадут только доступные остатки отмеченных партий.</p>'+
    v.rows.map((r,i)=>'<div class="factRow"><div><b>'+esc(r.name||'Партия '+(i+1))+'</b><p>План '+measuring[i]+' кг из '+esc(r.stock)+' кг</p><label class="mark"><input type="checkbox" id="allow-'+i+'" '+(['ferro','add'].includes(M.role(r))?'checked':'')+'>Для доводки</label></div>'+
      '<div>'+field('actual-'+i,'Факт, кг',measuring[i])+'<p id="remain-'+i+'"></p></div></div>').join('')+
    '<p class="notice">Текущие данные вкладки пробы будут заменены. Склад и исходный расчёт сохранятся. Фактическая масса ванны, проба и выход добавок задаются отдельно.</p>'+
    '<label class="mark"><input id="factsOK" type="checkbox">Подтверждаю расход и допуск партий к доводке</label>'+
    navButton('sendTrim','Перенести остатки','primary','id="sendTrim" disabled'));
  showRests();
}
function showRests(){
  errPanel('');
  for(const [i,r] of d().rows.entries()){
    const n=K.n($('actual-'+i).value),x=K.n(r.stock)-n;
    set('remain-'+i,x>=-1e-9?'Остаток '+f(Math.max(0,x),6)+' кг':'Проверьте расход');
  }
  $('factsOK').checked=false;button('sendTrim',true);
}
function sendTrim(){
  if(!$('factsOK').checked)return;
  const v=d(),allow=v.rows.map((r,i)=>$('allow-'+i).checked);
  const values=v.rows.map((r,i)=>$('actual-'+i).value);
  const w=W.transfer(v,values,allow);
  connectTransfer(v,w,values);
  captureHeat();dismiss();book.lining.trim=book.lining.plan;book.trim=w;book.active='trim';dirty.trim=true;adv.trim=false;batches.trim='';stage=1;
  openCompare=false;openTicket=false;redraw();
  alert('Остатки разрешённых партий перенесены. Подтвердите массу расплава, загрузите пробу и задайте выход добавок. Для остальных партий установлен нулевой доступный запас.');
  navigate(1);
}

function workAction(b){
  if(shiftAction(b))return;
  const {ui,index,lot,p,goal}=b.dataset,v=d();
  switch(ui){
    case 'pro':professional();break;
    case 'quick':quick=true;layout();break;
    case 'stage':navigate(+p);break;
    case 'next':
      if(stage===1&&plan()&&!v.profile&&!v.els.some(e=>e.lo||e.hi)){focus('gradePick');toast('Выберите марку или задайте состав вручную.');return;}
      if(stage===1&&plan()&&!(K.n(v.target)>0)){focus('target');toast('Укажите массу жидкого металла.');return;}
      if(stage===2&&!result){
        if(plan()&&(problem.endsWith('-price')||problem==='goal')){navigate(3);return;}
        if(problem){const reason=$('result').querySelector('.bad')?.textContent;focus(problem);if(reason)toast(reason);}
        else $('output').scrollIntoView({block:'start'});return;
      }
      if(stage===1){navigate(2);break;}
      if(stage===2){navigate(plan()?3:4);break;}
      navigate(4);break;
    case 'steelExample':referenceExample(false);break;
    case 'ironExample':referenceExample(true);break;
    case 'targets':targetsOpen=!targetsOpen;layout();if(targetsOpen)$('spec').scrollIntoView();break;
    case 'coeff':advancedHeat=!advancedHeat;layout();break;
    case 'expand':{
      const item=$('lot-'+lot);
      item.dataset.open=String(item.dataset.open!=='true');b.setAttribute('aria-expanded',item.dataset.open);break;
    }
    case 'compare':
      if(quick)navigate(3);
      else{openCompare=true;layout();$('variants').scrollIntoView();}
      break;
    case 'choose':
      if(!alternatives.find(t=>t.goal===goal)?.r&&!(goal==='mass'&&quick&&result))break;
      v.goal=goal;dirty[book.active]=true;redraw();
      if(result)toast('Выбран вариант «'+(W.names[goal]||M.targets[goal])+'». Навески и отчёт обновлены.');break;
    case 'operator':
      if(quick)navigate(4);
      else{openTicket=true;layout();$('weigh').scrollIntoView();}
      break;
    case 'uncheck':checks={};layout();break;
    case 'ticket':if(result){forOperator=true;html('print',ticket(result,true));window.print();}break;
    case 'transfer':handover();break;
    case 'sendTrim':sendTrim();break;
    case 'remember':remember();break;
    case 'history':history();break;
    case 'draft':repeat(recent);break;
    case 'repeat':repeat(archive[+index]);break;
    case 'erase':
      if(confirm('Удалить сохранённую копию плавки?')){
        if(previous&&JSON.stringify(archive[+index].book)===JSON.stringify(previous.book)){previous=null;persist('lastHeat',null);refreshReplay();}
        archive.splice(+index,1);persist('history',archive);dismiss();history();
      }break;
    case 'forgetAll':
      if(confirm('Удалить сохранённые плавки и черновик в этом браузере? Склад и открытый расчёт сохранятся.')){
        archive=[];recent=null;previous=null;persist('lastHeat',null);refreshReplay();persist('history',[]);persist('draft',null);persist('heat22',null);memory22=null;show('resume22',false);last=JSON.stringify(book);dismiss();history();
      }break;
    case 'persistence':
      if(remembering){
        if(!confirm('Удалить местные копии склада, карт обработки, справочника сертификатов, настроек печи, черновика и истории и отключить запись? Данные открытого проекта останутся в этой вкладке.'))break;
        for(const k of ['history','draft','lots','lastHeat','equipment','foundry','heat22'])localStorage.removeItem(localKey+k);
        memory22=null;show('resume22',false);
        archive=[];recent=null;previous=null;presets={};remembering=false;refreshReplay();persist('enable',false);dismiss();toast('Запись в браузере отключена.');
      }else{
        remembering=true;storageOK=true;persist('enable',true);persist('equipment',presets);persist('foundry',registry());saveStock();persist('history',archive);last='';draft();dismiss();history();
      }break;
    case 'assay':importer(+lot);break;
    case 'parseAssay':
      serial++;clearImport();importRows=null;html('chooseSample','');loadAssay(A.textRows($('pasteAssay').value));break;
    case 'applyAssay':{
      if(!exam||!$('verifyUnits').checked)return;
      const w=A.apply(v,importIndex,exam);recheckMass(w);dismiss();book[book.active]=w;dirty[book.active]=true;
      redraw();if(importIndex>=0)reveal('v-'+importIndex+'-0');toast('Анализ применён. Проверьте пересчитанный баланс.');break;
    }
    case 'collect':{
      const items=W.collect(v);
      const repeated=items.filter(l=>book.lots.some(x=>M.lotKey(x)===M.lotKey(l)));
      const updated=W.merge(book.lots,items);
      if(repeated.length&&!confirm('Обновить запасы, цены и составы одноимённых партий? '+repeated.map(x=>x.name).join(', ')))break;
      book.lots=updated;saveStock();draft();layout();alertBar('Сохранено партий на складе проекта — '+items.length+'. '+(v.demo?'Это учебный склад.':'Составы и цены доступны для следующего расчёта.'));break;
    }
    case 'alloys':pickAlloys();break;
    case 'stock':stock();break;
    case 'goMaterials':dismiss();navigate(2);$('materials').scrollIntoView();break;
    case 'storeLots':case 'removeLot':case 'addLots':case 'replaceLots':stockAction(ui,+index);break;
    case 'close':wantRun=false;dismiss();break;
  }
}
$('workPanel').addEventListener('input',e=>{
  const {id,value}=e.target;
  if(id==='stockFilter'){
    for(const n of document.querySelectorAll('[data-stock]'))n.hidden=!stocks[+n.dataset.stock].name.toLowerCase().includes(value.toLowerCase().trim());
  }
  if(id.startsWith('actual-')||id.startsWith('allow-'))showRests();
  if(id.startsWith('stock')||id.startsWith('selectLot-'))errPanel('');
  if(id==='factsOK')button('sendTrim',!e.target.checked);
  if(id==='verifyUnits')button('applyAssay',!exam||!!exam.missing.length||!e.target.checked);
  if(id==='pasteAssay'){serial++;clearImport();importRows=null;html('chooseSample','');$('assayFile').value='';}
});
$('workPanel').addEventListener('change',async e=>{
  const {id,files}=e.target;
  const req=++serial;
  try{
    if(id==='sampleRow')previewAssay();
    if(id==='assayFile'){
      clearImport();html('chooseSample','');$('pasteAssay').value='';importRows=null;
      if(!files[0])return;
      const rows=await A.load(files[0]);if(req!==serial||!$('workPanel').open)return;
      loadAssay(rows);
    }
  }catch(err){if(req===serial)errPanel('Анализ не применён. '+err.message);}
});
$('weigh').addEventListener('change',e=>{
  const id=e.target.dataset.weigh;
  if(id===undefined||!result)return;
  checks[id]=e.target.checked;
  const rows=result.used.filter(a=>a.x>1e-10);
  set('picked','Отмечено '+rows.filter(a=>checks[a.i]).length+' из '+rows.length);
});



// Быстрый ввод и локальные настройки участка, редакция 7.
const liningNames={'':'Не указана',a:'Кислая',b:'Основная',other:'Другая или нейтральная'};
const steelTypes={general:'В расплав, общая оценка',basic:'В расплав при основной футеровке',early:'Вместе с завалкой'};
const ironTypes={after:'После усвоения углерода',before:'До науглероживания',other:'Другие условия'};
const groupNames={'':'Без проверки по группе','1':'1 · Общего назначения','2':'2 · Ответственная','3':'3 · Особо ответственная'};
let presets={},previous=null,undo=null,supplySelection=new Set(),filterKind='all';
const selectedRows=v=>v.rows.filter(row=>!W.empty(row));
const cash=n=>f(n,2)+' ₽';
function setupShift(){
  if(remembering){
    const stored=getData('equipment',{});
    for(const k of ['plan','trim'])if(stored?.[k])try{presets[k]=validateConfig(stored[k],k);}catch{toast('Сохранённые параметры печи не прочитаны. Проверьте их заново.');}
    const old=getData('lastHeat',null);
    if(old?.book)try{previous={time:old.time,book:M.project(old.book)};}catch{previous=null;}
  }
  window.addEventListener('pagehide',()=>{if(result&&!d().demo&&dirty[book.active])captureHeat();});
}
function setPrevious(x){previous=x;if(remembering)persist('lastHeat',x);}
function captureHeat(){
  if(!result||d().demo&&(!dirty[book.active]||previous&&!previous.book[previous.book.active].demo))return;
  setPrevious({time:Date.now(),book:clone(book)});
}
function refreshReplay(){
  const x=previous;
  show('lastHeat',!!x);
  if(!x)return;
  const v=x.book[x.book.active];
  $('lastHeat').title=(v.demo?'Учебная плавка. ':'')+(v.grade||'Свой состав')+' · '+targetLabel(v)+' кг';
}
function replay(back=false){
  const source=back?undo:previous;
  if(!source)return;
  const next=M.project(clone(source.book));
  checkedTreatment=null;
  if(!next.foundry&&book.foundry)next.foundry=clone(book.foundry);
  const old={book:clone(book),time:Date.now(),batches:{...batches},dirty:{...dirty},stage};
  wallChecked='';
  if(back){book=next;stage=source.stage;dirty=source.dirty;Object.assign(batches,source.batches);undo=null;}
  else{
    next.lots=W.merge(next.lots,book.lots);
    undo=old;book=next;dirty={plan:true,trim:true};batches.plan='';batches.trim='';stage=1;
  }
  checks={};targetsOpen=false;adv={plan:false,trim:false};openCompare=false;openTicket=false;
  redraw();draft();if(undo)undo.after=JSON.stringify(book);
  html('alert',back?'Предыдущие данные восстановлены.':(d().demo?'Учебная копия. ':'Копия плавки. ')+'Сверьте анализы, запасы и цены. Отметки взвешивания сняты. '+navButton('undo','Отменить повтор','quiet'));
  show('alert',true);$('alert').scrollIntoView({block:'nearest'});
}
function validateConfig(x,k){
  const p=k==='plan';
  if(!['lin','steel','iron','process'].every(k=>typeof x[k]==='string')||!Object.hasOwn(liningNames,x.lin)||!Object.hasOwn(steelTypes,x.steel)||!Object.hasOwn(ironTypes,x.iron)||
    !(p?['clean','heel']:['furnace','ladle']).includes(x.process))throw Error('Проверьте процесс и условия печи.');
  for(const [key,label,min] of [['cap','Предел по расплаву',.001],['step','Шаг весов',.001],['tol','Допуск массы',0]]){
    const s=x[key];if(typeof s!=='string'||s.length>25||((s||key==='cap'&&!p)&&!K.pct(s,min,1000000)))throw Error(label+' — укажите массу от '+f(min,3)+' до 1 000 000 кг.');
  }
  if(x.steel==='basic'&&['a','other'].includes(x.lin))throw Error('Для выбранной футеровки не подходит условие «при основной футеровке». Сверьте карту плавки.');
  const furnace=typeof x.furnace==='string'?x.furnace.trim():'';
  if(furnace.length>36||/[<>]/.test(furnace))throw Error('Проверьте обозначение печи.');
  return {furnace,cap:x.cap,step:x.step,tol:x.tol,lin:x.lin,process:x.process,steel:x.steel,iron:x.iron};
}
function assignConfig(v,x){
  v.furnace=x.furnace||'';K.switchStage(v,x.process);v.cap=x.cap;v.step=x.step;v.tol=x.tol;
  v.guide.steel=x.steel;v.guide.iron=x.iron;book.lining[v.mode]=x.lin;
}
function applyPreset(){
  const x=presets[book.active];if(x)assignConfig(d(),x);
  if(plan()&&quick){d().rows=[M.row(d().els.length)];}
}
function configDialog(useStored=false){
  const v=d(),p=plan(),saved=presets[book.active],x=useStored?saved:{...v,...v.guide,lin:book.lining[book.active]};
  const ovens=[...new Set(registry().routes.map(r=>r.data.furnace).filter(Boolean))];
  panel(p?'Моя печь · до плавки':'Настройки доводки',
    '<p>Данные для '+(p?'новых плавок':'корректировки по пробе')+'. Массы указаны в килограммах. Проверьте предел по паспорту и шаг по весам.</p>'+
    (p&&ovens.length?'<datalist id="ovens13">'+ovens.map(x=>'<option value="'+esc(x)+'"></option>').join('')+'</datalist>':'')+
    (v.demo?'<p class="notice">Сейчас открыт учебный пример. Для сохранения своих настроек нажмите «Новый расчёт».</p>':'')+
    '<div class="pair">'+(p?field('mName','Печь · название или номер',x.furnace||'','Для подбора карт цеха',true,'full',36).replace('id="mName"','id="mName" list="ovens13"'):'')+sel('mProcess','Техпроцесс',p?{clean:M.processes.clean,heel:M.processes.heel}:{furnace:M.processes.furnace,ladle:M.processes.ladle},x.process)+sel('mLin','Футеровка печи',liningNames,x.lin)+
    field('mCap','Предельная масса расплава, кг',x.cap,'Не проверяется')+field('mStep','Шаг весов, кг',x.step,'Без округления')+
    (p?field('mTol','Допуск массы ±, кг',x.tol,'0'):'')+'</div>'+
    '<p class="hint">Футеровка — огнеупорная облицовка печи. Её тип не определяет автоматически группу отливки или усвоение.</p>'+
    '<details id="mMore"><summary>Условия ввода добавок</summary>'+sel('mSteel','Ферросплавы в сталь',steelTypes,x.steel)+sel('mIron','Ферросилиций в чугун',ironTypes,x.iron)+
    '<p>Применяются только при справочной оценке в печи. Значения угара, анализы и ручные поправки между заказами не переносятся.</p></details>'+
    (!v.demo?'<label class="mark"><input type="checkbox" id="mStore" checked>Использовать для новых расчётов этого этапа</label><p class="hint">'+(remembering&&storageOK?'Хранение в этом браузере.':'Данные останутся только в этой вкладке.')+'</p>':'')+
    '<div class="stockBar">'+navButton('setMachine','Применить','primary')+(saved&&!v.demo?navButton('loadMachine','Загрузить сохранённые')+navButton('dropMachine','Забыть настройки','quiet'):'')+'</div>');
}
function commitConfig(){
  const val=id=>$(id).value.trim(),p=plan(),v=d();
  const x=validateConfig({furnace:p?val('mName'):'',process:val('mProcess'),cap:val('mCap'),step:val('mStep'),tol:p?val('mTol'):'',lin:val('mLin'),steel:val('mSteel'),iron:val('mIron')},book.active);
  if(v.variant&&G.info(v)?.group==='cast'&&['a','b'].includes(x.lin)&&x.lin!==v.variant[0])throw Error('Указанный процесс выплавки стали и футеровка различаются. Сверьте требования к сере и фосфору.');
  const save=$('mStore')?.checked;
  if(save){
    if(!x.cap)throw Error('Для сохранения укажите предел печи. Для разовой оценки можно снять отметку сохранения.');
    presets[book.active]=x;persist('equipment',presets);
  }
  if((x.process!==v.process||p&&(x.furnace!==(v.furnace||'')||x.lin!==book.lining.plan))&&(v.finish||v.estimate||v.treat&&!linked()))routeChange(v);
  assignConfig(v,x);dirty[book.active]=true;dismiss();redraw();
  document.querySelector('#live .closer15')?.scrollIntoView({block:'center'});
  toast(save?(remembering&&storageOK?'Настройки применены и сохранены для новых расчётов.':'Настройки действуют только в этой вкладке.'):'Настройки применены к текущему расчёту.');
}
function conditions(){
  const v=d(),lin=book.lining[book.active],kind=v.variant?.[0]||(['a','b'].includes(lin)?lin:'');
  panel('Сера и фосфор в стальной отливке',
    '<p>Процесс уточняют по карте плавки. Группу отливки берут из чертежа или требований заказчика.</p>'+
    sel('method','Процесс выплавки стали',{'':'Пока неизвестен',b:'Основной',a:'Кислый'},kind)+
    sel('group','Группа отливки',groupNames,v.variant?.[1]||'')+
    '<p>Группа 1 — отливки общего назначения, 2 — ответственного назначения, 3 — особо ответственного назначения. По одной марке стали определить группу нельзя.</p>'+
    '<p id="spPreview" class="notice"></p><div class="stockBar">'+navButton('setSP','Применить','primary')+navButton('skipSP','Не подставлять пределы','quiet')+'</div>');
  showSP();
}
function showSP(){
  const a=$('method').value,b=$('group').value;
  const limits=a&&b?G.resolve(d().profile,a+b,false).limits.filter(e=>['S','P'].includes(e.id)):[];
  set('spPreview',limits.length?limits.map(e=>M.names[e.id]+' ('+e.id+') ≤ '+e.hi+' %').join(' · ')+'. Для этих элементов потребуется анализ сырья.':'Без обоих условий пределы для серы (S) и фосфора (P) не подставляются.');
}
function warnings(r){
  const v=d(),g=G.info(v),lin=book.lining[book.active],notes=[];
  if(g?.group==='cast'&&(!v.variant||!['S','P'].every(s=>v.els.some(e=>e.id===s))))notes.push('Проверьте требования к сере и фосфору отдельно.');
  if(g?.group==='cast'&&v.variant&&lin&&lin!==v.variant[0])notes.push('Сверьте процесс выплавки и футеровку.');
  if(v.guide.steel==='basic'&&lin&&lin!=='b'&&r?.heat?.relevant&&!r.heat.iron)notes.push('Условия усвоения расходятся с футеровкой.');
  if(g?.iron)notes.push('Для подтверждения марки чугуна нужны испытания.');
  if(r?.assumed)notes.push('Для части партий приняты нулевые потери.');
  if(r?.referenceUsed||r?.pooled&&!r.heat?.own||!r&&!advice&&K.scope(book,v).common&&!K.scope(book,v).own)notes.push('Коэффициенты справочные.');
  if(r?.follows)notes.push('Для части элементов усвоение принято равным выходу металла.');
  if(!v.cap)notes.push('Предел печи не проверен.');
  if(!v.step)notes.push('Шаг весов не задан.');
  return notes.join(' ');
}
function annotate(r){
  if(d().wallMm&&G.info(d())?.group==='ductile')r.wallText='Толщина стенки '+d().wallMm+' мм · '+G.info(d()).condition+'.';
  r.stockText=r.used.map(q=>stockText(r,q));
  r.treatmentNotes=[...(r.beforeSi?['Допустимый Si до обработки по плану '+M.range(...r.beforeSi,6)+' %.']:[]),...afterWords(r.after),...(r.plan&&r.gross>0?[sensitivityText(r)]:[]),...pairedNotes(),...treatmentNotes()];
  const lin=book.lining[book.active];
  r.shiftNote='Футеровка печи — '+liningNames[lin].toLowerCase()+'. '+warnings(r);
}
function includeDifferences(){
  if(!result||!result.plan||result.cost===null||result.comparison)return;
  const key=JSON.stringify([d(),book.cards,book.lining[book.active]]);
  if(compareKey!==key){alternatives=W.compare(book,d());compareKey=key;}
  comparison(result.goal,result,alternatives);
}
function comparison(goal,r,choices){
  if(r.cost===null)return quick?'':'<p>Для сравнения стоимости добавьте цены.</p>';
  const others=choices.filter(a=>a.goal!==goal&&a.r&&a.r.cost!==null);
  if(!others.length)return quick?'':'<p>Нет второго варианта с ценой.</p>';
  const lines=others.map(a=>{
    const diff=(Math.round(a.r.cost*100)-Math.round(r.cost*100))/100;
    const amount=Math.abs(diff).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})+' ₽';
    return (diff>0?'Экономия '+amount:diff<0?'Дороже на '+amount:'Та же стоимость')+' по сравнению с вариантом «'+(W.names[a.goal]||M.targets[a.goal])+'»';
  });
  const t=lines.join('. ')+'.';
  if(r===result)r.comparison='Стоимость материалов. '+t;
  return '<p class="saving">'+lines.map(l=>esc(l)+'.').join('<br>')+'</p>';
}

function helpPath(){
  const v=d(),key=problem,why=$('result').querySelector('h2')?.textContent;
  const hint=$('result').querySelector('.bad')?.textContent;
  if(key==='modifier')return [hint,'Указать обработку','openEstimate'];
  if(why==='Нужна доводка')return [hint,'Выбрать присадки','pick'];
  if(needRates())return ['Уточните усвоение.','Указать по своей карте','editFactors'];
  if(needWall(v))return ['Подтвердите толщину стенки отливки.','К толщине стенки','wallEdit'];
  if(plan()&&!v.profile&&!v.els.some(e=>e.lo||e.hi))return ['Выберите марку или укажите свой состав.','Свой состав','manual'];
  if(key==='target'||key==='base'||key==='cap'||key==='step'||key==='tol'){
    if(key==='cap'&&plan()&&K.n(v.target)>K.n(v.cap)+(K.n(v.tol)||0))return ['Запрошено '+v.target+' кг. Предел печи '+v.cap+' кг. Сверьте массу заказа с возможностями печи.','К массе','mass'];
    return [hint,['cap','step','tol'].includes(key)?'Настроить печь':'Проверить массу',['cap','step','tol'].includes(key)?'equipment':'fix'];
  }
  if(!selectedRows(v).length&&plan()&&(!key||/^r-\d+-(?:name|stock)$/.test(key)))return ['Выберите сырьё и укажите доступный запас.','К сырью','pick'];
  if(key){
    if(key==='refFamily')return [hint,'Указать металл','fix'];
    if(key.startsWith('v-'))return [hint+' Нужен анализ партии. Пустое поле не равно нулю.','Ввести анализ','fix'];
    if(key.endsWith('-price'))return [hint,'Проверить цену','fix'];
    if(key.startsWith('k-')||key.includes('yield')||key.startsWith('burn')||key==='heatBurn')return [hint,'Проверить коэффициенты','fix'];
    return [hint||'Заполните исходные данные.','Перейти к полю','fix'];
  }
  if(advice)return ['Выберите расчётную массу расплава.','Шаг и допуск','scales'];
  const msg=[why,hint].filter(Boolean).join('. ');
  if(why==='Недостаточно сырья')return [msg,'Проверить запасы','raw'];
  if(why==='Состав недостижим')return [msg+' Сверьте диапазоны с анализами партий.','К анализам сырья','raw'];
  if(why==='Шаг весов не подходит')return [msg,'Шаг и допуск','equipment'];
  if(why==='Превышение массы')return [msg,'Обязательные массы','engineer'];
  if(why==='Нарушен баланс шихты')return [msg,'Угар и усвоение','engineer'];
  return [msg||'Проверьте исходные данные.','Проверить параметры','engineer'];
}
function shiftLayout(){
  const p=plan(),v=d(),g=G.info(v),first=quick&&stage===1,count=selectedRows(v).length;
  refreshReplay();
  $('tool').classList.toggle('simple',quick&&p);
  show('question3',first&&p);show('live',first);
  set('orderName',first&&p?'Задание на плавку':p?'Параметры плавки':'Расчёт по пробе');
  $('gradePick').parentNode.querySelector('span').textContent=quick&&p?'Что плавим?':'Марка по заказу';
  if(p)$('target').parentNode.querySelector('span').textContent=quick?'Сколько расплава нужно, кг?':'Нужно расплава, кг';
  const issue=!result?helpPath():null;
  const a=$('target')||$('base');
  if(a)a.setAttribute('aria-label',a.parentNode.querySelector('span').textContent);
  if(!quick&&$('variant')&&g?.group==='cast')$('variant').title='Процесс берут из карты плавки, группу указывают по чертежу.';
  if($('process'))$('process').title='С жидким остатком нужны его масса и анализ. Доводку рассчитывают по пробе.';
  if($('step'))$('step').title='Дискретность взвешивания каждой новой навески, в килограммах.';
  if($('tol'))$('tol').title='Допустимое отклонение итоговой массы расплава в обе стороны.';
  if($('cap'))$('cap').title='Предельная масса именно жидкого металла по паспорту оборудования.';
  if($('heatBurn'))$('heatBurn').title='Доля массы всей новой шихты, которая не перейдёт в расплав.';
  const fix=issue?navButton(issue[2],issue[1],'quiet'):'';
  const action=issue&&['manual','pick'].includes(issue[2])?'':fix;
  html('solveHelp',fix);
  if(first){
    if(p){
      const names=selectedRows(v).map(a=>a.name||'Своя партия');
      html('question3','<b>Какое сырьё есть?</b><button data-ui="pick" id="pickRaw"><span>'+(count?'Партии в расчёте · '+count:'Выбрать материалы')+'</span><strong>Открыть каталог</strong></button>'+
        (count?'<p>'+esc(names.slice(0,3).join(', '))+(count>3?' и ещё '+(count-3):'')+'</p>':'')+
        (!v.demo&&count<M.limRows?navButton('fastList','Ввести списком или из Excel','quiet','id="fastOpen"'):'')+
        (!count&&!v.demo&&book.lots.some(l=>!l.demo&&K.n(l.stock)>0)?navButton('fromShelf','Подобрать со склада','quiet','id="fromShelf"'):''));

      if(count&&ungraded(v)<0)$('question3').insertAdjacentHTML('beforeend',v.rows.map((q,i)=>W.empty(q)?'':inlineLot(v,i,false)).join(''));
      if(g?.group==='ductile')$('variant').parentNode.classList.add('wallField');
    }
    html('quickOrder',(p?navButton('scales',K.n(v.step)>0?'Весы · '+massSmall(K.n(v.step)):'Задать шаг весов','quiet','title="Шаг весов и допуск для этой плавки"'):'')+(g?.group==='cast'?navButton('sp',v.variant?'S и P · '+g.condition:'Сера и фосфор','quiet'):'')+
      (!sample()?navButton('manual',v.profile?'Пределы состава':'Свой состав','quiet'):'')+
      navButton('rates16','Техпроцесс и угар','quiet'));
    const msg=result?'<b>'+(!p&&result.gross<1e-9?'Доводка по проверенным элементам не требуется':(p?'Взвесить ':'Добавить ')+f(result.gross,6)+' кг')+(result.cost===null?'':' · '+cash(result.cost))+'</b>':
      '<b>'+esc(issue[0])+'</b> '+action;
    const detail=(M.processes[v.process]+(v.cap?' · предел '+(K.n(v.cap)>0?f(K.n(v.cap),6):v.cap)+' кг':'')+(!advice&&v.step?' · шаг '+v.step+' кг':'')+(book.lining[book.active]?' · '+liningNames[book.lining[book.active]].toLowerCase()+' футеровка':''));
    const guided=needWall(v)||needRates()||shelfKey===coachKey()||(!(lastAddition&&lastAddition.key===addedKey())&&failed&&!v.pick&&['Состав недостижим','Недостаточно сырья'].includes(failed.reason))||(ungraded(v)>=0&&/^(v-|k-|r-|burn)/.test(problem));
    const line=guided?'':advice?massPanel(advice):'<div class="'+(result?'greenLine':'needLine')+'">'+msg+'</div>'+pickedPanel(result)+whySteps(v);
    const delta=result&&p&&!v.pick&&Math.abs(result.liquid-result.requested)>1e-9?
      '<p>Расплав <b>'+massValue(result.liquid)+'</b> ('+deltaText(result.liquid-result.requested)+'). В пределах допуска ±'+massSmall(result.allowed)+'.</p>':'';
    html('live',line+delta+finalMetric(result?.after)+'<p>'+esc(detail)+'</p>'+
      (warnings(result)?'<p class="review">'+esc(warnings(result))+'</p>':''));
    if(result&&p)html('moveStep',navButton('raw','Изменить партии')+navButton('compare','Сравнить варианты','primary'));
    if(advice)html('moveStep','');
    if(result&&v.pick)html('moveStep',navButton('compare','Сравнить варианты')+navButton('stage','К навескам','primary','data-p="4"'));
    if(!result&&p&&count&&!advice)html('moveStep',navButton('raw','Проверить сырьё'));
    if(!result&&p&&!count){
      if(!v.target)$('target').removeAttribute('aria-invalid');
      if(!v.profile&&!v.els.some(e=>e.lo||e.hi))html('moveStep',navButton('selectGrade','Выбрать марку','primary'));
      else if(!(K.n(v.target)>0))html('moveStep',navButton('mass','Указать массу','primary'));
      else if(issue[2]==='pick')html('moveStep',navButton('pick','Выбрать сырьё','primary'));
      else html('moveStep',navButton(issue[2],issue[1],'primary'));
    }
    if(!p&&!v.profile)$('grade').parentElement.hidden=false;
  }
  if(!quick&&g?.group==='cast'&&!$('castHelp'))$('params').insertAdjacentHTML('afterend',navButton('sp','Как выбрать процесс и группу отливки?','quiet','id="castHelp"'));
  if($('castHelp'))show('castHelp',!quick&&g?.group==='cast');
  if(!result&&stage===3&&quick)html('moveStep',navButton('raw','Проверить сырьё')+fix);
  if(result&&quick&&p&&stage===1)html('moveStep',(!v.pick?navButton('raw','Изменить партии'):'')+navButton('compare','Сравнить варианты')+navButton('stage','К навескам','primary','data-p="4"'));
  if(result&&quick&&p&&stage===2)html('moveStep',navButton('stage','Назад','','data-p="1"')+navButton('next','Сравнить варианты')+navButton('stage','К навескам','primary','data-p="4"'));
  if(quick&&stage===2&&!result)html('moveStep',navButton('stage','Назад','','data-p="1"')+navButton(issue[2],issue[1],'primary'));
  if(quick&&stage===2&&!result&&!advice&&(needRates()||['Состав недостижим','Недостаточно сырья'].includes(failed?.reason)))html('moveStep',navButton('stage','Назад','','data-p="1"')+navButton('goCoach','К подсказке ↓','primary'));
  if(advice&&quick&&stage>1)html('moveStep',navButton('stage','К заданию','','data-p="1"')+navButton('seeMass','Выбрать массу ↓','primary'));
  if((advice||needWall(v))&&quick&&stage===1)show('moveStep',false);
  $('output').classList.toggle('pendingMass',!!advice);
  if(!result&&$('problem')){$('problem').hidden=quick;if(!quick)html('solveHelp','');}
  if(!quick||stage===2)for(const [i,row] of v.rows.entries()){
    const btn=$('lot-'+i).querySelector('.lotQuick button');
    if(btn)btn.classList.toggle('incomplete',!row.stock.trim()||(K.n(row.stock)>0&&row.chem.some(c=>!c.value.trim())));
  }
  drawCoach();
  if(first&&!p&&result&&result.gross<1e-9){
    html('moveStep',isIron(v)?navButton('ironFact','К обработке по пробе','primary'):navButton('stage','К результату','primary','data-p="4"'));
    html('live','<div class="greenLine"><b>Доводка по проверенным элементам не требуется.</b></div>'+(result.beforeSi?'<p>Проверен Si до модифицирования · '+M.range(...result.beforeSi,5)+' %.</p>':''));
  }
}
function shiftAction(b){
  const action=b.dataset.ui;
  if(coachAction(b))return true;
  switch(action){
    case 'replay':replay();break;
    case 'undo':if(undo&&JSON.stringify(book)!==undo.after&&!confirm('После повтора вы изменили расчёт. Отменить эти изменения вместе с повтором?'))break;replay(true);break;
    case 'acceptMass':case 'cancelMass':changeMass(b);break;
    case 'seeMass':{
      const card=$(quick&&stage===1?'live':'result').querySelector('.massPanel');
      if(card){card.scrollIntoView({block:'center'});card.querySelector('button')?.focus({preventScroll:true});}
      break;
    }
    case 'scales':scales();break;
    case 'useScales':applyScales();break;
    case 'equipment':configDialog();break;
    case 'setMachine':commitConfig();break;
    case 'loadMachine':configDialog(true);break;
    case 'dropMachine':delete presets[book.active];persist('equipment',presets);dismiss();toast('Настройки для новых расчётов этого этапа удалены.');break;
    case 'sp':conditions();break;
    case 'skipSP':case 'setSP':{
      const type=$('method').value,group=$('group').value,variant=action==='skipSP'?'':type&&group?type+group:'';
      if(action==='setSP'&&(!type||!group))throw Error('Выберите оба условия или нажмите «Не подставлять пределы».');
      if(variant&&['a','b'].includes(book.lining[book.active])&&type!==book.lining[book.active])throw Error('Процесс расходится с настройкой футеровки. Сверьте «Моя печь» и карту плавки.');
      dismiss();if(variant!==d().variant)changeGrade('variant',variant);break;
    }
    case 'selectGrade':focus('gradePick');try{$('gradePick').showPicker?.()}catch{}break;
    case 'mass':focus('target');break;
    case 'fix':focus(problem);break;
    case 'raw':if(quick)navigate(2);else $('materials').scrollIntoView();break;
    case 'engineer':professional();toggle(true);$('order').scrollIntoView({block:'start'});break;
    case 'manual':if(quick&&stage!==1)navigate(1);targetsOpen=true;layout();if(!d().profile&&quick){professional();$('grade').focus();}else $('spec').scrollIntoView();break;
    case 'terms':glossary();break;
    case 'floor':floorScreen();break;
    case 'leaveFloor':$('operatorView').close();break;
    case 'floorClear':checks={};layout();floorScreen();break;
    case 'pick':catalog();break;
    case 'family':filterKind=b.dataset.kind;filterCards();break;
    case 'attach':attachPicked();break;
    case 'customRow':if(!d().rows.some(W.empty)&&d().rows.length>=M.limRows)throw Error('В списке уже 12 партий. Сначала уберите лишнюю строку.');dismiss();if(quick)navigate(2);if(d().rows.some(W.empty))focus('r-'+d().rows.findIndex(W.empty)+'-name');else $('plusRow').click();break;
    default:return false;
  }
  return true;
}
$('workPanel').addEventListener('input',e=>{
  if(['method','group'].includes(e.target.id))showSP();
  if(e.target.id==='findFeed')filterCards();
});


const categories={all:'Все',scrap:'Лом',iron:'Чугун',return:'Возврат',ferro:'Ферросплавы',extra:'Добавки',stock:'Со склада',mine:'Мои составы'};
let supplies=[];
function catalog(){
  supplySelection.clear();filterKind='all';
  const v=d(),has=new Set(v.rows.map(r=>r.name.toLowerCase().trim()));
  const stock=book.lots.flatMap((l,i)=>l.demo!==v.demo?[]:[{name:l.name,kind:'stock',index:i,source:'stock',hint:W.roles[l.role]+' · '+l.stock+' кг'+(l.price?' · '+l.price+' ₽/кг':''),values:l.values,exists:has.has(l.name.toLowerCase().trim())}]);
  const mine=book.library.flatMap(l=>l.demo&&!v.demo?[]:[{name:l.label,kind:'mine',source:'mine',feed:l,values:l.values,hint:'Состав из проекта'}]);
  const feeds=Array.from(F.catalog.values()).map(a=>{
    const kind=a.group==='ferro'?'ferro':a.group==='extra'?'extra':a.group==='cast'?'return':a.family==='iron'||['grey','ductile'].includes(a.group)?'iron':'scrap';
    return {kind,source:'feed',feed:{code:a.code,from:''},name:a.name,values:a.values,hint:a.std,also:a.group==='kind'?'scrap':kind==='iron'?'return':''};
  });
  supplies=[...stock,...mine,...feeds];
  panel(plan()?'Сырьё для плавки':'Добавки по пробе',
    needChem(v)+'<div class="findTop"><label><span>Поиск по марке, партии или названию</span><input type="search" id="findFeed" autocomplete="off" placeholder="Например, 3А, СЧ20, ФС75"></label>'+
    '<div class="filterRow">'+Object.entries(categories).filter(([k])=>k==='all'||supplies.some(x=>x.kind===k)).map(([k,n])=>navButton('family',n,'','data-kind="'+k+'"')).join('')+'</div></div>'+
    (quick&&plan()?'<p>Введите запас рядом с материалом. Отметка появится автоматически. Можно выбрать несколько позиций и заполнить запасы позже. Для смешанного лома нужен анализ.</p>':'<p>Отметьте позиции. Складские партии переносятся со своими данными. Для каталога задайте запас и сверьте состав по анализу.</p>')+
    '<div id="supplyCards"></div><div class="stockBar stick">'+navButton('attach','Добавить','primary','id="attach" disabled')+navButton('customRow','Свой материал','quiet')+'</div>');
  filterCards();$('findFeed').focus({preventScroll:true});
}
const fold=s=>s.toLowerCase().replace(/ё/g,'е').replace(/[\s.,·-]/g,'').replace(/[abckmopxt]/g,c=>'авскморхт'['abckmopxt'.indexOf(c)]);
function filterCards(){
  const q=fold($('findFeed').value);
  for(const e of document.querySelectorAll('[data-kind]'))e.setAttribute('aria-pressed',String(e.dataset.kind===filterKind));
  html('supplyCards',supplies.map((l,i)=>{
    if(filterKind!=='all'&&l.kind!==filterKind&&filterKind!==l.also)return '';
    if(q&&!fold(l.name+' '+(l.feed?.code||'')+' '+l.hint+' '+categories[l.kind]).includes(q))return '';
    const chem=d().els.map(e=>e.id+' '+(l.values[e.id]?l.values[e.id]+' %':'—')).join(' · ');
    const editable=plan()&&l.source!=='stock';
    const quantity=editable?'<label class="tileKg"><span>Запас, кг</span><input type="text" inputmode="decimal" data-quantity="'+i+'" aria-label="Запас, кг · '+esc(l.name)+'" autocomplete="off" maxlength="20" value="'+esc(l.kg||'')+'" placeholder="кг"></label>':'';
    return '<div class="feedChoice"><label class="feedTile"><input type="checkbox" id="tile-'+i+'" data-tile="'+i+'" '+(l.exists?'disabled ':supplySelection.has(i)?'checked ':'')+'><span><b>'+esc(l.name)+'</b><small>'+esc(l.hint)+'</small><small>'+esc(chem)+'</small>'+(l.exists?'<small>Уже в расчёте</small>':'')+'</span></label>'+quantity+status15(l,i)+(editable?lotDetails(l,i):'')+'</div>';
  }).join('')||'<p>Совпадений нет. Попробуйте другую марку или добавьте свой материал.</p>');
  updateAttach();
}
function updateAttach(){set('attach','Добавить'+(supplySelection.size?' · '+supplySelection.size:''));button('attach',!supplySelection.size);}
$('workPanel').addEventListener('change',e=>{
  if(e.target.dataset.tile!==undefined){
    const id=+e.target.dataset.tile;
    if(e.target.checked)supplySelection.add(id);else{
      supplySelection.delete(id);supplies[id].kg='';
      const a=$('workPanel').querySelector('[data-quantity="'+id+'"]');if(a)a.value='';
    }
    updateAttach();errPanel('');
  }
});
function attachPicked(){
  if(!supplySelection.size)return;
  const selected=[...supplySelection].map(i=>supplies[i]);
  attachRows(selected,d(),quick&&plan()&&selected.every(x=>x.source==='stock'||x.kg));
}
function attachRows(selected,v,direct){
  for(const x of selected)if(x.kg&&!K.pct(x.kg,0.000001,1000000))
    throw Error(x.name+' — укажите положительный запас в кг или оставьте поле пустым.');
  const lots=selected.filter(x=>x.source==='stock').map(x=>book.lots[x.index]);
  const feed=selected.filter(x=>x.source!=='stock');
  let w=clone(v);
  const valid=w.rows.map((r,i)=>i).filter(i=>!W.empty(w.rows[i])||Object.values(w.inactive).some(a=>a.chem[i].value||a.chem[i].recovery));
  w.rows=valid.map(i=>w.rows[i]);
  for(const a of Object.values(w.inactive))a.chem=valid.map(i=>a.chem[i]);
  const start=w.rows.length;
  if(start+selected.length>M.limRows)throw Error('В расчёте до '+M.limRows+' партий. Сейчас выбрано '+(start+selected.length)+'. Снимите лишние отметки.');
  if(lots.length)w=W.add(w,lots);
  for(const x of feed){
    const i=w.rows.length;
    w.rows.push(M.row(w.els.length));
    for(const a of Object.values(w.inactive))a.chem.push({value:'',recovery:''});
    F.replace(w,i,clone(x.feed));if(x.kg)w.rows[i].stock=x.kg;
    if(x.values){
      const vals=w.els.map(e=>x.values[e.id]||'');
      checkLot(vals,x.price||'');w.rows[i].price=x.price||'';
      vals.forEach((val,j)=>w.rows[i].chem[j].value=val);
    }
  }
  if(guided15.has(d()))guided15.add(w);
  dismiss();delete w.pick;book[book.active]=w;dirty[book.active]=true;stage=direct?1:2;redraw();
  if(direct){
    if(wantRun&&(result||advice||pending(w))){continueRun();return;}
    wantRun=false;
    const target=!$('coach').hidden&&!result?$('coach'):$('live');
    target.scrollIntoView({block:target.id==='coach'?'start':'center'});return;
  }
  alertBar('Добавлено партий — '+selected.length+'. Сверьте запас, цену и анализ. Неизвестные доли не заменяйте нулём.');
  if(feed.length)focus('r-'+(start+lots.length+Math.max(0,feed.findIndex(a=>!a.kg)))+'-stock');else $('materials').scrollIntoView({block:'start'});
}
function floorScreen(){
  if(!result)return;
  const r=result,rows=r.used.filter(a=>a.x>1e-10);
  const mass=n=>n>0&&n<1?f(n*1000,6)+' г':f(n,7)+' кг';
  html('operatorView','<div class="split"><h2 id="operatorTitle">Экран плавильщика</h2>'+navButton('leaveFloor','Закрыть')+'</div>'+
    '<div class="floorGrade"><strong>'+esc(r.grade||'Без марки')+'</strong><span>'+esc(r.ref||r.process)+' · '+f(r.liquid,6)+' кг расплава</span></div>'+
    (r.pick?'<p>'+esc(pickedMessage(r))+'</p>':'')+
    '<div class="floorNotice">'+(r.demo?'Учебный пример. Для производства не применять. ':'Предварительный расчёт. Сверьте с картой плавки. ')+
    'Строки не задают порядок загрузки. '+esc(warnings(r))+'</div>'+
    '<div class="measured"><b id="markedKg"></b><span id="markedCount"></span></div><progress id="weighProgress" aria-label="Масса отмеченных партий"></progress>'+
    (rows.map(a=>'<label class="bigLot"><input type="checkbox" data-floor="'+a.i+'" '+(checks[a.i]?'checked':'')+'><span>'+esc(a.name)+'</span><strong>'+mass(a.x)+'</strong></label>').join('')||'<p>По расчёту присадки не нужны.</p>')+
    '<div class="stockBar">'+navButton('ticket','Печать листа','primary')+navButton('floorClear','Снять отметки')+navButton('leaveFloor','К расчёту')+'</div>');
  floorUpdate();
  if(!$('operatorView').open)$('operatorView').showModal();
}
function floorUpdate(){
  const rows=result.used.filter(a=>a.x>1e-10),done=rows.filter(a=>checks[a.i]);
  const sum=done.reduce((s,a)=>s+a.x,0);
  set('markedKg','Осталось взвесить '+f(Math.max(0,result.gross-sum),7)+' кг');
  set('markedCount','Отмечено '+done.length+' из '+rows.length+' · '+f(sum,7)+' кг');
  $('weighProgress').max=result.gross||1;$('weighProgress').value=result.gross?sum:1;
}
$('operatorView').addEventListener('change',e=>{
  const i=e.target.dataset.floor;if(i===undefined||!result)return;
  checks[i]=e.target.checked;floorUpdate();html('weigh',ticket(result));
});
function glossary(){
  const defs=[
    ['Шихта и завалка','Шихта — материалы для плавки. Масса завалки показывает, сколько нового сырья нужно загрузить. После потерь получится меньше жидкого металла.'],
    ['Предел печи и остаток','Предельная масса относится к расплаву. Остаток — металл от предыдущей плавки, он уже входит в заданную массу. Нужны его масса и анализ.'],
    ['Футеровка, процесс выплавки и группа отливки','Футеровка — огнеупорная облицовка печи. Процесс выплавки стали уточняют по технологической карте, группу отливки — по чертежу. Оба параметра нужны для выбора предельного содержания серы и фосфора.'],
    ['Угар, выход и усвоение','Угар показывает, какая доля исходной массы теряется при плавке. Выход показывает, какая доля массы материала переходит в расплав. Усвоение рассчитывают отдельно для каждого элемента относительно его исходной массы.'],
    ['Процентные пункты (п. п.)','В процентных пунктах показываем разницу между двумя массовыми долями, выраженными в процентах. Например, рост с 0,20 до 0,25 % составляет 0,05 п. п.'],
    ['Лом и возврат','Лом группируют по виду или известной марке. Возврат — собственный материал, который снова идёт в плавку. Для критерия «Максимум возврата» проверьте назначение партий.'],
    ['Ферросплавы, присадки и доводка','Ферросплав — сплав железа с другими элементами. Присадки добавляют для изменения состава. Доводку считают по массе ванны и фактической пробе.'],
    ['Навеска, шаг весов и допуск','Навеска — сколько взвесить из партии. Масса кратна шагу весов, если он задан. Допуск задаёт разрешённое отклонение итоговой массы. Если попасть в него невозможно, выберите предложенную массу для отдельного расчёта. Исходная цель сохраняется.'],
    ['Анализ, массовая доля и ppm','Все доли состава даны в процентах от массы. Миллионные доли (ppm) при импорте делятся на 10 000. Укажите фактическое значение или подтверждённый диапазон.'],
    ['Критерий подбора и запас по составу','Цена учитывает только новые материалы. Запас показывает расстояние от прогноза до ближайшего предела относительно ширины разрешённого интервала. Это не вероятность брака. Односторонние границы проверяются отдельно.'],
    ['Карта и справочные коэффициенты','Карта хранит коэффициенты для материала и процесса. Ручные правки имеют приоритет. Справочные значения требуют проверки на своём участке. «По выходу» означает допущение.'],
    ['Химические элементы',Object.entries(M.names).map(([k,v])=>k+' — '+v.toLowerCase()).join(', ')+'.']
  ];
  panel('Словарь металлурга','<label><span>Поиск по термину</span><input type="search" id="termFilter" placeholder="Например, угар или усвоение"></label><div id="termList">'+defs.map(([key,desc])=>'<section><h3>'+esc(key)+'</h3><p>'+esc(desc)+'</p></section>').join('')+'</div><p id="noTerm" hidden>Совпадений нет. Попробуйте часть слова.</p>');
  $('termFilter').oninput=e=>{
    const list=[...$('termList').children];for(const el of list)el.hidden=!fold(el.textContent).includes(fold(e.target.value));show('noTerm',list.every(x=>x.hidden));
  };
}


// Помощник не меняет проект до выбора пользователя.
let coachExample=null,coachSession=null,lastAddition=null,shelfKey='';

// Все предложения привязаны к снимку ввода, ни одно не меняет склад.
let basket=null,basketDialog=null,coefDialog=null;
const recipeLimit=t=>t.hasLo&&t.hasHi?range(t.lo,t.hi,6):t.hasLo?'≥ '+f(t.lo,6):'≤ '+f(t.hi,6);
function forecast(chemistry){
  return '<table class="previewChem" aria-label="Состав расплава до принятия варианта"><thead><tr><th>Элемент</th><th>Прогноз, %</th><th>Пределы, %</th></tr></thead><tbody>'+
    chemistry.map(e=>'<tr><th scope="row" title="'+esc(M.names[e.id])+'">'+esc(e.id)+'</th><td>'+range(e.from,e.to,6)+'</td><td>'+recipeLimit(e)+'</td></tr>').join('')+'</tbody></table>';
}
function recipeDetail(a){
  return '<details class="allNeeds"><summary>Все навески · '+massValue(a.r.gross)+'</summary>'+
    a.r.used.filter(x=>x.x>1e-9).map(x=>'<div><span>'+esc(x.name)+'</span><b>'+massSmall(x.x)+'</b></div>').join('')+
    '<p>Потери '+massValue(a.r.loss)+'.</p></details>';
}
const inspectKey=s=>s.trim().toLowerCase();
function stockText(r,q){
  const remain=Math.max(0,q.stock-q.x);
  return q.name+' · '+(q.outside?'подтверждено под расчёт ':'доступно ')+massSmall(q.stock)+', взять '+massSmall(q.x)+', остаток '+massSmall(remain)+'. '+W.explain(r,q);
}
function balanceTable(r,items=[]){
  return '<div class="stockReport" role="group" aria-label="Запасы и назначение партий">'+r.used.map(q=>{
    const suggested=items.some(t=>!t.record&&!t.defined&&inspectKey(t.name)===inspectKey(q.name));
    const remain=Math.max(0,q.stock-q.x);
    return '<div class="balanceLine"><b>'+esc(q.name)+'</b><div><span>'+(suggested?'В наличии':q.outside?'Под расчёт':'Имеется')+'<strong>'+(suggested?'Уточнить':massSmall(q.stock))+'</strong></span><span>Взять<strong>'+massSmall(q.x)+'</strong></span><span>Останется<strong>'+(suggested?'—':massSmall(remain))+'</strong></span></div>'+
      '<small>'+esc(W.explain(r,q))+'</small></div>';
  }).join('')+'</div>';
}
function alternativesBar(options,selected,mode){
  const names={few:'Присадки шихты',margin:'Запас по составу',cost:'Минимум затрат'};
  const tiles=Object.keys(names).map(key=>{
    const a=options[key],m=a?W.metrics(a):null;
    const main=!m?(key==='cost'?'Нужны цены':'Нет варианта'):key==='cost'?cash(m.cost):key==='few'?massSmall(m.add):f(m.margin,4)+' %';
    const caption=!m?(key==='cost'?'по всем партиям':'по этим данным'):key==='margin'?'ширины диапазона':key==='few'?'минимум без модификаторов':'за шихту';
    return '<button type="button" class="choice" data-ui="'+mode+'" data-choice="'+key+'" aria-pressed="'+(selected===key)+'" '+(!m?'disabled':'')+'><span>'+names[key]+'</span><strong>'+main+'</strong><small>'+caption+'</small></button>';
  }).join('');
  const own=options.own,qty=own?massSmall(W.metrics(own).own):'';
  return '<div class="tri" aria-label="Сравнение вариантов">'+tiles+'</div>'+
    (own?navButton(mode,'Максимально использовать имеющееся сырьё · '+qty,'ownBtn','data-choice="own" aria-pressed="'+(selected==='own')+'"'):'')+
    (selected==='own'?'<p class="coachNote">Считаю основу и возврат с заданным запасом. Проверьте отступ от границ состава.</p>':'');
}
let latestSet;
function nowOptions(v){
  const key=coachKey();
  if(latestSet?.key!==key){
    const o={};
    for(const goal of ['few','margin','cost','own']){
      if(goal==='cost'&&result.cost===null||goal==='margin'&&result.margin===null)continue;
      try{const r=v.goal===goal?result:K.use(M,book,{...v,goal});if(r.ok)o[goal]={r};}catch{}
    }
    latestSet={key,o};
  }
  return splitLoads(result)+alternativesBar(latestSet.o,v.goal,'nowGoal')+balanceTable(result)+
    (!latestSet.o.cost?navButton('setPrices','Указать цены партий','quiet'):'');
}
function basketSearch(s){
  if(basket!==s||coachKey()!==s.key)return;
  const job=s.job;
  if(job.good)W.review(book,job,s.options,[]);
  else {
    const items=job.sets[s.index++];
    if(items)W.review(book,job,s.options,items);
    if(s.index<job.sets.length&&(s.index<12||!Object.keys(s.options).length&&s.index<48)){
      setTimeout(()=>basketSearch(s),4);return;
    }
  }
  s.done=true;
  s.choice=s.options[s.choice]?s.choice:Object.keys(s.options)[0];s.best=s.options[s.choice];
  if(basket===s&&coachKey()===s.key)drawCoach();
}
function newBasket(v,remove=[],except=new Set(),limits={},back=null,note='',prices={},compare=false){
  const s=basket={key:coachKey(),remove,except,limits,back,note,prices,done:false,index:0,choice:back?.choice||'margin',options:{}};
  try{s.job=W.assemble(book,v,except,limits,remove,prices);}
  catch(e){s.done=true;s.invalid=e.message;return s;}
  if(s.job.current&&!s.job.good&&!compare){s.done=true;s.suggest=true;}
  else setTimeout(()=>basketSearch(s),back?5:65);
  return s;
}
function currentBasket(){
  if(basket&&basket.key===coachKey()&&basket.done)return basket;
  toast('Данные изменились. Проверьте новый вариант.');return null;
}
function swapBtn(it,i,what='swapNeed',more=''){
  return navButton(what,'Заменить','quiet swapNeed','data-need="'+i+'" aria-label="Заменить '+esc(it.name)+'" '+more);
}
function correction(s){
  const p=s.job.problem,near=p.near,one=near.options[0],r=K.use(M,book,{...s.job.base,pick:one.value});
  return '<div class="recipeCard correction"><h3>Можно обойтись имеющимся сырьём</h3>'+
    '<p>Изменение массы требует согласования. Задание останется прежним.</p>'+
    near.options.map((a,i)=>'<div class="nearAlternative"><div><strong>'+massValue(a.liquid)+'</strong><span>'+deltaText(a.delta)+'</span></div>'+
      navButton('acceptAvailable','Принять массу',i?'':'primary','data-value="'+a.value+'"')+'</div>').join('')+
    (!near.certain?'<p>Возможны более близкие варианты.</p>':'')+
    (r.ok?finalMetric(r.after)+balanceTable(r)+forecast(r.analysis):'')+
    '<div class="needActions">'+(s.job.sets.length?navButton('stillSearch','Сравнить с добавлением сырья','quiet'):'')+
    (s.job.extra.length?navButton('limitNeeds','Уточнить запасы','quiet'):'')+'</div></div>';
}
function basketView(v,remove=[]){
  const s=basket?.key===coachKey()?basket:newBasket(v,remove);
  if(!s.done)return '<p role="status" class="basketBusy">Сравниваю навески, отступ от границ и стоимость…</p>';
  const back=s.back?navButton(s.storedBack?'backStored':'backNeeds','Вернуть предыдущий вариант','quiet'):'';
  const notice=s.note?'<p role="status" class="basketMessage">'+esc(s.note)+'</p>':'';
  if(s.suggest)return notice+correction(s)+back;
  const a=s.best;
  if(!a){
    const reason=s.invalid?esc(s.invalid):v.goal==='cost'?'Для расчёта по цене нужны партии с указанной стоимостью.':
      'Среди проверенных сочетаний подходящего набора не нашлось. Сверьте запасы и фактические анализы.';
    const gaps=[...new Set((s.job?.skipped||[]).flatMap(t=>t.fields))];
    return notice+'<p>'+reason+'</p>'+(gaps.length?'<p>Часть материалов пропущена. Не заданы коэффициенты усвоения для '+gaps.map(esc).join(', ')+'.</p>':'')+
      '<div class="coachButtons">'+back+(s.job?.extra.length?navButton('limitNeeds','Уточнить запасы','quiet'):'')+navButton('pick','Открыть каталог','quiet')+(quick?navButton('raw','Мои партии','quiet'):'')+'</div>';
  }
  const missing=s.job.blocked.length,stored=a.items.length&&a.items.every(t=>t.record)&&!s.job.extra.length&&!missing;
  const title=missing?(a.items.length?'Вместо ':'Расчёт без ')+esc(s.job.blocked.map(r=>r.name).join(', ')):a.items.length?'Что понадобится дополнительно':'Хватает заявленного сырья';
  const unknown=a.items.some(t=>!t.record&&!t.defined);
  const list=a.items.map((t,i)=>{
    const desc=t.record?'Со склада · '+esc(t.stock)+' кг':t.defined?'Указано · '+esc(t.stock)+' кг':'Из каталога';
    const item=t.record?'<b>'+esc(t.name)+'</b>':navButton('stockCandidate',t.name,'quiet needName','data-code="'+esc(t.code)+'" title="Открыть в каталоге и ввести фактический запас"');
    return '<div class="needLineItem"><div>'+item+'<small>'+desc+'</small></div><strong>'+massSmall(t.x)+'</strong>'+swapBtn(t,i,stored?'swapStored':'swapNeed')+'</div>';
  }).join('');
  const label=unknown?(missing?'Есть в наличии · заменить':'Есть в наличии · добавить'):missing?(a.items.length?'Применить замену':'Убрать из расчёта'):'Добавить в расчёт';
  const confirm=unknown?'Подтвердите наличие указанных навесок или уточните запасы.':'Складские остатки сохранятся.';
  const message=(a.near?' Массу согласуйте отдельно.':'')+(missing?' Партии без коэффициентов будут исключены.':'');
  const m=W.metrics(a),delta=Math.abs(a.delta)>1e-10?' ('+deltaText(a.delta)+')':'';
  const empty=m.initial<1e-8?'<p class="basketMessage">Полная замена. Исходные партии не расходуются.</p>':'';
  return notice+alternativesBar(s.options,s.choice,'chooseGoal')+'<div class="recipeCard"><div class="needTitle">'+title+'</div>'+list+empty+
    '<div class="needTotal"><span>'+(a.r.after?'До обработки':'Прогноз расплава')+'</span><strong>'+massValue(a.r.liquid)+delta+'</strong></div>'+
    finalMetric(a.r.after)+'<div class="needCriterion">'+esc(M.targets[a.w.goal])+(a.r.margin===null?'':' · отступ '+f(a.r.margin,4)+' % ширины диапазона')+'</div>'+
    '<div class="needActions">'+navButton(stored?'addStock':'approveNeeds',label,'primary')+navButton('limitNeeds','Уточнить запасы и цены','quiet')+back+'</div>'+
    '<p class="coachNote">'+confirm+message+'</p><div class="needBase">'+balanceTable(a.r,a.items)+'</div>'+forecast(a.r.analysis)+recipeDetail(a)+
    '<p class="coachNote">Шихта '+massValue(a.r.gross)+' · потери '+massValue(a.r.loss)+'. Лучшие варианты среди проверенных сочетаний. '+esc(warnings(a.r))+'</p></div>';
}
function editNeeds(s){
  basketDialog=s;
  const pair=(title,id,kg,id2,price)=>'<h3>'+esc(title)+'</h3><div class="fastSetup">'+
    (id?field(id,'Запас, кг',kg,'По потребности'):'')+field(id2,'Цена, ₽/кг',price,'Без оценки')+'</div>';
  const additions=s?[...s.job.extra,...(s.best?.items||[])]:[];
  panel('Запасы и цены партий',
    (s?'<p>Ноль в запасе исключит позицию. Для каталога пустой запас означает расчёт по потребности. Чтобы сравнить стоимость, укажите запасы и цены всех партий.</p>':'')+
    additions.map((t,i)=>pair(t.name,'needKg-'+i,t.record||t.defined?t.stock:'','needPrice-'+i,t.price??t.record?.price??'')).join('')+
    d().rows.map((q,i)=>K.n(q.stock)>0&&!s?.remove.includes(i)?pair(q.name,'','','priceBase-'+i,s?.prices[inspectKey(q.name)]??q.price):'').join('')+
    '<p>Складские данные сохранятся.</p><div class="stockBar stick">'+navButton('retestNeeds','Пересчитать','primary')+navButton('close','Отмена','quiet')+'</div>');
}
function retestNeeds(){
  const s=basketDialog,limits={...s?.limits},prices=Object.create(null);
  if(s&&s!==currentBasket())throw Error('Задание изменилось. Повторите подбор.');
  const price=id=>{
    const val=$(id).value.trim();if(val&&!K.pct(val,0,1e7))throw Error('Сверьте цены за килограмм.');return val;
  };
  d().rows.forEach((q,i)=>{if($('priceBase-'+i))prices[inspectKey(q.name)]=price('priceBase-'+i);});
  if(!s){
    d().rows.forEach(q=>{if(Object.hasOwn(prices,inspectKey(q.name)))q.price=prices[inspectKey(q.name)];});
    dismiss();dirty.plan=true;redraw();return;
  }
  [...s.job.extra,...(s.best?.items||[])].forEach((t,i)=>{
    const x=$('needKg-'+i).value.trim(),cost=price('needPrice-'+i);
    if(!x&&!t.record){if(cost)throw Error(t.name+' — укажите запас для расчёта цены.');delete limits[t.token];return;}
    if(!K.pct(x,0,t.record?K.n(t.record.stock):1e6))throw Error(t.name+' — укажите запас от 0 до '+(t.record?t.record.stock:'1 000 000')+' кг.');
    limits[t.token]={...t,stock:x,price:cost};
  });
  dismiss();basketDialog=null;
  newBasket(d(),s.remove,s.except,limits,s,'Пересчёт с уточнёнными запасами.',prices);drawCoach();
}
function commitBasket(s,w,names){
  const before=clone(d()),removed=s.job.blocked.map(r=>r.name);
  if(guided15.has(d())){guided15.add(w);guided15.add(before);}
  book.plan=w;lastAddition={before,key:addedKey(),names:names.join(', '),removed};
  basket=null;dirty.plan=true;stage=1;redraw();
  $(advice&&quick?'live':result&&quick?'moveStep':'coach').scrollIntoView({block:'center'});
}
function useNeeds(s){
  const a=s.best;if(!a)return;
  const check=W.confirmRecipe(book,{...s.job.base,goal:a.w.goal},a.items);
  if(!check||check.near?.value!==a.near?.value||check.r.used.length!==a.r.used.length||
     check.r.used.some((r,i)=>Math.abs(r.x-a.r.used[i].x)>1e-7)){
    basket=null;drawCoach();toast('Навески изменились. Проверьте новый расчёт.');return;
  }
  commitBasket(s,check.w,[...s.job.extra,...check.items].map(t=>t.name));
}

function editFactors(){
  const rows=W.missingFactors(book,d());
  if(!rows.length)return;
  coefDialog={rows,key:coachKey()};
  panel('Коэффициенты усвоения',
    '<p>Введите доли перехода элементов в металл по вашей карте для этого процесса, от 0 до 100 %. Без данных оставьте поля пустыми и подберите замену.</p>'+
    rows.map(x=>'<h3>'+esc(x.name)+'</h3><div class="fastSetup">'+x.missing.map(y=>field('manualRec-'+x.i+'-'+y.j,M.names[y.id]+' ('+y.id+'), %','','По карте')).join('')+'</div>').join('')+
    '<div class="stockBar stick">'+navButton('applyFactors','Применить','primary')+navButton('close','Отмена','quiet')+'</div>');
}
function applyFactors(){
  if(!coefDialog||coefDialog.key!==coachKey())throw Error('Состав задания изменился.');
  const w=clone(d());
  for(const x of coefDialog.rows)for(const y of x.missing){
    const value=$('manualRec-'+x.i+'-'+y.j).value.trim();
    if(!K.pct(value))throw Error(x.name+' · '+y.id+' — укажите усвоение от 0 до 100 % по карте.');
    w.rows[x.i].chem[y.j].recovery=value;
  }
  dismiss();coefDialog=null;delete w.pick;book[book.active]=w;dirty[book.active]=true;redraw();
}
function needRates(){
  return plan()&&/^k-\d+-\d+$/.test(problem)&&W.missingFactors(book,d()).length>0;
}
function missingView(v){
  const gaps=W.missingFactors(book,v);
  const problemText=gaps.map(it=>esc(it.name)+' · '+it.missing.map(m=>m.id).join(', ')).join('<br>');
  const mayReplace=gaps.every(x=>!v.rows[x.i].min.trim()||K.n(v.rows[x.i].min)===0)&&v.rows.some((r,i)=>K.n(r.stock)>0&&!gaps.some(a=>a.i===i));
  return '<h3>Не задано усвоение</h3><p>'+problemText+'</p>'+navButton('editFactors','Указать по своей карте','quiet')+
    (mayReplace?basketView(v,gaps.map(x=>x.i)):'<p>Проверьте обязательные массы и подберите сырьё с известными коэффициентами.</p>'+navButton('pick','Открыть каталог','quiet'));
}
function basketAction(b){
  if(handleFlow(b))return true;
  const k=b.dataset.ui;
  switch(k){
    case 'treatOpen':treatOpen();break;
    case 'treatCalc':treatCalc();break;
    case 'treatSave':saveTreatment();break;
    case 'treatDraft':storeTreatment();break;
    case 'applyInline':applyInline(+b.dataset.lot);break;
    case 'editFactors':editFactors();break;
    case 'applyFactors':applyFactors();break;
    case 'limitNeeds':{const s=currentBasket();if(s)editNeeds(s);break;}
    case 'setPrices':editNeeds(null);break;
    case 'retestNeeds':retestNeeds();break;
    case 'addStock':if(!basket)return false;
    case 'approveNeeds':{const s=currentBasket();if(s)useNeeds(s);break;}
    case 'chooseGoal':{
      const s=currentBasket(),goal=b.dataset.choice;
      if(s?.options[goal]){s.choice=goal;s.best=s.options[goal];drawCoach();}
      break;
    }
    case 'nowGoal':{
      if(!result||latestSet?.key!==coachKey()||!latestSet.o[b.dataset.choice])return true;
      d().goal=b.dataset.choice;if(lastAddition)lastAddition.key=addedKey();
      dirty.plan=true;redraw();$('coach').scrollIntoView({block:'nearest'});break;
    }
    case 'acceptAvailable':{
      const s=currentBasket(),value=b.dataset.value;
      if(!s?.job.problem.near?.options.some(a=>a.value===value))return true;
      const w={...clone(s.job.base),pick:value};
      if(!K.use(M,book,w).ok)throw Error('Сверьте новые данные плавки.');
      commitBasket(s,w,s.job.extra.map(t=>t.name));break;
    }
    case 'stillSearch':{
      const s=currentBasket();if(!s)return true;
      newBasket(d(),s.remove,s.except,s.limits,s,'Сравнение с дополнительным сырьём.',s.prices,true);drawCoach();break;
    }
    case 'swapStored':
    case 'swapNeed':{
      const s=currentBasket(),t=s?.best?.items[+b.dataset.need];
      if(!t)return true;
      const except=new Set(s.except);except.add(t.token);
      newBasket(d(),s.remove,except,s.limits,s,'Исключено из подбора · '+t.name+'.',s.prices,true);
      basket.storedBack=k==='swapStored';drawCoach();break;
    }
    case 'backStored':
    case 'backNeeds':{
      const s=currentBasket();if(!s?.back)return true;
      basket=s.back;drawCoach();break;
    }
    default:return false;
  }
  return true;
}


function wallInput(el){
  const v=d(),val=el.value.trim(),band=M.wallBand(v.profile,val);
  v.wallMm=val;dirty[book.active]=true;
  if(band&&band!==v.variant){
    if(G.info(v).changed&&!confirm('Для этой толщины нужна другая группа. Заменить изменённые пределы состава пределами группы?')){
      v.wallMm='';el.value='';wallChecked='';refresh();return;
    }
    routeChange(v);F.complete(v);G.apply(v,v.profile,band,v.more);$('variant').value=band;targets();describe();
  }
  wallChecked=band?wallKey(v):'';
  $('variant').parentElement.hidden=!!val;
  set('bandText',band?G.catalog.get(v.profile).conditions[band]:val?badWall(v):'Или выберите группу ниже');
  refresh(el.id);
}
function badWall(v){
  return K.n(v.wallMm)>100&&['ВЧ60','ВЧ70'].includes(v.profile)?'Для '+v.profile+' свыше 100 мм пределы не заданы. Задайте состав по карте вручную.':'Введите положительную толщину в миллиметрах.';
}
function groupField(c,v){
  if(c?.group!=='ductile'||!plan())return '';
  const val=v.wallMm||'',band=M.wallBand(v.profile,val);
  return '<label class="wallField numericWall"><span>Толщина стенки отливки, мм</span>'+
    input('wallMm','Толщина стенки отливки, мм',val,'По чертежу',false,'',16)+
    '<small id="bandText">'+esc(band?c.conditions[band]:val?badWall(v):'Или выберите группу ниже')+'</small></label>';
}
function originOptions(code,from){
  const list=F.origins(code);
  if(!list.length)return '';
  return option('','Смешанный лом · по анализу',from)+list.map(t=>option(t.code,t.name.replace(/^(Лом стали |Возврат )/,''),from)).join('');
}
function chemCells(i,vals,inline){
  return d().els.map((e,j)=>'<label><span>'+esc(M.names[e.id])+' · '+e.id+', %</span><input id="'+(inline?'lotVal':'cardVal')+'-'+i+'-'+j+'" '+(inline?'':'data-assay-cell="'+i+'" data-element="'+j+'" ')+'value="'+esc(vals[j]||'')+'" maxlength="40" inputmode="decimal" autocomplete="off" placeholder="По анализу"></label>').join('');
}
function lotDetails(l,i){
  const orig=originOptions(l.feed.code,l.feed.from);
  return '<details class="lotData" '+(l.expanded?'open':'')+' data-edit-card="'+i+'"><summary>'+(orig?'Марка лома, анализ и цена':'Состав и цена')+'</summary>'+
    (orig?'<label><span>Исходная марка однородного лома</span><select data-origin="'+i+'">'+orig+'</select></label>':'')+
    '<div class="assayGrid">'+chemCells(i,d().els.map(e=>l.values[e.id]),false)+
    '<label><span>Цена, ₽/кг</span><input data-purchase="'+i+'" value="'+esc(l.price||'')+'" maxlength="20" inputmode="decimal" placeholder="Не задана"></label></div>'+
    '<small>Доли в процентах. Для смеси введите анализ партии. Неизвестное значение оставьте пустым.</small></details>';
}
function checkLot(vals,price){
  if(price&&!K.pct(price,0,1e7))throw Error('Проверьте цену партии за килограмм.');
  let total=0;
  vals.forEach((val,j)=>{if(val.trim())total+=M.chemistry(val,'',d().els[j].id).lo;});
  if(total>100+1e-10)throw Error('Сумма минимальных содержаний превышает 100 %. Сверьте анализ партии.');
}
function inlineLot(v,i,open){
  const r=v.rows[i],orig=originOptions(r.feed?.code,r.feed?.from);
  return '<details class="lotData inCoach" '+(open?'open':'')+'><summary>'+esc(r.name)+' · '+(open?'Ввести анализ':'Запас и анализ')+'</summary>'+
    (orig?'<label><span>Исходная марка однородного лома</span><select id="lotFrom-'+i+'" data-lot-origin="'+i+'">'+orig+'</select></label>':'')+
    '<div class="assayGrid">'+field('lotKg-'+i,'Запас, кг',r.stock)+field('lotPrice-'+i,'Цена, ₽/кг',r.price,'Не задана')+chemCells(i,r.chem.map(a=>a.value),true)+'</div>'+
    '<p class="lotHint" id="lotError-'+i+'" role="alert"></p>'+navButton('applyInline','Применить анализ и запас','primary','data-lot="'+i+'"')+'</details>';
}
function applyInline(i){
  try{
    const w=clone(d()),r=w.rows[i],price=$('lotPrice-'+i).value.trim(),kg=$('lotKg-'+i).value.trim();
    if(!K.pct(kg,0.000001,1e6))throw Error('Укажите положительный запас в килограммах.');
    const vals=w.els.map((e,j)=>$('lotVal-'+i+'-'+j).value.trim());
    checkLot(vals,price);
    const from=$('lotFrom-'+i)?.value;
    if(from!==undefined&&from!==r.feed.from){
      if((r.yield||r.burn||r.chem.some(a=>a.recovery))&&!confirm('При смене марки нужно заново проверить угар и усвоение. Сбросить ручные коэффициенты этой партии?'))return;
      F.replace(w,i,{code:r.feed.code,from});
    }
    r.stock=kg;r.price=price;delete r.outside;
    vals.forEach((t,j)=>r.chem[j].value=t);
    if(guided15.has(d()))guided15.add(w);
    recheckMass(w);book[book.active]=w;dirty[book.active]=true;redraw();
    if(!$('coach').hidden)$('coach').scrollIntoView({block:'start'});
  }catch(e){set('lotError-'+i,e.message);}
}
$('workPanel').addEventListener('toggle',e=>{
  const id=e.target.dataset?.editCard;if(id!==undefined&&supplies[id])supplies[id].expanded=e.target.open;
},true);
$('workPanel').addEventListener('input',e=>{
  const el=e.target,ds=el.dataset,i=ds.origin??ds.assayCell??ds.purchase;if(i===undefined)return;
  const l=supplies[i];
  if(ds.origin!==undefined){
    l.feed.from=el.value;l.values={...F.resolve(l.feed).values};
    d().els.forEach((a,j)=>$('cardVal-'+i+'-'+j).value=l.values[a.id]||'');
  }else if(ds.purchase!==undefined)l.price=el.value.trim();
  else l.values={...l.values,[d().els[+ds.element].id]:el.value.trim()};
  el.closest('.feedChoice').querySelector('.feedTile small:nth-of-type(2)').textContent=d().els.map(e=>e.id+' '+(l.values[e.id]?l.values[e.id]+' %':'—')).join(' · ');
  if($('status15-'+i))$('status15-'+i).outerHTML=status15(l,+i);
  supplySelection.add(+i);$('tile-'+i).checked=true;updateAttach();errPanel('');
});
document.addEventListener('change',e=>{
  const i=e.target.dataset?.lotOrigin;if(i===undefined)return;
  const v=d(),r=v.rows[i],a=F.resolve({code:r.feed.code,from:e.target.value});
  v.els.forEach((t,j)=>$('lotVal-'+i+'-'+j).value=a.values[t.id]||'');
});


// Карты, сертификаты и настройки весов отделены от измерений конкретной плавки.
// Задание на одну плавку. Масса в поле всегда относится к выбранному этапу.
// Все предварительные границы зависят от текущей ступени округления навесок.
// Новый подбор не меняет ранее согласованную массу, пока пользователь не подтвердит замену.
const comparison15=new WeakMap();
const visibleNet15=r=>r.after&&!r.after.before?r.after.end:r.liquid;
function betterPanel15(r){
  if(!r||!r.pick||!plan()||r!==result)return '';
  if(!comparison15.has(r))comparison15.set(r,W.closer15(book,d(),r));
  const next=comparison15.get(r);
  if(!next)return '';
  const a=next.r;
  return '<aside class="closer15" role="status"><div><b>Есть вариант ближе к заказу</b>'+
    '<span>Выбрано '+massValue(visibleNet15(r))+' ('+deltaText(W.deviation15(r))+'). При текущем шаге можно получить <strong>'+massValue(visibleNet15(a))+' ('+deltaText(W.deviation15(a))+')</strong>.</span>'+
    '<small>Шихта '+massValue(a.gross)+(a.after&&!a.after.before?' · в печи '+massValue(a.liquid):'')+'. До подтверждения действует прежний вариант.</small></div>'+
    navButton('takeCloser15','Принять '+massValue(visibleNet15(a)),'primary')+'</aside>';
}
function takeCloser15(){
  const v=d(),now=runBalance(v,false),a=W.closer15(book,v,now);
  if(!a||!comparison15.get(result)||a.w.pick!==comparison15.get(result).w.pick||Math.abs(visibleNet15(a.r)-visibleNet15(comparison15.get(result).r))>1e-7)throw Error('Условия изменились. Сверьте вариант заново.');
  if(a.w.pick)v.pick=a.w.pick;else delete v.pick;
  pickInputs.set(v,pickKey(v));dirty.plan=true;wantRun=false;
  if($('workPanel').open)dismiss();
  redraw();if(result&&quick&&stage===1)overview();
}
function summary15(r){
  const z=r.after;if(!z)return '';
  const g=z.lines.reduce((s,x)=>s+x.x,0),sum=(n,x,t)=>'<div><small>'+n+'</small><strong>'+massValue(x)+'</strong><small>'+t+'</small></div>';
  return '<section class="sums15" aria-label="Баланс по массе">'+
    sum(r.base?'Шихта и остаток':'Шихта',r.gross+r.base,(r.base?'Остаток '+massValue(r.base)+' · ':'')+'В печи '+massValue(r.liquid))+
    sum('Модификаторы',g,'Прирост '+massSmall(z.gain))+
    sum('Все потери',Math.max(0,r.loss+g-z.gain),'Шихта и обработка')+
    sum('Готовый чугун',z.end,z.before?'После обработки':'К заказу '+deltaText(z.delta))+'</section>';
}

// Пошаговое заполнение при отсутствии карты. Ни дозы, ни усвоение не принимаются по умолчанию.
const guided15=new WeakSet();
function steps15(v){
  const form=activeDraft16(v)||{},charge=selectedRows(v),metal=isIron(v),done=!!v.finish;
  const flow=[];
  const step=(label,info,ok,action)=>flow.push({label,info,ok:!!ok,action});
  step('Марка и масса',v.profile?'Укажите массу заказа в килограммах.':'Выберите марку плавки.',v.profile&&K.pct(massGoal(v),.001,1e6),v.profile?'mass':'grade');
  if(ductile(v))step('Стенка отливки','Для оценки толщина не нужна. Для подбора шихты укажите стенку по чертежу.',!needWall(v),'wall');
  step('Печь и весы','Уточните предел расплава и шаг весов шихты. Весы модификаторов настраиваются отдельно.',K.pct(v.cap,.001,1e6)&&K.pct(v.step,.001,1e6),'oven');
  if(metal&&basisOf(v)==='after')step('Обработка',form.method?'Вернитесь к материалам. Проверьте расход, выход, усвоение кремния и шаг весов добавок.':'Сравните подходящие материалы. Для полного баланса нужны нормы, выход и усвоение Si.',done,'treat');
  step('Сырьё','Укажите реальный запас хотя бы одной партии и сверьте анализ.',charge.some(q=>K.n(q.stock)>0),charge.length?'raw':'catalog');
  step('Итог',advice?'Выберите отклонение от заказа в предложенных вариантах.':failed?.conflicts?.length?'Сверьте анализ по '+failed.conflicts.map(x=>x.id).join(', ')+'. Ниже можно исправить состав партии.':'Проверьте состав и запасы, затем согласуйте массу.',!!result,'run');
  return flow;
}

// Быстрый расчёт по заказу доступен до назначения любой навески.
const first16=(v)=>v.mode==='plan'&&isIron(v)&&basisOf(v)==='after';
function guide15(v,first){
  $('guide15')?.remove();
  if(!first||v.demo)return;
  const enabled=guided15.has(v),steps=steps15(v),item=steps.find(t=>!t.ok),done=steps.filter(t=>t.ok).length;
  const btn=navButton('guide15',enabled?'Скрыть подсказки':'Нет технологических данных','quiet','aria-expanded="'+enabled+'"');
  let body='';
  if(enabled){
    const h=K.scope(book,v),kg=K.n(massGoal(v)),loss=K.n(h.loss);
    const rough=!first16(v)&&!result&&!v.finish&&h.common&&v.process==='clean'&&K.pct(h.loss,0,99.999)&&kg>0&&kg<=1e6&&kg/(1-loss/100)<=1e6&&(!v.cap||kg<=K.n(v.cap));
    body='<div class="progress16" aria-hidden="true"><i style="width:'+Math.round(100*done/steps.length)+'%"></i></div>'+
      '<p>'+(item?esc(item.info):'Баланс готов. Сверьте отклонение, навески и ограничения.')+'</p>'+
      (rough?'<p class="rough15">До округления для '+massValue(kg)+' в печи нужно около <b>'+f(kg/(1-loss/100),2)+' кг</b> шихты при угаре '+f(loss,5)+' %'+(h.own?'':' (справочно)')+'.</p>':'')+
      navButton('step15',item?'Дальше · '+item.label:'Открыть баланс',item?.action==='wall'?'quiet':'primary','data-step="'+(item?.action||'run')+'"');
  }
  const actions=main20(v)+navButton('info16',can20(v)?'Другие способы обработки':'Рассчитать ориентировочную плавку','refBtn16','id="reference16"')+navButton('rates16','Угар и коэффициенты','quiet','id="loss16"');
  const title=enabled?'<div class="guideHead15"><b>Помощник · заполнено '+done+' из '+steps.length+'</b>'+btn+'</div>':'';
  $('params').insertAdjacentHTML('afterend','<section id="guide15" class="'+(enabled?'on':'')+'">'+title+'<div class="current16">'+body+'</div><div class="refActions16">'+actions+(enabled?'':btn)+'</div></section>');
}
function rangeText16(a,b,prec=3){
  const u=10**prec;
  return M.range(Math.floor(a*u+1e-8)/u,Math.ceil(b*u-1e-8)/u,prec);
}
function bound16(t){
  const v=d(),q=M.prelim16(t,massGoal(v));if(!q)return '';
  const mark=q.after?'В печи':'После обработки';
  return '<div class="bounds16"><b>'+mark+' · '+rangeText16(q.min,q.max,3)+' кг</b>'+
    '<small>'+(q.rates<q.all?'Возможные границы при отсутствии других потерь. Выход известен не для всех добавок.':q.step?'С учётом возможного округления.':'По введённому выходу без округления.')+
    (q.siBound?' Учтён баланс Si.':'')+(q.step?'':' Без шага весов.')+' Это не навески.</small></div>';
}
function bandsView16(v){
  const kg=K.n(massGoal(v)),duct=ductile(v),chosen=!needWall(v),known=K.pct(massGoal(v),.001,1e6);
  if(!v.profile&&!v.els.some(e=>e.hi||e.lo))return '<p>Чтобы получить пределы состава, укажите марку или свои требования.</p>';
  const basis=known&&(!isIron(v)||first16(v));
  const lines=M.gradeBands16(v);
  const modified=G.info(v)?.changed;
  const isSelected=key=>chosen&&v.variant===key;
  const part=(limits)=>limits.map(e=>{
    const lo=K.n(e.lo),hi=K.n(e.hi),mul=basis?kg/100:1;
    if(!Number.isFinite(lo)&&!Number.isFinite(hi))return '';
    if(lo>hi)return '<span>Проверьте '+esc(e.id)+'</span>';
    const fmt=c=>f(c*mul,6),value=Number.isFinite(lo)&&Number.isFinite(hi)?M.range(lo*mul,hi*mul,6):Number.isFinite(lo)?'от '+fmt(lo):'до '+fmt(hi);
    return '<div><span>'+esc(e.id)+'</span><b>'+value+(basis?' кг':' %')+'</b>'+(basis?'<small>'+(Number.isFinite(lo)&&Number.isFinite(hi)?M.range(lo,hi,5):Number.isFinite(lo)?'от '+f(lo,5):'до '+f(hi,5))+' %</small>':'')+'</div>';
  }).join('');
  return '<h3>'+(basis?'Сколько элементов в '+massValue(kg)+' металла':'Пределы состава по марке')+'</h3>'+
    '<p>'+(duct&&!chosen?'Стенка неизвестна. Сравните группы и уточните толщину по чертежу перед расчётом навесок. ':'')+'C — углерод, Mn — марганец, Si — кремний. '+(basis?'Это содержание элементов в самом металле. Навески присадок рассчитываются отдельно.':'')+'</p>'+
    '<div class="walls16 '+(lines.length===1?'one':'')+'">'+lines.map(({key,label,limits})=>'<section class="'+(isSelected(key)?'selected':'')+'"><b>'+esc(label)+'</b>'+
      part(isSelected(key)&&modified?v.els:limits)+(duct?(isSelected(key)?'<small>Выбрано в задании</small>':(!v.wallMm?navButton('wall16','Выбрать по чертежу','quiet','data-band="'+key+'" aria-label="Выбрать по чертежу · '+esc(label)+'"'):'')):'')+'</section>').join('')+'</div>'+
    (duct&&['ВЧ60','ВЧ70'].includes(v.profile)?'<p>Для '+v.profile+' свыше 100 мм в справочнике нет пределов.</p>':'')+
    (modified?'<p>Выбранная группа содержит ручные правки. При неизвестной группе сравниваются справочные составы.</p>':'');
}
function brief16(v,a){
  const arr=[];
  const push=(where,txt,how,field='')=>arr.push({where,txt,how,field});
  const kg=massGoal(v);
  if(!v.profile&&!v.els.some(x=>x.lo||x.hi))push('Заказ','Уточните марку по заданию.','grade');
  if(!K.pct(kg,.001,1e6))push('Заказ','Запросите массу жидкого металла и этап, на котором она нужна.','mass');
  if(needWall(v))push('Чертёж','Толщина стенки отливки или её группа.','wall');
  if(!K.pct(v.cap,.001,1e6))push('Паспорт печи','Предел массы расплава для проверки вместимости.','oven');
  if(!K.pct(v.step,.000001,1e6))push('Шихтовые весы','Посмотрите шаг на индикаторе весов. Нужен для округления.','oven');
  if(v.process==='heel'&&!K.pct(v.base,.001,1e6))push('Взвешивание','Фактическая масса оставшегося расплава.','base');
  const h=K.scope(book,v);
  if(h.common&&(!h.own||!K.pct(h.loss,0,99.999)))push('Плавильный участок',h.loss?'Сверьте общий угар. Сейчас использован справочный ориентир.':'Укажите потери новой шихты по замерам.','rate');
  if(first16(v)||v.finish){
    if(!a||a.kind==='estimate'){
      if(!K.pct(a?.scale,.000001,1e6))push('Весы добавок','Уточните шаг взвешивания модификаторов.','treat','scale');
      for(const k of rolesFor(v)){
        const role=k==='mg'?'Сфероидизатор':'Инокулянт',label=role+(a?.[k+'Name']?' · '+a[k+'Name']:'');
        if(!a?.[k+'Name'])push(role,'Подберите материал под способ ввода. Сверьте состав и фракцию у поставщика.','treat',k+'Pick');
        else{
          try{M.chemistry(a[k+'Si']||'','','Si');}catch{push(label,'Содержание Si по сертификату партии.','treat',k+'Si');}
          if(!K.pct(a[k+'Dose'],.000001,1000))push(label,'Согласуйте расход на тонну до обработки. Для отдельных серий есть справочные интервалы.','treat',k+'Dose');
          if(!K.pct(a[k+'Yield'],.000001,100)||!K.pct(a[k+'Rec'])){
            const y=!K.pct(a[k+'Yield'],.000001,100),r=!K.pct(a[k+'Rec']);
            push(label,(y?'Выход по изменению массы':'')+(y&&r?' и ':'')+(r?'усвоение Si по пробам до и после':'')+'. Нужен раздельный замер этой добавки или подтверждённые проценты.','treat',a.equal14?rolesFor(v)[0]+'Yield':k+(y?'Yield':'Rec'));
          }
        }
      }
      if(a?.equal14)push('Допущение','Один процент для выхода и усвоения. Для раздельной проверки снимите отметку.','treat','shared');
      if(!v.finish&&a&&a.kind==='estimate')push('Обработка','Проверьте и примените выбранные параметры, чтобы уточнить Si в печи.','treat');
    }
  }
  if(!selectedRows(v).length)push('Склад и лаборатория','Нужны доступные партии, их запас и химический анализ.','catalog');
  v.rows.forEach((row,i)=>{
    if(W.empty(row))return;
    const name=row.name||'Партия '+(i+1),rate=K.state(book,v,row);
    if(!K.pct(row.stock,0,1e6))push(name,'Уточните на складе доступную массу в килограммах.','raw',i);
    if(K.n(row.stock)===0)return;
    const absent=v.els.filter((e,j)=>{try{M.chemistry(row.chem[j].value,'',e.id);return false;}catch{return true;}}).map(e=>e.id);
    if(absent.length)push(name,'Запросите анализ партии по '+absent.join(', ')+'.','raw',i);
    const need=rate.lines.filter(e=>e.required).map(e=>e.symbol);
    if(!rate.valid||need.length)push(name,'Уточните '+(!rate.valid?'выход в металл ':'')+(need.length?'усвоение '+need.join(', '):'')+' по данным цеха.','rate');
  });
  for(const q of failed?.conflicts||[])push('Проверка состава','Сверьте '+q.id+' по партиям. Есть отклонения от предела.','run');
  if(advice)push('Масса','Согласуйте доступную массу с учётом шага весов.','run');
  return arr;
}
function go16(b){
  const v=d(),key=b.dataset.to,field=b.dataset.part;
  dismiss();
  if(key==='rate')return rateView16();
  if(key==='base')return focusOn('base');
  if(key==='raw'){
    const q=$('lotKg-'+field);if(q){const box=q.closest('details');if(box)box.open=true;return focusOn(q.id);}
    navigate(2);return;
  }
  if(key==='treat'){
    if(v.finish&&v.finish.recipe.kind!=='estimate')return treatOpen('plan');
    openEstimate();
    if(field)focusOn(field==='shared'?'link14':'ex-'+field);
    return;
  }
  guideStep15(key);
}

// Экран оценки работает с копией данных. В форму попадёт только выбранный пользователем вариант.
const qty17=(r,prec=2,unit=' кг')=>r&&r.every(Number.isFinite)?(Math.abs(r[0]-r[1])<1e-10?f(r[0],Math.max(prec,Math.abs(r[0])<.01?6:prec)):rangeText16(r[0],r[1],prec))+unit:'—';
const line17=(title,value,note,tone='')=>'<div class="metric17 '+tone+'"><span>'+esc(title)+'</span><strong>'+esc(value)+'</strong><small>'+esc(note)+'</small></div>';
const chip17=(action,label,attr,active)=>navButton(action,label,active?'on17':'',attr+' aria-pressed="'+!!active+'"');
const role17=k=>({mg:'Сфероидизатор',in:'Инокулянт',cover:'Пригруз',pre:'До сфероидизации'})[k];

// Применённая обработка сохраняет параметры карты и округление, даже если сырьё ещё не подобрано.
function fromOrder17(v,z){
  const q=M.rough17({side:'before'},K.dec(z.mass),{...settings17(v),bare:true});
  const both=x=>[x,x];
  q.bath=both(z.mass);q.end=both(z.end);q.after=!z.before;q.planned=true;
  q.parts=z.lines.map(p=>({k:p.k,name:p.label,rate:both(p.x*1000/z.mass),kg:both(p.x),y:both(p.y)}));
  const total=z.lines.reduce((a,p)=>a+p.x,0);
  q.additives=both(total);q.gain=both(z.gain);q.waste=both(Math.max(0,total-z.gain));
  q.total=q.loss?q.loss.map((m,j)=>m+q.waste[j]):null;
  q.si=[z.siMin,z.siGain];q.specSi=[z.lo,z.hi];
  return q;
}
function as17(v,t,st){
  const idx=st.pick;
  if(idx<0)return t;
  const row=choiceRows17(v,t)[idx];
  return row?.t||t;
}



const saved18=new WeakMap();
function greyChoice18(st){
  if(st.own||st.way!=='ladle')return '';
  const k=st.screen.sulfur||'unknown';
  return '<section class="grey18"><h3>Сера в сером чугуне до обработки</h3><div class="chips17">'+
    [['unknown','Неизвестна'],['low','Ниже 0,05 %'],['normal','0,05 % и выше']].map(([value,label])=>chip17('sulfur18',label,'data-sulfur="'+value+'"',k===value)).join('')+'</div><p class="fine17">Для сравнения · '+({unknown:'сера не уточнена',low:'сера ниже 0,05 %',normal:'сера от 0,05 %'})[k]+'. '+(k==='normal'?'Норма Foundrisil 75 относится к контролю отбела. Уточните фактическую серу.':'Ориентир Foundrisil 75 исключён до подтверждения условий. Выберите инокулянт из доступных вариантов.')+'</p></section>';
}
const directions18={
 normal:['Обычный ковш','Без камеры и пригруза. Нужны нормы для ваших материалов.'],
 sand:['Сэндвич','С металлическим пригрузом в ковше. Два варианта инокулянта.'],
 special:['Реакционная камера','Высокочистый чугун, специальный ковш, первая стадия при 1 510 ± 10 °C.'],
 thin:['Тонкостенная отливка','Небольшая отливка, низкая сера и ковшевой ввод.'],
 stream:['Инокуляция в струе','Крупные отливки, индукционная плавка. Два промышленных опыта.']
};
function allowed18(v,key){
  if(!ductile(v))return false;
  if(key==='thin'&&(!thin17(v)||v.wallMm&&needWall(v)))return false;
  if(key==='stream')return true;
  return Object.hasOwn(directions18,key);
}
function init18(v,st){
  const key=JSON.stringify([v.profile,v.process,v.wallMm,v.variant,needWall(v),v.furnace,basisOf(v),methodOf(v),v.policy,v.demo]);
  const old=saved18.get(v);
  const a=old?.key===key?old:{key,path:'ask',model:'',wall:'',allow:null,caps:{},open:false,agree:false};
  if(!ductile(v))a.path='free';
  if(ductile(v)&&a.path!=='ask'&&!allowed18(v,a.path)){a.path='ask';a.model='';a.agree=false;}
  saved18.set(v,a);st.screen=a;
  if(!st.own&&ductile(v))sync18(st);
}
function sync18(st){
  const a=st.screen;
  st.filter=['normal','special','thin'].includes(a.path)?a.path:'all';
  st.way=a.path==='stream'?'stream':'ladle';
  st.selected=null;st.own=false;st.si=true;st.pick=-1;
}
function chooseMethod18(v,st){
  const a=st.screen;
  const list=Object.entries(directions18).filter(([k])=>allowed18(v,k));
  const changed=st.own||a.path!=='ask';
  const cards=list.map(([k,[name,why]])=>'<button type="button" data-ui="path18" data-path="'+k+'" aria-pressed="'+(!st.own&&k===a.path)+'"><b>'+name+'</b><small>'+why+'</small></button>').join('');
  if(changed)return '<div class="switch18"><div><small>Условия обработки</small><b>'+(st.own?'По текущему заданию':directions18[a.path][0])+'</b></div>'+navButton('path18','Изменить условия','quiet','data-path="ask"')+'</div>';
  return '<section class="gate18"><div class="bar18"><h3>Как обрабатывают чугун?</h3>'+(st.draft||st.live||st.order?navButton('own17','К своим данным','quiet'):'')+'</div>'+
    '<p>Выберите условия своей плавки. Если способ пока неизвестен, можно сравнить доли сырья. Для расчёта добавок нужны условия и нормы расхода.</p>'+
    '<div class="paths18">'+cards+'</div>'+
    (!thin17(v)?'<p class="fine17">Вариант для небольших тонкостенных отливок исключён по толщине стенки.</p>':'')+
    '<div class="mini18 call16">'+(v.process==='clean'&&settings17(v).burn&&!v.demo&&v.policy==='guide'&&!(v.wallMm&&needWall(v))?navButton('jump17','К подбору шихты','primary','data-dest="mix18"'):'')+navButton('go16','Мои модификаторы','quiet','data-to="treat"')+navButton('jump17','Что уточнить','quiet','data-dest="needs17"')+'</div></section>';
}
function group18(v,st){
  let bands=M.gradeBands16(v);
  if(ductile(v)){
    if(!needWall(v))bands=bands.filter(b=>b.key===v.variant);
    if(!st.own&&st.screen.path==='thin')bands=bands.filter(b=>b.key==='thin');
  }
  return bands;
}
function usePool18(v,key){
  return M.pool18(v.profile).filter(a=>{
    if(a.code==='metal-65Г')return false;
    if(['steel','pig'].includes(a.group))return true;
    if(a.group==='ductile')return a.code==='metal-'+v.profile+'-'+key;
    if(a.group==='grey')return a.code==='metal-'+v.profile;
    if(a.group==='cast')return true;
    return a.code!=='ФС65'&&a.code!=='ФМн78А';
  }).map(a=>a.code);
}
// Состав одного материала читается в одной строке сразу для трёх вариантов.
const ways19=['По составу','Меньше возврата','Без возврата'];
const hint19=['Минимальное отклонение границ состава от цели.','Минимум возврата при охвате середин целевых интервалов. Возможен больший разброс состава.','Возврат отливок исключён. Состав смеси подбирается с учётом каждого проверяемого элемента.'];
const pct19=x=>x>0&&x<.00005?'<0,00005 %':f(x,5)+' %';
const share19=x=>x>0&&x<.00005?'<0,00005 %':f(x,4)+' %';
function basis19(issue){
  const info=issue.kept.map(k=>k.id+' '+M.range(k.lo,k.hi,5)+' %').join(', ');
  return info?'При условии '+info+' ':'Для выбранного сырья ';
}
function short19(item){
  if(!item.mix.error){
    const risk=item.mix.controls.filter(c=>c.out).map(c=>c.id);
    return risk.length?'Риск по '+risk.join(', '):'В пределах';
  }
  if(item.issue?.kind==='stock')return 'Мало сырья';
  const p=item.issue?.causes?.[0];
  return p?(p.dir==='lack'?'Мало ':'Избыток ')+p.id:'Нет смеси';
}
function shortage19(item){
  if(!item.issue)return '<p>'+esc(item.mix.error)+'</p>';
  const issue=item.issue;
  if(issue.kind==='stock')return '<p>На верхнюю границу загрузки нужно '+f(issue.mass,4)+' кг. Задано до '+f(issue.have,4)+' кг подходящего сырья. Не хватает '+f(issue.gap,4)+' кг для проверки всего диапазона.</p>';
  if(!issue.causes.length)return '<p>'+esc(item.mix.error)+'</p>';
  const describe=p=>{
    const less=p.dir==='lack',goal=p.low?'для середины интервала нужно ':less?'нужно от ':'допустимо до ';
    return '<p><b>'+esc(M.names[p.id])+' ('+p.id+')</b>. '+esc(basis19(p))+(less?'можно получить максимум ':'даже минимум составляет ')+esc(pct19(p.at))+', '+goal+esc(pct19(p.limit))+'. '+(less?'Дефицит ':'Превышение ')+(p.gap<.000005?'менее 0,000005':f(p.gap,5))+' п. п.</p>';
  };
  return describe(issue.causes[0])+(issue.causes.length>1?'<details><summary>Связанные ограничения</summary>'+issue.causes.slice(1).map(describe).join('')+'<p>Каждая строка проверяет отдельное условие. Это разные предельные составы.</p></details>':'');
}
function help19(item){
  const offers=item.offers;
  if(!offers.length){
    if(!item.issue)return '';
    if(item.issue.kind==='stock')return '<p>Уточните запас или выберите другие доступные партии.</p>';
    const p=item.issue.causes[0];
    const metal=p?.dir==='lack'?({Mn:'источник марганца, например ферромарганец',Si:'источник кремния, например ферросилиций',C:'источник углерода',Cr:'источник хрома, например феррохром'})[p.id]:null;
    return '<p>Среди проверенных дополнений подходящей смеси нет.'+(metal?' Для проверки по фактическим данным нужен '+metal+'. Уточните состав партии и усвоение элемента. Расход пока не определён.':p?' Проверьте сырьё с меньшим содержанием '+p.id+' и уточните анализы.':' Проверьте доступные партии.')+'</p>';
  }
  const one=(offer,j)=>{
    const materials=offer.fields.map(x=>esc(x.name)+(x.input?' ('+offer.focus+' '+esc(x.input)+' %)':'')).join(' и ');
    const label=offer.fields.map(x=>x.name.split(' · ')[0].replace(/^Лом стали /,'').replace(/^Чушковый чугун для ВЧ$/,'чушковый чугун')).join(' + ');
    const std=[...new Set(offer.fields.map(x=>x.source))].join(', ');
    const symbol=offer.focus;
    return '<div class="candidate19"><div><b>'+materials+'</b><small>'+esc(std)+'</small>'+
      (offer.fields.some(x=>x.code==='metal-65Г')?'<small>Только подтверждённая 65Г. Исключите заготовки для патентированной проволоки.</small>':'')+
      (symbol?'<p>В пробной смеси '+symbol+' до обработки '+qty17(offer.range,5,' %')+'.'+(offer.risk?' Возможен выход за пределы.':'')+'</p>':'')+
      '</div>'+navButton('try19',label==='65Г'?'Проверить с 65Г':'Проверить вариант · '+label,'','data-way19="'+item.mode+'" data-offer19="'+j+'"')+'</div>';
  };
  return '<h4>Какое сырьё можно проверить</h4>'+one(offers[0],0)+
    (offers.length>1?'<details><summary>Другие варианты сырья</summary>'+offers.slice(1).map((r,i)=>one(r,i+1)).join('')+'</details>':'')+
    '<p class="small18">Проверка меняет только сравнение. Интервалы пересекаются по каждому проверенному элементу. Уточните состав и запас партии.</p>';
}
function comparison19(items,active){
  const unique=new Map();
  for(const {mix} of items)for(const r of mix.used||[])unique.set(r.a.code,r.a);
  const materials=[...unique.values()];
  const has=x=>x.mix.used?.length;
  const part=(t,a)=>t.mix.used?.find(u=>u.a.code===a.code)?.part||0;
  const cells=fn=>items.map((v,j)=>'<td'+(active===j?' class="current19"':'')+'>'+fn(v,j)+'</td>').join('');
  const tone=j=>'tone'+j%7+'x';
  const names=items.map((v,k)=>'<th scope="col" class="'+(active===k?'current19':'')+'">'+chip17('criterion18',ways19[k],'data-low="'+k+'"',active===k)+'</th>').join('');
  const strip=cells(t=>has(t)?'<div class="meter19" aria-hidden="true">'+materials.map((a,j)=>'<i class="'+tone(j)+'" style="width:'+part(t,a)*100+'%"></i>').join('')+'</div>':'');
  const data=materials.map((a,j)=>'<tr><th scope="row"><i aria-hidden="true" class="'+tone(j)+'"></i>'+esc(a.name)+'</th>'+
    cells(t=>!has(t)?'—':part(t,a)?esc(share19(part(t,a)*100)):'0 %')+'</tr>').join('');
  const legend=cells(t=>'<span class="'+(t.mix.error?'bad19':t.mix.risk?'caution19':'good19')+'">'+short19(t)+'</span>');
  const item=items[active],firstIssue=item.mix.error?item:active===2?null:items.find(x=>x.mix.error);
  const checked=items.find(has)?.mix.controls||[];
  const elements=checked.filter(c=>c.target).map(c=>c.id).join(', ');
  let note=elements?'Проверены только '+elements+'. ':'';
  if(checked.some(c=>!c.target))note+='Кремний после обработки не проверен. ';
  note+='Марка и наличие сырья не подтверждены.';
  if(items.every(has)&&materials.every(a=>items.every(t=>Math.abs(part(t,a)-part(items[0],a))<1e-8)))note='При этом наборе все три способа дали одинаковые доли. '+note;
  const noteHtml='<p class="foot19">'+esc(note)+'</p>';
  return '<div class="compare19"><table class="matrix19" aria-label="Сравнение долей шихты"><thead><tr><th scope="col">Доли шихты</th>'+names+'</tr></thead><tbody>'+
    (materials.length?'<tr class="strip19"><th scope="row">Состав смеси</th>'+strip+'</tr>':'')+data+
    '<tr class="state19"><th scope="row">Проверка</th>'+legend+'</tr></tbody></table></div>'+noteHtml+
    (firstIssue?'<div class="reason19" role="status"><h4>'+ways19[firstIssue.mode]+' · '+(firstIssue.issue?.kind==='stock'?'ограничение по запасу':'нет подходящей смеси')+'</h4>'+
      shortage19(firstIssue)+help19(firstIssue)+'</div>':'')+
    '<div class="chosen19"><h4>Выбрано · '+ways19[active]+'</h4><p>'+hint19[active]+'</p></div>';
}
function endpoints19(q){
  if(!q?.ends?.length||q.planned||!q.gross||q.additives[1]-q.additives[0]<1e-7)return '';
  const mark=n=>esc(f(n,n>0&&n<.001?6:3))+' кг';
  const line=(name,fn)=>'<div><span>'+esc(name)+'</span>'+q.ends.map(x=>'<b>'+mark(fn(x))+'</b>').join('')+'</div>';
  return '<details class="links19"><summary>Как связаны загрузка и добавки</summary>'+
    '<p>В первом столбце приведён баланс для минимальной общей массы добавок, во втором — для максимальной. Сравнивайте значения внутри одного столбца.</p>'+
    '<div class="pairs19"><div><span>Масса добавок</span><b>Минимум</b><b>Максимум</b></div>'+
    line('Новая шихта',v=>v.gross)+(q.base?line('Остаток',()=>q.base):'')+line('В печи',v=>v.bath)+
    q.parts.map((p,j)=>line(p.name,v=>v.weights[j])).join('')+line('Все добавления',v=>v.add)+
    line('Потери всего',v=>v.total)+line('После обработки',v=>v.end)+'</div>'+
    '<p>Это расчётные границы, не производственные навески. При неизвестном выходе учтены и крайние случаи перехода добавок в расплав. Отображаемые числа округлены.</p></details>';
}


function panelMix18(v,st,q){
  const a=st.screen,opts=settings17(v),wrap=t=>'<section id="mix18" tabindex="-1">'+t+'</section>';
  st.match18=null;st.compare19=null;
  if(!v.profile||v.demo||v.mode!=='plan'||st.own&&(st.live||st.order)||q?.planned)return '';
  if(v.process!=='clean'||!opts.burn||v.policy!=='guide')return wrap('<p class="fine17">Для автоматического подбора из справочника нужна плавка без остатка с общим угаром. При других условиях используйте расчёт по партиям.</p>');
  if(ductile(v)&&v.wallMm&&needWall(v))return wrap('<p class="warn17">Уточните толщину стенки для подбора шихты.</p>');
  if(q&&!q.gross)return '';
  const bands=group18(v,st);
  const band=bands.find(g=>a.wall===g.key)||bands[0];
  if(!band)return '';
  const plain=!q;
  const only20=locked20(v);
  const pool=M.pool18(v.profile).filter(r=>!only20||!['cast','ductile','grey'].includes(r.group));
  const allowed=(a.allow||usePool18(v,band.key).concat(only20?['metal-65Г']:[])).filter(c=>pool.some(x=>x.code===c)),caps=a.caps;
  if(only20)a.active19=2;
  const custom=a.allow!==null,known=ductile(v)&&!needWall(v);
  const names={thin:'До 50 мм',medium:'Св. 50 до 100 мм',thick:'Свыше 100 мм'};
  let text='<div class="bar18"><h3>Подбор шихты</h3>'+tag17('Справочно',null,'auto17')+'</div>'+
    '<p class="key18">'+(plain?'Сейчас показаны доли для сравнения по составу марки до поправки на обработку. Для массы в кг нужен расход добавок.':
    'На '+qty17(q.gross)+' новой шихты. '+(q.parts.length?'Расход на обработку показан отдельно.':'Без добавок для обработки.')+'')+'</p>';
  if(bands.length>1)text+='<p class="fine17">Стенка пока неизвестна. Сравните группы без изменения задания.</p><div class="chips17 walls18">'+bands.map(b=>chip17('band18',names[b.key]||b.label,'data-wall18="'+b.key+'"',band===b)).join('')+'</div>';
  if(ductile(v))text+='<p class="small18">'+(known?'Стенка по заданию':'Группа для сравнения')+' · '+esc(band.label)+'</p>';
  if(v.rows.some(x=>!W.empty(x)))text+='<p class="warn17">Это отдельное сравнение по справочнику. Ваши партии и их анализы остаются в основном расчёте.</p>';
  const active=a.active19||0;
  const trial=a.undo19?'<div class="trial19"><span>Для сравнения добавлено · '+esc(a.undo19.names)+'</span>'+navButton('undo19','Отменить добавление','quiet')+'</div>':'';
  const details='<details id="pool18"'+(a.open?' open':'')+'><summary>Доступное сырьё · '+allowed.length+' из '+pool.length+'</summary>'+
    '<p>Оставьте только доступные материалы. Пустой запас означает отсутствие ограничения. Запас проверяется по верхней границе массы.</p>'+
    '<div class="mini18">'+navButton('poolSet18','Исходный набор','quiet','data-set="base"')+navButton('poolSet18','Все','quiet','data-set="all"')+navButton('poolSet18','Снять выбор','quiet','data-set="clear"')+'</div><div class="options18">'+
    pool.map((x,i)=>'<div><label><input type="checkbox" data-mat18="'+i+'" '+(allowed.includes(x.code)?'checked':'')+'><span>'+esc(x.name)+'</span></label>'+
      (!plain?'<input type="text" autocomplete="off" inputmode="decimal" maxlength="16" data-cap18="'+i+'" placeholder="Запас, кг" aria-label="Запас, кг · '+esc(x.name)+'" value="'+esc(caps[x.code]??'')+'">':'')+'</div>').join('')+'</div>'+
    '<div class="mini18">'+navButton('solve18','Подобрать заново','primary')+navButton('poolSet18','Вернуть исходный набор','quiet','data-set="base"')+'</div></details>';
  st.pool18=pool;st.band18=band;st.plain18=plain;
  let items;
  try{items=M.compare19(v,band,q,opts.burn,allowed,plain,caps);}
  catch(e){return wrap(text+details+'<div id="out18" tabindex="-1"><p class="warn17" role="status">'+esc(e.message)+'</p></div>');}
  st.compare19=items;
  const mix=items[active].mix;
  let body=trial+(only20?'<div class="chosen19"><h4>Без возврата</h4><p>Возврат исключён по заданию. Показана оценка для выбранной технологии.</p></div>'+(mix.error?shortage19(items[active])+help19(items[active]):''):comparison19(items,active));
  if(mix.skip?.length)body+='<p class="fine17">Нет состава или коэффициента для проверки · '+esc(mix.skip.join(', '))+'.</p>';
  if(!mix.error){
    st.match18=mix;
    const use=mix.used,checks=mix.controls;
    const ci=checks.filter(c=>c.target).map(c=>c.id);
    if(use.some(r=>r.a.code==='metal-65Г'))body+='<p class="warn17">Сортовой прокат 65Г. Подтвердите марку, примеси и пригодность партии. Исключены заготовки для патентированной проволоки.</p>';
    body+='<div class="sheet18">'+use.map(row=>'<div><div><b>'+esc(row.a.name)+'</b><small>'+esc(row.a.std)+(custom&&!plain&&caps[row.a.code]!==undefined&&caps[row.a.code]!==''?' · запас '+esc(caps[row.a.code])+' кг':'')+'</small></div><span>'+esc(share19(row.part*100))+'</span>'+(row.kg?'<strong>'+qty17(row.kg,3)+'</strong>':'')+'</div>').join('')+'</div>'+
      '<p class="small18">Подбор по '+ci.join(', ')+' · '+esc(burnLabel17(v))+'. Запасы '+(!plain&&allowed.some(k=>caps[k])?'проверены по указанным ограничениям.':'не проверены.')+'</p>'+
      '<div class="quality18"><b>'+(mix.risk?'Нужен анализ партий':'По проверенным элементам интервалы укладываются в ориентиры')+'</b>'+
      (mix.risk?' · возможен выход за пределы по '+checks.filter(c=>c.out).map(c=>c.id).join(', ')+'.':'')+
      (checks.some(c=>!c.target)?' Кремний после обработки не проверен. Не хватает сведений о его переходе в расплав.':'')+
      ' Марка и наличие сырья не подтверждены.</div>'+
      '<details class="assay18"><summary>Состав, допущения и точность</summary><p>Массовые доли в печи до обработки. В правой части приведены ориентиры для предварительного отбора.</p>'+
      checks.map(c=>'<div><b>'+esc(M.names[c.id])+' · '+c.id+'</b><span>'+qty17(c.range,4,' %')+'</span><span>'+(c.target?qty17(c.target,4,' %'):'Нет ориентира')+'</span></div>').join('')+
      '<p>Состав возврата и лома принят по марке. Для чушкового чугуна использованы типовые показатели поставщика. Подбор ограничен перечисленными элементами. Содержание серы, фосфора и другие требования проверяются по анализам. Указанные пределы состава сырья относятся к маркам или типу поставки. Значения с верхним пределом проверяются от нуля до этого предела.</p>'+
      (mix.post?'<p>Для первичного отбора пределы марки по углероду и марганцу сопоставлены с расплавом в печи. Их изменение при обработке не прогнозируется. '+(ci.includes('Si')?'Ориентир для кремния получен обратным балансом. Он охватывает возможные варианты без гарантии результата.':'Кремний исключён из подбора.')+'</p>':'')+
      '<p>При сравнении смесей для каждого элемента берём самое большое отклонение границы от середины и делим на половину ширины целевого интервала. Чем меньше самый большой результат, тем ближе состав к цели. Разбросы отдельных элементов могут выходить за пределы. Для элементов без отдельного коэффициента усвоение принято равным общему выходу металла '+f(100*mix.liquid,5)+' %.</p>'+
      use.map(r=>'<p><b>'+esc(r.a.name)+'</b> · '+esc(r.a.std)+'. '+Object.entries(r.values).map(([id,c])=>id+' '+esc(c.input)+' %'+(c.note?' ('+esc(c.note)+', принято '+f(c.r*100,4)+' %)':'')).join(' · ')+'.</p>').join('')+'</details>';
    if(st.own?st.draft?.mgName===mg16:a.path==='special')body+='<p class="fine17">По этому подбору нельзя подтвердить высокую чистоту чугуна. Проверьте примеси в каждой партии до применения схемы с реакционной камерой.</p>';
    const existing=v.rows.filter(r=>r.feed).map(r=>r.feed.code);
    if(use.some(r=>!existing.includes(r.a.code))&&(!ductile(v)||known)){
      body+='<div class="mini18">'+navButton('move18','Добавить материалы в задание')+'<small>Только марки и справочные составы. Расчётные массы не станут запасами.</small></div>';
    }
  }
  return wrap(text+details+'<div id="out18" tabindex="-1">'+body+'</div>');
}


function focus18(id){
  const el=$(id);if(el){el.focus({preventScroll:true});el.scrollIntoView({block:'start'});}
}
function options18(st){
  const a=st.screen;
  if(!$('pool18'))return;
  a.allow=[];a.open=$('pool18').open;
  for(const box of $('pool18').querySelectorAll('[data-mat18]'))if(box.checked)a.allow.push(st.pool18[+box.dataset.mat18].code);
  for(const field of $('pool18').querySelectorAll('[data-cap18]'))a.caps[st.pool18[+field.dataset.cap18].code]=field.value.trim();
}
$('workPanel').addEventListener('input',e=>{
  if(!e.target.closest('#pool18')||!view17)return;
  options18(view17);view17.match18=null;view17.compare19=null;
  view17.screen.undo19=null;
  $('mix18').querySelector('.trial19')?.remove();
  html('out18','<p class="warn17">Выбор изменён. Нажмите «Подобрать заново».</p>');
  $('pool18').querySelector('summary').textContent='Доступное сырьё · '+view17.screen.allow.length+' из '+view17.pool18.length;
});
function act18(b){
  const st=view17,act=b.dataset.ui;
  if(!$('partial16')||!st||!['path18','model18','band18','move18','poolSet18','solve18','criterion18','sulfur18','ack18','try19','undo19'].includes(act))return false;
  const v=d(),a=st.screen;
  if(act==='move18'){
    const rows=(st.match18?.used||[]).filter(x=>!v.rows.some(r=>r.feed?.code===x.a.code));
    if(rows.length)attachRows(rows.map(x=>({name:x.a.name,feed:{code:x.a.code,from:''}})),v,false);
    return true;
  }
  if(act==='path18'){
    const key=b.dataset.path;
    if(key!=='ask'&&!allowed18(v,key))return true;
    st.streamManual=false;a.path=key;a.model='';a.agree=false;
    sync18(st);
  }
  if(act==='model18'){
    const code=b.dataset.model;
    if(!models18(a.path).includes(code))return true;
    a.model=code;st.pick=-1;
  }
  if(act==='sulfur18'){a.sulfur=b.dataset.sulfur;st.selected=null;st.pick=-1;}
  if(act==='ack18'){a.agree=!a.agree;}
  if(act==='band18'){a.wall=b.dataset.wall18;}
  if(act==='criterion18')a.active19=Number(b.dataset.low);
  if(act==='try19'){
    const mode=Number(b.dataset.way19);
    const choice=st.compare19?.[mode]?.offers[Number(b.dataset.offer19)];
    if(!choice)return true;
    const codes=choice.fields.map(x=>x.code);
    const list=a.allow||usePool18(v,st.band18.key);
    a.undo19={allow:a.allow?.slice()||null,active:a.active19||0,caps:{...a.caps},names:choice.fields.map(x=>x.name).join(' + ')};
    a.allow=[...new Set([...list,...codes])];a.open=false;a.active19=mode;
  }
  if(act==='undo19'&&a.undo19){
    const u=a.undo19;
    a.allow=u.allow;a.caps=u.caps;a.active19=u.active;a.undo19=null;a.open=false;
  }
  if(act==='poolSet18'){
    const mode=b.dataset.set;
    a.undo19=null;a.allow=mode==='base'?null:mode==='clear'?[]:st.pool18.map(x=>x.code);a.open=true;
    if(mode==='base')a.caps={};
  }
  if(act==='solve18'){options18(st);a.open=false;}
  draw17();
  if(act==='criterion18'||act==='try19'||act==='undo19'||act==='solve18')focus18('out18');
  else if(act==='poolSet18'||act==='band18')focus18('mix18');
  else if(act==='ack18')focus18('confirm18');
  else $('workPanel').scrollTop=0;
  return true;
}
const models18=k=>k==='sand'?['sandBa','sandSi']:k==='stream'?['streamBase','streamPre']:[];
function chooseStudy18(st){
  const sand=st.screen.path==='sand';
  const items=sand?[['С барием','Инокулянт на основе ферросилиция с барием.'],['Без бария','Ферросилиций для графитизирующей обработки.']]:[['Опыт с FeSi75','Крупные отливки. Предварительно FeSi75, далее FeSi44–48Mg6 и INOLATE 190. С вкладышем в форме.'],['Опыт с INOSET','Крупные отливки. Предварительно INOSET, далее FeSi44–48Mg6 и INOLATE 190. Без вкладыша в форме.']];
  return '<section id="active17" tabindex="-1"><h3>'+(sand?'Какой инокулянт применяют в ковше?':'Какой вариант обработки сравнить?')+'</h3><p>'+(sand?'Оба варианта включают металлический пригруз.':'Показаны условия двух промышленных опытов. Нормы относятся ко всей указанной схеме.')+'</p><div class="paths18 sub18">'+models18(st.screen.path).map((key,i)=>'<button data-ui="model18" data-model="'+key+'"><b>'+items[i][0]+'</b><small>'+items[i][1]+'</small></button>').join('')+'</div>'+navButton('go16','Другие условия · свои данные','quiet','data-to="treat"')+'</section>';
}
function custom18(v,st,model){
  const sand=st.screen.path==='sand';
  const opts=sand?['С барием','Без бария']:['Опыт с FeSi75','Опыт с INOSET'];
  let q,err='';
  try{q=M.study18(model,basisOf(v),massGoal(v),settings17(v),st.pick);}catch(e){err=e.message;}
  const active='<section id="active17" tabindex="-1"><div class="chips17">'+models18(st.screen.path).map((k,j)=>chip17('model18',opts[j],'data-model="'+k+'"',model===k)).join('')+'</div>'+
    (q?'<div class="title17"><h3>'+esc(q.model.name)+'</h3>'+tag17('Для сравнения',null,'auto17')+'</div><p>'+esc(q.model.scope)+'</p>'+
      (sand?'<div class="chips17">'+['Весь диапазон','Нижние','Средние','Верхние'].map((title,i)=>chip17('case17',title,'data-i="'+(i-1)+'"',st.pick===i-1)).join('')+'</div><span class="print17">'+['Весь диапазон','Нижние','Средние','Верхние'][st.pick+1]+'</span>':
      '<p class="note18"><b>Усвоение магния в опыте · '+f(q.model.mg,1)+' %.</b> Это доля введённого магния, оставшаяся в отливке. По ней нельзя определить выход сплава или усвоение кремния. Нормы пересчитаны на общую базу до обработки для сравнения.</p>')+
      totals17(v,q,null)+doses17(v,q,null)+
      (sand?'<details class="ref18"><summary>Как сплав влияет на усвоение магния</summary><p>В отдельном промышленном опыте в открытом ковше при одном расходе 13 кг/т усвоение магния составило 56 % для сплава с 5,85 % Mg и 76 % для сплава с 4 % Mg и лантаном. В данном расчёте эти значения не применяются. Составы и расход отличаются.</p></details>':'')+
      (sand?'<p class="fine17">Пригруз включён отдельно от печной шихты. Выход пригруза и обоих сплавов неизвестен. Усвоение магния без данных по условиям не назначено.</p>':'')+
      '<div class="mini18">'+navButton('raw17','Угар и коэффициенты','quiet')+navButton('go16','Свои данные обработки','quiet','data-to="treat"')+'</div>':'<p class="warn17">'+esc(err)+'</p>')+'</section>';
  return {q,active};
}
function confirm18(st,p){
  if(p.i==='Foundrisil 75'&&st.way==='ladle'&&!ductile(d())&&st.screen.sulfur!=='normal')return '';
  if(!p.special&&!p.thin)return navButton('adopt17','Открыть в форме обработки','primary');
  const msg=p.special?'Высокочистый чугун, ковш с реакционной камерой и температура 1 510 ± 10 °C. Учитывается только первая стадия.':'Подтвердите небольшую тонкостенную отливку, низкую серу и обработку в ковше. Толщины до 50 мм для подтверждения недостаточно.';
  return '<div id="confirm18" tabindex="-1"><p>'+msg+'</p>'+navButton('ack18',st.screen.agree?'Условия подтверждены · отменить':'Условия совпадают',st.screen.agree?'quiet':'','aria-pressed="'+st.screen.agree+'"')+
   (st.screen.agree?navButton('adopt17','Открыть в форме обработки','primary'):'<small>Для просмотра подтверждение не требуется.</small>')+'</div>';
}


function report16(){
  const v=d(),a=activeDraft16(v)||v.finish?.recipe;
  const draft=isIron(v)&&a?.kind==='estimate'&&rolesFor(v).some(k=>a[k+'Name'])?a:null;
  const hasPoint=draft&&rolesFor(v).every(k=>draft[k+'Dose']);
  const hasLive=!!result&&(!first16(v)||result.after)&&!needWall(v);
  view17={draft,hasPoint,live:hasLive?result:null,way:draft?.method||methodOf(v),own:!!draft||!!hasLive||!isIron(v),selected:null,si:true,filter:'all',pick:hasPoint?-2:-1};
  if(hasLive&&draft&&v.finish?.recipe&&JSON.stringify(draft)!==JSON.stringify(v.finish.recipe))view17.live=null;
  if(v.finish&&!view17.live&&!needWall(v)&&(!draft||JSON.stringify(draft)===JSON.stringify(v.finish.recipe))){
    view17.own=true;
    try{view17.order=fromOrder17(v,orderOf(v));}catch(e){view17.problem=e.message;}
  }
  init18(v,view17);
  panel('Ориентировочная плавка','<article id="partial16"></article><div class="stockBar stick actions17">'+navButton('save16','Скачать сводку')+navButton('close','К заданию','quiet')+'</div>');
  draw17();$('workPanel').scrollTop=0;
}
function settings17(v){
  const h=K.scope(book,v),burn=h.common&&K.pct(h.loss,0,99.999)?h.loss:'';
  return {burn,own:h.own,heel:v.process==='heel',base:v.base,interval:true};
}
function choiceRows17(v,a){
  if(!a)return [];
  if(!Object.keys(a).some(k=>/^[lh]16/.test(k)&&a[k]))return [];
  try{return trialList15(a,true);}catch{return [];}
}
function get17(v,t,interval=true,bare=false){
  if(!t&&!bare)return {};
  try{return {q:M.rough17(t||{side:'before'},massGoal(v),{...settings17(v),interval,bare})};}
  catch(e){return {error:e.message};}
}
function burnLabel17(v){
  const s=settings17(v);
  return s.burn?(s.own?'Угар по вводу ':'Справочный угар ')+f(K.n(s.burn),5)+' %':'Угар по партиям или не задан';
}
function totals17(v,q,live){
  const lines=[];
  if(live){
    const z=live.after;
    const add=z?z.lines.reduce((a,x)=>a+x.x,0):0;
    lines.push(line17('Новая шихта',massValue(live.gross),'Расчёт по партиям'),
      line17('В печи',massValue(live.liquid),'Расчёт по шихте'),
      line17('Модификаторы',z?massValue(add):'—',z?'Расчёт с шагом весов':'Обработка не задана'),
      line17('Потери всего',massValue(live.loss+(z?Math.max(0,add-z.gain):0)),z?'Печь и обработка':'Только печь'));
    return '<div class="grid17">'+lines.join('')+'</div><p><b>По расчёту '+(z?'после обработки ':'в печи ')+massValue(z?.end??live.liquid)+'</b> · к заказу '+deltaText((first16(v)&&z?z.end:live.liquid)-K.n(massGoal(v)))+'.</p>';
  }
  if(!q)return '';
  const adds=q.parts.length>0;
  lines.push(line17('Новая шихта',qty17(q.gross),q.gross?burnLabel17(v):'Нужны данные о потерях','accent17'),
    line17('Расплав в печи',qty17(q.bath),q.planned?'По заданию':q.after?'Границы по балансу':'Задано в заказе'),
    line17(q.model?'Все добавления':'Модификаторы',adds?qty17(q.additives,3):'—',adds?(q.model?(q.model.mg?'С предобработкой':'С пригрузом'):'Сумма добавок'):'Не учитывались'),
    line17('Потери всего',qty17(q.total),q.total?(adds?'Печь и обработка':'Только печь'):'Общий итог пока неизвестен'));
  let warn='';
  if(v.cap&&K.pct(v.cap,.001,1e6)&&q.bath[1]>K.n(v.cap)+1e-8)warn=q.bath[0]>K.n(v.cap)?'Расплав превышает вместимость печи.':'Часть интервала превышает вместимость печи.';
  if(q.planned)warn+=' Обработка учтена с округлением. Расчётная масса после обработки '+qty17(q.end,6)+'. Проверьте шихту и весы.';
  if(q.step&&q.parts.some(x=>x.kg[0]===0))warn+=' Шаг весов может обнулить навеску.';
  return '<div class="grid17" id="sums17" tabindex="-1">'+lines.join('')+'</div>'+
    (warn||q.reason?'<p class="warn17">'+esc([warn,q.reason].filter(Boolean).join(' '))+'</p>':'')+
    (settings17(v).heel&&q.gross?'<p>Жидкий остаток '+massValue(q.base)+' учтён без повторного угара.</p>':'')+
    (adds&&!q.after?'<p><b>После обработки '+qty17(q.end)+'</b> · расчётный интервал.</p>':'');
}
function doses17(v,q,live){
  if(live?.after){
    const z=live.after;
    return '<div class="list17">'+z.lines.map(p=>'<div><b>'+esc(p.label)+'</b><span>'+esc(f(p.x*1000/live.liquid,5))+' кг/т</span><strong>'+massSmall(p.x)+'</strong></div>').join('')+'</div><p>Потери в печи '+massValue(live.loss)+' · при обработке '+massValue(Math.max(0,z.lines.reduce((a,x)=>a+x.x,0)-z.gain))+'.</p>';
  }
  if(!q?.parts.length)return '';
  return '<h3>Добавки на этот заказ</h3><div class="list17">'+q.parts.map(p=>'<div><section><b>'+esc(p.name)+'</b><small>'+role17(p.k)+'</small></section><span>'+qty17(p.rate,5,' кг/т')+'</span><strong>'+qty17(p.kg,3)+'</strong></div>').join('')+'</div>'+
    '<p class="fine17">Расход указан на тонну <b>до</b> обработки. '+(q.planned?'Массы добавок с учётом весов.':q.step?'Учтён запас на округление навесок.':'Без округления по весам.')+' Потери в печи '+qty17(q.loss)+' · при обработке '+qty17(q.waste)+'.</p>'+
    '<p class="fine17">'+(q.parts.some(x=>!x.y)?'Выход добавок по массе подтверждён не для всех позиций. ':'')+'Границы оценены без других поступлений и потерь. Крайние значения разных показателей не обязательно достижимы одновременно.</p>'+endpoints19(q);
}
function chem17(v,q,live){
  if(live){
    const data=live.analysis.map(x=>x.id+' '+M.range(x.from,x.to,5)+' %').join(' · ');
    return '<h3>Прогноз по введённым партиям</h3><p>В печи · '+esc(data)+'.</p>'+(live.after?'<p>После обработки · Si '+M.range(live.after.from,live.after.to,5)+' %. Для остальных элементов понадобится проба.</p>':'');
  }
  let info='';
  if(q?.specSi)return '<h3>Прогноз состава</h3><p>Кремний в печи по заданным добавкам должен быть в пределах '+qty17(q.specSi,5,' %')+'. Для прогноза по шихте нужны подходящие партии и их анализы.</p>';
  if(q?.si){
    info='<p>С добавками в расплав может перейти <b>'+qty17(q.si,3)+' кремния</b>. Оценка по доле Si в добавках и его усвоению.</p>';
    const list=M.gradeBands16(v);
    if(list.length){
      const ranges=list.map(g=>{
        const chosen=g.key===v.variant&&!needWall(v);
        const si=(chosen?v.els:g.limits).find(e=>e.id==='Si');
        const b=si?M.siBath17(q,si.lo,si.hi):null;
        if(!b)return '';
        return '<div><span>'+esc(g.label)+'</span><b>'+(b.length?qty17(b,3,' %'):'Проверьте избыток Si')+'</b></div>';
      }).join('');
      if(ranges)info+='<div class="need17"><b>Ориентир Si в печи до обработки</b>'+ranges+'<small>Обратный расчёт по требованиям марки. Границы показывают возможные варианты, не гарантируя попадания в состав.</small></div>';
    }
  }
  return '<h3>Прогноз состава</h3>'+info+'<p class="fine17">'+(selectedRows(v).length?'Для прогноза по партиям завершите расчёт шихты.':'Для прогноза нужны состав и масса партий сырья.')+' Ниже показаны требования к металлу.</p>';
}
function compare17(v,st,refs,chosen){
  if(!isIron(v))return '';
  const fe=ductile(v),controls=false;
  const filters=[['all','Все'],['normal','Без специальных условий ввода'],...(thin17(v)?[['thin','Тонкая стенка и низкая сера']]:[]),['special','Реакционная камера']];
  const list=refs.map(p=>{
    const t=as17(v,refInput17(p,st.si),st),q=get17(v,t,st.pick<0).q;
    const active=chosen===p&&!st.own;
    const desc=p.special?'Только первая ковшевая стадия с реакционной камерой. Высокочистый чугун.':p.why;
    return '<section class="row17 '+(active?'selected17':'')+'"><div><b>'+esc(p.name)+'</b><small>'+esc(desc)+'</small>'+
      '<div class="labels17">'+tag17('Si',p.si+'/'+p.count)+tag17('Расход',p.rates+'/'+p.count)+tag17('Усвоение Si',p.rec+'/'+p.count)+'</div></div>'+
      '<div class="fig17">'+(q?'<small>Шихта · '+qty17(q.gross)+'</small><b>Добавки · '+qty17(q.additives,3)+'</b><small>В печи · '+qty17(q.bath)+'</small>':'<span>Нужны сведения</span><small>'+esc(p.rates<p.count?(p.rates?'Уточните расход сфероидизатора':'Уточните расход по технологии'):'Проверьте массу')+'</small>')+'</div>'+
      chip17('choice17',active?'Показано':'Смотреть','data-pos="'+p.index+'" aria-label="Показать '+esc(p.name)+'"',active)+'</section>';
  }).join('');
  return '<section id="compare17" tabindex="-1"><h3>'+(fe?'Сравнение сочетаний':'Сравнение инокулянтов')+' · '+refs.length+'</h3>'+
    '<p>Сначала показаны варианты с известным расходом и более полными данными о кремнии. Проверяйте условия применения и выход по массе.</p><span class="print17">Способ ввода · '+esc(methods[st.way]||'по данным проекта')+'</span>'+
    (fe?'':'<div class="chips17 way17">'+['ladle','stream'].map(k=>chip17('way17',methods[k],'data-way="'+k+'"',st.way===k)).join('')+'</div>')+
    (controls?'<div class="chips17 filters17">'+filters.map(([code,label])=>chip17('filter17',label,'data-filter="'+code+'"',code===st.filter)).join('')+'</div>':'')+
    (list||'<p>Для этого способа нет подстановки. Укажите свои материалы в форме обработки.</p>')+
    '<p class="fine17">Сравнение без округления по весам · '+(st.pick>=0?['нижние значения','средние значения','верхние значения'][st.pick]:'полные интервалы')+'. '+esc(burnLabel17(v))+'. Выбор строки меняет только просмотр.</p></section>';
}
function refInput17(p,si){
  const a={...p.a};
  if(!si&&p.special)for(const k of ['mg','in']){delete a[k+'Rec'];delete a[k+'Basis'];}
  return a;
}
function plan17(v,a,ok){
  const missing=brief16(v,a);
  const essential=missing.filter(x=>x.how==='grade'||x.how==='mass');
  const other=missing.filter(x=>!essential.includes(x));
  const showRows=arr=>arr.map(o=>'<div><section><b>'+esc(o.where)+'</b><p>'+esc(o.txt)+'</p></section>'+navButton('go16','Перейти','quiet','data-to="'+o.how+'" data-part="'+esc(String(o.field))+'" aria-label="Перейти · '+esc(o.where)+'"')+'</div>').join('');
  return '<section id="needs17" tabindex="-1"><h3>Для ориентировочного расчёта</h3><section class="gaps16">'+(essential.length?showRows(essential):ok?'<p>Марка и масса заданы. Для просмотра вариантов толщина и шаг весов не обязательны.</p>':'<p>Для массы после обработки выберите условия с известным расходом или укажите свои нормы.</p>')+'</section>'+
    '<details class="gaps16" '+(!essential.length?'':'open')+'><summary>Для полного расчёта · что уточнить ('+other.length+')</summary><p>Проверьте условия ввода, соответствие партий и ограничения технологической карты. Справочные варианты остаются отдельными от задания.</p>'+showRows(other)+'</details></section>';
}
function draw17(){
  const v=d(),st=view17,iron=isIron(v),kg=K.n(massGoal(v)),ok=K.pct(massGoal(v),.001,1e6),spec=G.info(v);
  const scope=st.screen,path=scope.path,duct=ductile(v),gate=duct&&!st.own&&path==='ask';
  const model=duct&&!st.own&&models18(path).includes(scope.model)?scope.model:null;
  const activeMethod=st.own&&duct?(st.draft?.mgName===mg16?'special':st.draft?.mgName==='Wanpu FeSiMg6RE2'?'thin':'normal'):st.filter;
  const refs=iron&&!gate&&!model&&(st.own||!models18(path).length||st.streamManual)?refs17(v,st.way,activeMethod).filter(x=>duct||st.own||st.way==='stream'||scope.sulfur==='normal'||x.i!=='Foundrisil 75'):[],p=refs.find(x=>x.index===st.selected)||(duct&&path==='normal'||iron&&!duct&&!st.own&&(st.way==='stream'||scope.sulfur!=='normal')?null:refs[0]);
  const live=st.own?st.live:null,chosen=!st.own?p:null;
  st.current=chosen;
  const a=st.own?st.draft:chosen?refInput17(chosen,st.si):null;
  const rows=choiceRows17(v,a);st.rows=rows;if(!model&&st.pick>=0&&!rows.length)st.pick=-1;
  const pick=st.pick,t=rows[pick]?.t||a;
  const label=live?'Действующий баланс':st.own&&st.order?'Задана обработка':!ok||!v.profile?'Неполное задание':st.own&&iron?'По вашему вводу':'Справочная оценка';
  const head='<header class="head17"><div><span>'+esc(v.profile||v.grade||'Марка не выбрана')+' · '+(iron?sideLabel(v):'в печи')+'</span><strong>'+(ok?massValue(kg):'Укажите массу')+'</strong></div><div><b>'+label+'</b><small>'+(first16(v)?'Заказ на жидкий чугун. Выход годных отливок не учтён.':'Заказ по расплаву в печи.')+'</small></div></header>';
  const buttons='<div class="jump17">'+(refs.length?navButton('jump17','Сравнить варианты · '+refs.length,'quiet','data-dest="compare17"'):'')+(!gate&&(!st.own||!st.live&&!st.order)&&!v.demo&&v.profile&&v.policy==='guide'&&v.process==='clean'&&settings17(v).burn&&!(v.wallMm&&needWall(v))?navButton('jump17','Подбор шихты','quiet','data-dest="mix18"'):'')+navButton('jump17','Прогноз состава','quiet','data-dest="chem17"')+navButton('jump17',ductile(v)&&needWall(v)?'Стенка неизвестна':'Состав по марке','quiet','data-dest="grade17"')+navButton('jump17','Что уточнить','quiet','data-dest="needs17"')+'</div>';
  const hasGrade=!!(v.profile||v.els.some(x=>x.lo||x.hi));
  let content='';
  const bare=!iron||(!a&&!first16(v));
  const calc=ok&&hasGrade&&!live?get17(v,t,pick===-1,bare):{};
  const study=model&&hasGrade&&ok?custom18(v,st,model):null;
  const q=study?study.q:st.own&&st.order?st.order:calc.q;
  if(hasGrade&&ok&&(q||live))document.dispatchEvent(new Event('charge:calculated'));
  const named=iron&&a?esc(rolesFor(v).map(k=>a[k+'Name']).filter(Boolean).join(' + ')):'';
  if(hasGrade&&ok){
    if(duct)content+=chooseMethod18(v,st);
    else if(iron)content+=greyChoice18(st);
    if(study)content+=study.active;
    else if(duct&&!st.own&&!scope.model&&models18(path).length&&!st.streamManual){
      content+=chooseStudy18(st);
      if(q&&!first16(v))content+=totals17(v,q,null);
    }
    else if(iron&&!duct&&!st.own&&!p){
      content+='<section id="active17" tabindex="-1"><div class="mini18">'+navButton('jump17','Выбрать инокулянт','primary','data-dest="compare17"')+navButton('go16','Мои модификаторы','quiet','data-to="treat"')+'</div></section>';
      if(q&&!first16(v))content+=totals17(v,q,null);
    }
    else if(duct&&!st.own&&!p){
      if(path==='normal')content+='<section id="active17"><p class="note18"><b>Для обычного ковша нужны нормы по выбранной паре.</b> При подаче сплава на дно открытого ковша в автоматизированных системах встречается ориентир 12–18 кг/т. По нему нельзя назначить расход конкретного сфероидизатора и инокулянта.</p><details class="ref18"><summary>Почему нормы различаются</summary><p>Например, в опыте с плоскодонным ковшом и индукционной печью на 50 кг использовали FeSiCaMgRE и CaBa–FeSi. В пересчёте это 15 и 5 кг/т для чугуна 400-18L. Марка и масштаб отличаются, поэтому в задание эти значения не подставляются.</p></details>'+navButton('go16','Ввести свои нормы','quiet','data-to="treat"')+'</section>';
      if(q&&!first16(v))content+=totals17(v,q,null);
    }else{
    const special=iron&&a&&matched16(v,a.mgName,a.inName,a.method);
    const title=live?'По заданию и выбранным партиям':q?.planned?'Модификаторы по заданию':named||(!iron?'Загрузка до округления':'Расчёт по заданию');
    content+='<section id="active17" tabindex="-1"><div class="title17"><h3>'+title+'</h3>'+(chosen?tag17('Для сравнения',null,'auto17'):'')+'</div>'+
      (chosen?'<p class="context17">'+esc(chosen.special?'Только первая стадия. Высокочистый чугун и ковш с реакционной камерой. Дальнейшие стадии не учтены.':chosen.why)+'</p>':a?routeNotice16(v,a):'')+
      (special&&chosen?'<div class="take17"><span>'+(st.si?'В расчёте усвоение кремния 95 %. Выход по массе неизвестен.':'Усвоение кремния и выход добавок неизвестны.')+'</span>'+navButton('toggleSi17',st.si?'Без 95 %':'Учесть 95 % для Si','quiet')+'</div>':'')+
      (rows.length&&!live&&!q?.planned?'<div class="chips17">'+(st.own&&st.hasPoint?chip17('case17','Задано в форме','data-i="-2"',pick===-2):'')+chip17('case17','Весь диапазон','data-i="-1"',pick===-1)+rows.map((x,i)=>chip17('case17',x.title,'data-i="'+i+'"',i===pick)).join('')+'</div><span class="print17">'+(rows[pick]?.title|| (pick===-2?'Из формы':'Весь диапазон'))+'</span>':'')+
      (!q&&(calc.error||st.own&&st.problem)?'<p class="warn17">'+esc(st.own&&st.problem||calc.error)+'</p>':'')+
      totals17(v,q,live)+doses17(v,q,live)+
      '<div class="call16">'+(chosen?confirm18(st,chosen):'')+
      (iron?navButton('go16',v.finish&&v.finish.recipe.kind!=='estimate'?'Проверить карту':'Мои модификаторы','','data-to="treat"'):'')+
      navButton('raw17','Угар и коэффициенты','quiet')+(!st.own&&(st.draft||st.live||st.order)?navButton('own17','Вернуться к заданным материалам','quiet'):'')+
      (live?navButton('go16','Полный баланс','primary','data-to="run"'):'')+'</div></section>';
    }
    content+=panelMix18(v,st,q);
    content+='<section id="chem17" tabindex="-1">'+chem17(v,q,live)+'</section>'+(refs.length?compare17(v,st,refs,chosen):'');
  }
  html('partial16',head+(ok&&hasGrade&&!gate?buttons:'')+content+'<section id="grade17" tabindex="-1">'+bandsView16(v)+(spec?.standard?'<p class="fine17">'+esc(spec.standard)+' · проверка свойств по результатам испытаний.</p>':'')+'</section>'+
    plan17(v,st.draft||v.finish?.recipe,!!q||!!live)+'<p class="tail17">Оценка для планирования. Дозы и применимость материалов должен подтвердить технолог.</p>');
}


function save16(){
  const bits=$('partial16').cloneNode(true);
  const matrix=bits.querySelector('.matrix19');
  if(matrix){
    const chosen=Number(matrix.querySelector('button[aria-pressed=true]')?.dataset.low||0);
    const head='Материал | '+ways19[chosen];
    if(!bits.querySelector('.reason19 h4')?.textContent.startsWith(ways19[chosen]))bits.querySelector('.reason19')?.remove();
    matrix.querySelectorAll('tbody tr td:not(.current19)').forEach(el=>el.remove());
    const list=Array.from(matrix.querySelectorAll('tbody tr:not(.strip19)')).map(tr=>Array.from(tr.children).map(el=>el.textContent).join(' | '));
    const line=document.createElement('div');line.textContent=[head,...list].join('\n');matrix.replaceWith(line);
  }
  bits.querySelectorAll('.pairs19 > div').forEach(row=>{row.textContent=Array.from(row.children).map(el=>el.textContent).join(' | ');});
  const out18=bits.querySelector('#pool18');if(out18)out18.remove();
  bits.querySelectorAll('.paths18,.mini18,#confirm18').forEach(el=>el.remove());
  bits.querySelectorAll('button').forEach(x=>x.remove());
  for(const item of bits.querySelectorAll('.walls16 section>div')){
    item.textContent=Array.from(item.children).map(el=>el.textContent).join('  ');
  }
  for(const item of bits.querySelectorAll('.list17 > div,.need17 > div,.metric17,.sheet18>div,.assay18>div')){
    item.textContent=Array.from(item.children).map(el=>Array.from(el.children).length?Array.from(el.children).map(x=>x.textContent).join(' · '):el.textContent).join('  |  ');
  }
  for(const el of bits.querySelectorAll('p'))el.textContent=el.textContent;
  for(const el of bits.querySelectorAll('.jump17,.chips17,.actions17,.call16'))el.remove();
  const text=bits.innerHTML.replace(/<\/(?:p|b|h3|h4|small|div|section|strong|span|summary|header|details)>/g,'$&\n');
  bits.innerHTML=text;
  const lines=bits.textContent.split('\n').map(x=>x.trim()).filter(Boolean).join('\r\n');
  save(new Blob(['\uFEFFОриентировочная плавка\r\n'+lines],{type:'text/plain;charset=utf-8'}),'Ориентировочная плавка.txt');
}


// Переключение источника потерь без перехода в профессиональный режим.
function rateView16(){
  const v=d(),h=K.scope(book,{...v,policy:'guide'}),g=v.guide;
  if(!plan())return configDialog();
  const modes={guide:'Справочник и мои поправки',strict:'Требовать угар или карту каждой партии'};
  if(!Object.hasOwn(modes,v.policy))modes[v.policy]='Сохранить текущий режим расчёта';
  panel('Техпроцесс и угар',
    '<div id="setup16"><p>Настройки этой плавки. Состав и запас партий сохраняются. При смене процесса проверьте обработку заново.</p><div class="pair">'+
    sel('proc16','Техпроцесс',{clean:M.processes.clean,heel:M.processes.heel},v.process)+sel('policy16','Источник коэффициентов',modes,v.policy)+'</div>'+
    '<div id="common16"><div class="pair">'+sel('how16','Потери шихты',{auto:'Общий угар, если нет карт партий',lots:'По партиям'},g.basis==='auto'?'auto':'lots')+
    (h.iron?sel('iron16','Ферросилиций в чугун',ironTypes,g.iron):sel('steel16','Ферросплавы в сталь',steelTypes,g.steel))+'</div>'+
    '<div id="burn16group">'+['clean','heel'].map(k=>field(k+'16',k==='clean'?'Угар шихты, %':'Угар новой шихты, %',g[k+h.metal]||'',k==='clean'&&!h.local26?'Справочно '+h.center+' %':'Укажите по замерам')).join('')+'<p id="lossHelp16"></p></div></div>'+
    '<p id="note16"></p><div id="rows16"></div><p>Усвоение элементов в шихте и коэффициенты модификаторов задаются отдельно. Если есть собственная карта, проверьте её соответствие партии.</p></div>'+
    '<div class="stockBar stick">'+navButton('setRates16','Применить','primary')+navButton('close','Отмена','quiet')+'</div>');
  paintRates16();
}
function paintRates16(){
  const v=d(),p=$('proc16').value,guide=$('policy16').value==='guide',working=clone(v);
  if(p!==working.process)K.switchStage(working,p);
  const h=K.scope(book,{...working,policy:'guide'});
  const shared=guide&&h.relevant&&!h.individual&&$('how16').value==='auto';
  show('common16',guide&&h.relevant);show('burn16group',shared);
  for(const k of ['clean','heel'])$(k+'16').closest('label').hidden=k!==p;
  set('lossHelp16',h.local26?'Для этой марки укажите потери шихты по своим данным.':p==='clean'?'Если оставить поле пустым, будет использована середина справочного диапазона '+h.range+' %. Для подтверждённого угара введите свой процент.':'Жидкий остаток повторно не учитывается в потерях. Введите угар новой шихты по замерам.');
  set('note16',!h.relevant&&guide?'Выберите марку для справочного расчёта.':!guide?'Задайте потери по партиям. Без индивидуального усвоения в расчёте действует значение по выходу, если нет карты.':h.individual?'Уже есть карта или индивидуальные потери. Общий угар не применяется.':shared?(h.local26?'Проверьте выход и усвоение по данным вашей плавки.':'Справочные потери относятся к шихте в печи.'):'Проверьте выход по каждой партии.');
  const box=$('rows16');
  show('rows16',!shared||working.rows.some(r=>!W.empty(r)&&K.n(r.stock)!==0));
  if(box.dataset.proc===p){
    for(const e of box.querySelectorAll('input[id^="u16-"],input[id^="y16-"]'))e.closest('label').hidden=shared;
    return;
  }
  box.dataset.proc=p;
  html('rows16',working.rows.map((r,i)=>{
    if(W.empty(r)||K.n(r.stock)===0)return '';
    const s=K.state(book,{...working,policy:'strict'},r);
    return '<section><h3>'+esc(r.name||'Партия '+(i+1))+'</h3><div class="ranges15">'+field('u16-'+i,'Угар, %',r.burn||'',s.card?'По карте':'По партии')+field('y16-'+i,'Или выход, %',r.yield||'',s.card?'По карте':'По партии')+
      working.els.map((e,j)=>field('rec16-'+i+'-'+j,'Усвоение '+e.id+', %',r.chem[j].recovery||'','По расчёту')).join('')+'</div></section>';
  }).join('')||'<small>Когда выберете сырьё, здесь появятся поля для каждой партии.</small>');
  for(const e of box.querySelectorAll('input[id^="u16-"],input[id^="y16-"]'))e.closest('label').hidden=shared;
}
function setRates16(){
  const v=d(),w=clone(v),proc=$('proc16').value;
  if(proc!==w.process)K.switchStage(w,proc);
  w.policy=$('policy16').value;
  const h=K.scope(book,{...w,policy:'guide'});
  const percent=(id,lo=0,hi=100)=>{
    const e=$(id),q=e.value.trim();if(q&&!K.pct(q,lo,hi)){focusOn(id);throw Error('Допустимы значения от '+f(lo,6)+' до '+f(hi,6)+' %.');}return q;
  };
  if(w.policy==='guide'&&h.relevant){
    w.guide.basis=$('how16').value==='auto'?'auto':'parts';
    if($('iron16'))w.guide.iron=$('iron16').value;
    if($('steel16'))w.guide.steel=$('steel16').value;
    if(!$('burn16group').hidden)w.guide[h.slot]=percent(proc+'16',0,99.999);
  }
  if(!$('rows16').hidden)w.rows.forEach((r,i)=>{
    if(!$('u16-'+i))return;
    if($('burn16group').hidden||$('common16').hidden){r.burn=percent('u16-'+i,0,99.999);r.yield=percent('y16-'+i,.001);}
    r.chem.forEach((e,j)=>e.recovery=percent('rec16-'+i+'-'+j));
  });
  if(proc!==v.process&&(v.finish||v.estimate||v.treat))routeChange(v);
  Object.assign(v,{rows:w.rows,process:w.process,guide:w.guide,policy:w.policy});
  const back=$('setup16').dataset.back17,prior=view17;
  dirty.plan=true;recheckMass(v);dismiss();redraw();toast('Настройки этой плавки применены.');
  if(back){
    report16();
    if(back===v.process&&prior&&!prior.own&&prior.screen===view17.screen){
      for(const k of ['own','way','filter','selected','pick','si','streamManual'])view17[k]=prior[k];
      draw17();
    }
  }
}
$('workPanel').addEventListener('input',e=>{
  if(!e.target.closest('#setup16'))return;
  errPanel('');
  const id=e.target.id;
  if(['proc16','policy16','how16'].includes(id))paintRates16();
  if(/^[yu]16-/.test(id)&&e.target.value)$(id[0]==='u'?'y'+id.slice(1):'u'+id.slice(1)).value='';
});

function act16(b){
  const v=d();
  switch(b.dataset.ui){
    case 'info16':report16();break;
    case 'go16':go16(b);break;
    case 'save16':save16();break;
    case 'rates16':rateView16();break;
    case 'setRates16':setRates16();break;
    case 'wall16':{
      const key=b.dataset.band;
      if(!Object.hasOwn(G.catalog.get(v.profile).conditions,key)||v.wallMm)break;
      dismiss();changeGrade('variant',key);if(!needWall(v))report16();break;
    }
    case 'si16':takeSi16();break;
    case 'probeBack16':recallProbe16(b.dataset.role);break;
    case 'measure16':case 'useMeasure16':measureNow16(b.dataset.role,b.dataset.ui==='useMeasure16');break;
    case 'book18':{
      $('estimate13').dataset.save16='yes';cache16();dismiss();wantRun=false;report16();
      if($('partial16')&&ductile(v)){
        const a=view17.screen;a.path='ask';a.model='';a.agree=false;
        sync18(view17);draw17();$('workPanel').scrollTop=0;
      }
      break;
    }
    case 'preview16':{
      $('estimate13').dataset.save16='yes';cache16();dismiss();wantRun=false;report16();break;
    }
    default:return false;
  }
  return true;
}


// Применимость определяется материалом, назначением и этапом. Справка по Si не задаёт выход.
const mg16='Mg6RE1',in16='Si-Ba · Ba 4–6 %',ca16='Силикокальций';
function matched16(v,m,i,way){
  return ductile(v)&&way==='ladle'&&m===mg16&&i===in16;
}
function assess16(v,p){
  const way=$('ex-method').value;
  const stock=rolesFor(v).map(k=>optionsFor(v,k,way).find(x=>!x.doc&&x.name===(k==='mg'?p.m:p.i)));
  const all=stock.length;
  const count=stock.filter(x=>x?.si).length;
  const rated=way==='ladle'?stock.filter(x=>['Wanpu Ba-Si','Wanpu FeSiMg6RE2','SIBAR 7'].includes(x?.name)||x?.name==='Foundrisil 75'&&!ductile(v)).length:0;
  const special=matched16(v,p.m,p.i,way);
  const rec=special?'Кремний · расчёт первой стадии':p.i===ca16?'Усвоение Si · диапазон для СЧ':'Усвоение Si · нужны замеры';
  return '<div class="cover16"><span>Состав Si '+count+' из '+all+'</span><span>Расход '+(special?2:rated)+' из '+all+'</span><span>'+rec+'</span><span>Выход · нужны замеры</span></div>';
}
function isBook16(v,a){return !a.mgDoc&&!a.inDoc&&compatible16(a)&&matched16(v,a.mgName,a.inName,a.method)&&exEl('mg','Pick').value!=='own'&&exEl('in','Pick').value!=='own';}
function recBand16(v,k){
  if(ductile(v)||k!=='in'||$('ex-method').value!=='ladle'||exEl(k,'Pick').value==='own'||exEl(k,'Pick').dataset.doc||exEl(k,'Name').value!==ca16)return null;
  return [70,90,'Для силикокальция при графитизирующем модифицировании серого чугуна. Общий диапазон для сопоставления, технологию и марку сплава проверяют по партии.'];
}
function specialView16(v,a){
  const x=isBook16(v,a),c=recBand16(v,'in');
  let t='';
  if(x)t='<b>Только первая ковшевая стадия</b><p>Для сочетания Mg6RE1 и Si-Ba в опубликованном расчёте принято усвоение Si по 95 % при сфероидизации и первичной инокуляции. В описанном процессе использовали высокочистый чугун и специальный ковш с реакционной камерой при 1 510 ± 10 °C. Дальнейшие стадии и другие поступления этот расчёт не учитывает.</p><p>Выход обеих добавок по массе неизвестен. Это справочный сценарий для проверки технологом. Коэффициент неприменим к другим сочетаниям.</p>'+
    (a.equal14?'<p>Сначала отключите единый коэффициент.</p>':navButton('si16','Сравнить с усвоением Si по 95 %','quiet'));
  else if(c)t='<b>Усвоение кремния · 70–90 %</b><p>'+esc(c[2])+' Выход сплава по массе укажите отдельно.</p>';
  html('source16',t);
  show('source16',!!t);
}
function takeSi16(){
  const v=d(),a=readEstimate();
  if(!isBook16(v,a)||a.equal14)throw Error('Для этих условий нет подходящего справочного варианта.');
  if((a.mgRec||a.inRec)&&!confirm('Заменить оба введённых значения усвоения Si справочным сценарием?'))return;
  for(const k of rolesFor(v)){
    exEl(k,'Rec').value='95';exEl(k,'Pick').dataset.basis='Справочно · Si 95 %, только первая стадия Mg6RE1 и Si-Ba';
    for(const p of ['lo','hi'])if($(p+'15-'+k+'Rec'))$(p+'15-'+k+'Rec').value='';
  }
  invalidate15();previewEstimate();errPanel('');
}

// Замер в пределах одного открытого заказа. Применение отдельно после сверки партии.
const checks16=new WeakMap();
function probeKey16(v,k){
  const sc=scope14(v,k);
  if(!sc.material||v.demo||!plan())return '';
  return JSON.stringify([sc,needWall(v),v.wallMm||'',exEl(k,'Pick').value==='own']);
}
function lastProbe16(v,k){
  const box=$('memory16-'+k);if(!box)return;
  const last=checks16.get(v)?.get(probeKey16(v,k));
  box.hidden=!last||$('link14').checked;
  if(box.hidden){box.textContent='';return;}
  const {t}=last;
  const same=K.n(exEl(k,'Yield').value)===K.n(t.y)&&(!t.rec||K.n(exEl(k,'Rec').value)===K.n(t.rec)&&K.n(exEl(k,'Si').value)===K.n(t.si));
  box.hidden=same;
  if(same){box.textContent='';return;}
  box.innerHTML='<p>Ваш замер в этом задании · выход '+esc(t.y)+' %'+(t.rec?' · усвоение Si '+esc(t.rec)+' %':'')+'. Проверьте, что партия и условия прежние.</p>'+navButton('probeBack16','Восстановить данные замера','quiet','data-role="'+k+'"');
}
function recallProbe16(k){
  const v=d(),q=checks16.get(v)?.get(probeKey16(v,k));
  if(!q||$('link14').checked)throw Error('Для этих условий нет сохранённого замера.');
  $('probe16-'+k).open=true;
  for(const [name,value] of Object.entries(q.data))$(name+'-x16-'+k).value=value;
  measureNow16(k,false);$('probe16-'+k).scrollIntoView({block:'center'});
}
function compatible16(a){
  for(const [k,L,H] of [['mg',35,45],['in',65,70]]){
    try{const q=M.chemistry(a[k+'Si']||'','','Si');if(q.lo<L||q.hi>H)return false;}catch{return false;}
  }
  return true;
}

function control16(k){
  return '<div id="memory16-'+k+'" hidden></div><details class="measure16" id="probe16-'+k+'"><summary>Определить выход по взвешиванию</summary><p>Только для одной добавки. Между взвешиваниями нет других поступлений и потерь. Массу до и после берите без тары. Две добавки, измеренные вместе, разделить нельзя.</p><div class="probeFields16">'+
    [['before','До ввода, кг'],['after','После ввода, кг'],['weight','Навеска, кг'],['si0','Si до, %'],['si1','Si после, %'],['si','Si добавки, %']].map(([name,title],i)=>field(name+'-x16-'+k,title,'',i<3?'По весам':'Для усвоения')).join('')+
    '</div><p>Для выхода нужны три массы. Для усвоения нужны ещё три анализа кремния. Без анализов ранее введённое усвоение сохранится. Журнал не требуется.</p>'+
    navButton('measure16','Рассчитать по замеру','','data-role="'+k+'"')+'<div id="measured16-'+k+'" role="status"></div></details>';
}
function measureNow16(k,commit){
  const v=d(),a=readEstimate(),out='measured16-'+k;
  try{
    if(!a[k+'Name'])throw Error('Сначала выберите марку материала.');
    if(a.equal14)throw Error('Для раздельного замера отключите единый коэффициент.');
    const data=Object.fromEntries(['before','after','weight','si0','si1','si'].map(id=>[id,$(id+'-x16-'+k).value.trim()]));
    const t=M.measure16(data);
    if(!commit){
      html(out,'<p><b>Выход '+esc(t.y)+' %'+(t.rec?' · усвоение Si '+esc(t.rec)+' %':'')+'</b></p>'+navButton('useMeasure16',t.rec?'Перенести выход, Si и усвоение':'Перенести только выход','primary','data-role="'+k+'"'));return;
    }
    const key=probeKey16(v,k);
    if(key){
      if(!checks16.has(v))checks16.set(v,new Map());
      const saved=checks16.get(v);if(saved.size>=80&&!saved.has(key))saved.delete(saved.keys().next().value);
      saved.set(key,{data,t});
    }
    exEl(k,'Yield').value=t.y;
    if(t.rec){exEl(k,'Rec').value=t.rec;exEl(k,'Si').value=t.si;showBrand(v,k,false);exEl(k,'Note').textContent='Кремний по замеру партии · '+t.si+' %';}
    if(!t.rec&&exEl(k,'Pick').dataset.basis?.startsWith('Справочно · Si из'))exEl(k,'Pick').dataset.basis='Справочно · Si из силикокальция. Выход по замеру';
    else if(!t.rec&&exEl(k,'Pick').dataset.basis?.startsWith('Справочно · Si 95'))exEl(k,'Pick').dataset.basis='Справочно · Si 95 %, только первая стадия Mg6RE1 и Si-Ba. Выход по замеру';
    else exEl(k,'Pick').dataset.basis=t.rec?'По замеру одной добавки · выход и усвоение Si':'По замеру · только выход, усвоение задано отдельно';
    for(const j of t.rec?['Yield','Rec']:['Yield'])for(const p of ['lo','hi'])if($(p+'15-'+k+j))$(p+'15-'+k+j).value='';
    invalidateBasis16(readEstimate());invalidate15();previewEstimate();set(out,'Перенесено в форму. Сверьте точность весов и анализы партии.');
  }catch(e){set(out,e.message);}
}
function resetMeasure16(k){
  $('memory16-'+k)?.remove();if($('probe16-'+k))$('probe16-'+k).outerHTML=control16(k);
}
$('workPanel').addEventListener('input',e=>{
  if(e.target.closest('.measure16'))html('measured16-'+e.target.id.slice(-2),'');
});
const drafts16=new WeakMap();
const scope16=v=>JSON.stringify([v.profile,v.variant,v.process,v.furnace,book.lining.plan,v.demo]);
function activeDraft16(v){
  const item=drafts16.get(book);
  return item&&item.scope===scope16(v)?{...item.data,side:basisOf(v)}:v.estimate;
}
function cache16(){
  if(!$('estimate13')||!$('workPanel').open||!plan())return;
  const a=readEstimate();
  if(!$('estimate13').dataset.save16&&!Object.keys(a).some(k=>/^[lh]16/.test(k)))return;
  drafts16.set(book,{scope:scope16(d()),data:a});
}
function rangesTo16(a){
  for(const e of $('scenarioBody15').querySelectorAll('input')){
    const code=e.id[0]+'16'+e.id.slice(5);
    if(e.value.trim())a[code]=e.value.trim();
    else if(e.dataset.cleared)a[code]='';
  }
  return a;
}
function populate16(v){
  const box=$('scenarioBody15'),values=box._open16||{};
  for(const k of rolesFor(v)){
    for(const key of ['Dose','Yield','Rec']){
      const lo=$('lo15-'+k+key),hi=$('hi15-'+k+key);
      if(!lo||!hi)continue;
      const ref=key==='Dose'?bands15(v,k):key==='Rec'?recBand16(v,k):null;
      const L='l16'+k+key,H='h16'+k+key;
      if(Object.hasOwn(values,L)||Object.hasOwn(values,H)){
        lo.value=values[L]||'';hi.value=values[H]||'';
        if(!lo.value)lo.dataset.cleared='1';if(!hi.value)hi.dataset.cleared='1';
      }else if(!lo.value&&!hi.value&&!lo.dataset.cleared&&!hi.dataset.cleared&&ref&&!exEl(k,key).value){
        lo.value=K.dec(ref[0]);hi.value=K.dec(ref[1]);
      }
    }
  }
  delete box._open16;
}
function auto16(v,expand=false){
  const box=$('scenarioBody15');
  if(!box)return;
  const ready=rolesFor(v).every(k=>exEl(k,'Name').value.trim());
  if(!ready){html('out15','');return;}
  const any=Array.from(box.querySelectorAll('input')).some(el=>el.value.trim());
  if(!any){set('out15','Доступны постоянные значения. Для трёх сценариев укажите диапазон расхода, выхода или усвоения Si.');return;}
  if(expand)$('scenarios15').open=true;
  compare15(false);
}
function invalidateBasis16(a){
  for(const k of rolesFor(d())){
    const p=exEl(k,'Pick');
    if(p.dataset.basis?.startsWith('Справочно · Si 95')&&!isBook16(d(),a)){p.dataset.basis=p.dataset.basis.includes('Выход по замеру')?'По замеру · только выход':'';exEl(k,'Rec').value='';}
  }
}


// Общий справочник для ручной формы и сравнения без заполнения формы.
function rates17(v,k,name,method,special){
  if(method!=='ladle')return null;
  if(special)return [...(k==='mg'?[11,14]:[3,5]),'Для первой стадии Mg6RE1 и Si-Ba с высокочистым чугуном в ковше с реакционной камерой.'];
  if(k==='mg'&&name==='Wanpu FeSiMg6RE2'&&ductile(v)&&(thin17(v)))return [10,16,'Ориентир серии Wanpu для небольших тонкостенных отливок при низком содержании серы.'];
  if(k==='in'&&name==='Wanpu Ba-Si')return [...(ductile(v)?[4,8]:[2,5]),'Ориентир серии по виду чугуна. Уточните толщину и состав.'];
  if(k==='in'&&name==='SIBAR 7')return [1,3,'Серия SIBAR для ковша. Si нужен по сертификату.'];
  if(k==='in'&&name==='Foundrisil 75'&&!ductile(v))return [2,3,'Серый чугун при обычной сере. Не применять при S ниже 0,05 %.'];
  return null;
}
function thin17(v){return v.wallMm?M.wallBand(v.profile,v.wallMm)==='thin':needWall(v)||v.variant==='thin';}
function refs17(v,way,filter='all'){
  return pairs15(v,way).map((p,index)=>{
    const special=matched16(v,p.m,p.i,way),thin=p.m==='Wanpu FeSiMg6RE2';
    const a={kind:'estimate',side:basisOf(v),method:way,scale:''};
    const roles=rolesFor(v);
    let si=0,rates=0,rec=0;
    for(const k of roles){
      const name=k==='mg'?p.m:p.i,x=optionsFor(v,k,way).find(z=>!z.doc&&z.name===name);
      if(!x)return null;
      a[k+'Name']=name;a[k+'Si']=x.si||'';
      if(x.si)si++;
      const rate=rates17(v,k,name,way,special);
      if(rate){a['l16'+k+'Dose']=String(rate[0]);a['h16'+k+'Dose']=String(rate[1]);rates++;}
      if(special){a[k+'Rec']='95';a[k+'Basis']='Справочно · Si 95 %, только первая стадия Mg6RE1 и Si-Ba';rec++;}
      if(k==='in'&&name===ca16&&way==='ladle'&&!ductile(v)){a.l16inRec='70';a.h16inRec='90';rec++;}
    }
    if(filter==='normal'&&(special||thin)||filter==='special'&&!special||filter==='thin'&&!thin)return null;
    return {...p,a,index,si,rates,rec,special,thin,count:roles.length,score:si+rates+rec,name:[p.m,p.i].filter(Boolean).join(' + ')};
  }).filter(Boolean).sort((x,y)=>Number(y.rates===y.count)-Number(x.rates===x.count)||y.score-x.score||x.index-y.index);
}
let view17=null;
const tag17=(x,t,cls='')=>'<span class="tag17 '+cls+'">'+esc(x)+(t?' · '+esc(t):'')+'</span>';
function act17(b){
  const v=d(),state=view17,kind=b.dataset.ui;
  switch(kind){
    case 'case17':case 'choice17':case 'filter17':case 'own17':case 'toggleSi17':{
      if(!state||!$('partial16'))break;
      if(kind==='filter17'){state.filter=b.dataset.filter;state.selected=null;state.own=false;state.pick=-1;}
      if(kind==='choice17'){
        if(ductile(v)){
          const row=refs17(v,state.way).find(p=>p.index===+b.dataset.pos);if(!row)break;
          if(state.way==='stream'){state.screen.path='stream';state.screen.model='';state.streamManual=true;state.filter='all';}
          else{state.screen.path=state.filter=row.special?'special':row.thin?'thin':'normal';}
          state.screen.agree=false;
        }
        state.selected=+b.dataset.pos;if(state.own||state.pick<0)state.pick=-1;state.own=false;}
      if(kind==='case17')state.pick=+b.dataset.i;
      if(kind==='own17'){state.way=state.draft?.method||methodOf(v);state.own=true;state.pick=state.hasPoint?-2:-1;}
      if(kind==='toggleSi17')state.si=!state.si;
      draw17();
      if(kind==='case17'||kind==='toggleSi17'){
        const button=kind==='case17'?$('active17').querySelector('.chips17 .on17'):$('active17').querySelector('[data-ui=toggleSi17]');
        button?.focus({preventScroll:true});break;
      }
      const el=kind==='filter17'?$('compare17'):$('active17');
      if(el){el.focus({preventScroll:true});el.scrollIntoView({block:'start'});}
      break;
    }
    case 'jump17':{
      const el=$(b.dataset.dest);if(el){el.focus({preventScroll:true});el.scrollIntoView({block:'start'});}break;
    }
    case 'adopt17':{
      const p=state?.current;if(!p||state.own||!isIron(v)||(p.special||p.thin)&&!state.screen.agree)break;
      const prev=activeDraft16(v)||v.finish?.recipe;
      if(prev&&rolesFor(v).some(k=>prev[k+'Name'])&&!confirm('Открыть выбранные материалы в форме? Для изменённых позиций потребуется проверить дозы и коэффициенты заново. Действующий баланс останется прежним до применения.'))break;
      const a=structuredClone(p.a);
      if(!state.si&&p.special){for(const k of rolesFor(v)){delete a[k+'Rec'];delete a[k+'Basis'];}}
      if(state.pick>=0&&state.rows[state.pick]?.t)for(const k of rolesFor(v))a[k+'Dose']=state.rows[state.pick].t[k+'Dose']||'';
      if(state.pick>=0&&state.rows[state.pick]?.t)a.trial15='Сравнение · '+state.rows[state.pick].title.toLowerCase()+' значения диапазонов';
      if(prev?.scale)a.scale=prev.scale;
      if(prev?.vessel)a.vessel=prev.vessel;
      dismiss();drafts16.set(book,{scope:scope16(v),data:a});openEstimate();$('estimate13').dataset.save16='yes';
      $('pairs15').querySelector('details')?.removeAttribute('open');break;
    }
    case 'raw17':dismiss();rateView16();$('setup16').dataset.back17=v.process;break;
    case 'way17':state.way=b.dataset.way;state.filter='all';state.selected=null;state.own=false;state.pick=-1;draw17();$('compare17').scrollIntoView({block:'start'});break;
    case 'expert17':{
      const isQuick=quick;
      const form=$('estimate13');
      if(form){form.dataset.save16='yes';cache16();}
      quick=!isQuick;layout();
      if(form){form.classList.toggle('isQuick17',quick);set('expert17',quick?'Замеры и журнал · профессиональный режим':'Вернуться в быстрый режим');}
      break;
    }
    default:return false;
  }
  return true;
}


function guideStep15(k){
  const v=d();
  if(k==='grade')return focusOn('gradePick');
  if(k==='mass')return focusOn('target');
  if(k==='wall')return focusOn('wallMm');
  if(k==='oven')return $('chooseHeat').click();
  if(k==='treat')return $('modifier')?.click();
  if(k==='catalog')return catalog();
  if(k==='raw'){const el=$('question3').querySelector('details');if(el?.querySelector('input')){el.open=true;focusOn(el.querySelector('input').id);}else catalog();return;}
  fullRun();
}
function pairs15(v,way){
  const fe=ductile(v);
  if(way==='custom')return [];
  const all=[];
  function pair(m,i,why){all.push({m,i,why});}
  if(way==='stream'){
    pair(fe?'Elmag 5500':'','Foundrisil 75',(fe?'Сфероидизация в ковше. ':'')+'Для инокуляции нужна фракция для ввода в струе. Ковшевые нормы здесь неприменимы.');
    if(fe)pair('Elmag 6000','Foundrisil 75','Сфероидизатор с 5,5–6,5 % магния. Сверьте серу, остаточный магний, фракцию и способ ввода.');
  }else if(fe){
    if(thin17(v))pair('Wanpu FeSiMg6RE2','Wanpu Ba-Si','Только для небольших тонкостенных отливок при низком содержании серы. Группа до 50 мм сама по себе этого не подтверждает. Для обеих серий есть ориентиры расхода.');
    pair('Elmag 6000','Ultraseed','Для ковшевой обработки высокопрочного чугуна инокулянтом с церием. Уточните серу, требования по магнию и обе нормы расхода.');
    pair('Elmag 5500','Foundrisil 75','Сфероидизатор с 5–6 % магния и инокулянт с барием. Проверьте содержание кремния и фракцию для ковша.');
    pair('Elmag 5500','SIBAR 7','Для ковша. Расход инокулянта указан для серии, Si нужно взять из сертификата вашей партии.');
    pair(mg16,in16,'Первичная обработка в специальном ковше с реакционной камерой. Только для сравнения этой стадии. Значения из расчёта усвоения Si не переносятся на весь процесс.');
  }else{
    pair('','Superseed 75','Инокулянт со стронцием для серого чугуна. Уточните дозу по технологии.');
    pair('','Foundrisil 75','Для контроля отбела при обычном содержании серы. Ориентир не переносится на чугун с S ниже 0,05 %.');
    pair('','Wanpu Ba-Si','Ковшевой инокулянт с барием. Учитывайте время переноса расплава, толщину и состав.');
    pair('','SIBAR 7','Для ковша. Проверьте фактический Si по партии.');
    pair('',ca16,'Графитизирующая обработка серого чугуна. Нужны сертификат и подтверждение условий ввода.');
  }
  return all;
}
function pairMenu15(v){
  const choices=refs17(v,$('ex-method').value);
  if(ductile(v))choices.sort((a,b)=>Number(a.special||a.thin)-Number(b.special||b.thin));

  html('pairs15',(ductile(v)?'<div class="direct18">'+navButton('book18','Справочник по способам обработки','quiet')+'<small>Расход, усвоение и условия применения</small></div>':'')+(choices.length?'<details '+(guided15.has(v)&&!v.estimate?'open':'')+'><summary>'+(ductile(v)?'Сравнить сочетания модификаторов':'Сравнить инокулянты')+'</summary>'+
    '<p>'+(ductile(v)?'Сфероидизатор помогает получить шаровидный графит. Инокулянт способствует образованию центров кристаллизации графита. ':'')+'Совместимость конкретных партий и условия применения должен проверить технолог.</p>'+
    choices.map(({m,i,why,index:n})=>'<div class="pair15"><div><b>'+esc([m,i].filter(Boolean).join(' + '))+'</b><small>'+esc(why)+'</small>'+assess16(v,{m,i})+'</div>'+navButton('pair15','Выбрать','','data-pair="'+n+'" aria-label="Выбрать '+esc([m,i].filter(Boolean).join(' и '))+'"')+'</div>').join('')+'</details>':'<p>Для индивидуального способа введите материалы по согласованной технологии.</p>'));
}
function selectPair15(n){
  const v=d(),way=$('ex-method').value,p=pairs15(v,way)[n];
  if(!p)return;
  if(!ductile(v)&&p.i==='Foundrisil 75'&&way==='ladle'&&!confirm('Сера в сером чугуне не ниже 0,05 % и требуется контроль отбела? Если условия не подтверждены, выберите другой вариант.'))return;
  if(ductile(v)&&way==='ladle'){
    const special=p.m===mg16,thin=p.m==='Wanpu FeSiMg6RE2';
    if((special||thin)&&!confirm(special?'У вас высокочистый чугун и ковш с реакционной камерой при 1 510 ± 10 °C? Нормы относятся только к первой стадии.':'Подтверждены небольшая тонкостенная отливка и низкая сера? Обе характеристики требуются для этой пары.'))return;
  }
  const changes=rolesFor(v).filter(k=>exEl(k,'Name').value!==p[k==='mg'?'m':'i']||exEl(k,'Pick').dataset.doc);
  if(changes.some(k=>exEl(k,'Name').value&&['Dose','Yield','Rec','Si'].some(t=>exEl(k,t).value))&&!confirm('При смене материала потребуется заново проверить состав, норму и коэффициенты изменённой позиции. Заменить её?'))return;
  if(changes.length&&$('link14').checked)toggleLink(false);
  for(const k of changes){
    const j=optionsFor(v,k,way).findIndex(x=>!x.doc&&x.name===p[k==='mg'?'m':'i']);
    if(j<0)throw Error('Проверьте доступность марки.');
    exEl(k,'Pick').value=String(j);showBrand(v,k,true);
  }
  $('pairs15').querySelector('details').open=false;invalidateBasis16(readEstimate());$('estimate13').dataset.save16='yes';
  invalidate15();previewEstimate();errPanel('');
  $('scenarios15').open=true;
  ($('source16').hidden?$('scenarios15'):$('source16')).scrollIntoView({block:'start'});
}
function missing15(v,a){
  let list=[];
  if(!a.scale)list.push(['scale','Шаг весов добавок','Укажите дискретность весов для модификаторов.']);
  for(const k of rolesFor(v)){
    const label=k==='mg'?'Сфероидизатор':'Инокулянт';
    if(!a[k+'Name'])list.push([k+(exEl(k,'Pick').value==='own'?'Name':'Pick'),label,'Выберите марку, чтобы увидеть состав и доступные справочные данные.']);
    else if(!a[k+'Si'])list.push([k+'Si',label+' · Si','Нужен кремний в добавке по анализу партии, в процентах.']);
    if(!a[k+'Dose'])list.push([k+'Dose',label+' · расход','Нужна норма на тонну до обработки. Проверьте доступные ориентиры в сравнении сценариев.']);
    if(!a[k+'Yield']&&(!a.equal14||k===rolesFor(v)[0]))list.push([k+'Yield',a.equal14?'Общий коэффициент':label+' · выход','Нужна доля навески, переходящая в металл. Уточните у технолога.']);
    if(!a.equal14&&!a[k+'Rec'])list.push([k+'Rec',label+' · усвоение Si','Нужна доля кремния добавки, остающаяся в металле. Общая проба двух добавок не разделяет их вклад.']);
  }
  html('missing15',list.length?'<details '+($('missing15').querySelector('details')?.open||guided15.has(v)?'open':'')+'><summary>Для точного расчёта обработки · '+list.length+'</summary>'+list.map(([id,t,h])=>'<div>'+navButton('focus15',t,'quiet','data-field="'+id+'"')+'<small>'+h+'</small></div>').join('')+'</details>':'');
}

// Проверяется предельный случай одной партии. Сравнение смеси остаётся за решателем.
function status15(l,i){
  const v=d();if(!plan()||!v.profile||l.exists)return '';
  const src=l.source==='stock'?book.lots[l.index]:l;
  const row=M.row(v.els.length,l.name,'1','',v.els.map(e=>l.values[e.id]||''));
  row.feed=src.feed||null;if(src.role)row.role=src.role;
  const rates=K.state(book,{...v,rows:[row]},row);
  const texts=[],buttons=[],gaps=[],absent=[],unclear=[],outside=[];
  let si=null;
  try{si=orderOf(v);}catch{}
  const single=v.process==='clean'&&!needWall(v)&&!pending(v)&&(!v.finish||si);
  for(const [j,e] of v.els.entries()){
    const key=e.id,coef=rates.lines[j].value,range=key==='Si'&&si?si:e;
    let q;
    try{q=M.chemistry(row.chem[j].value,key,key);}catch{absent.push(key);continue;}
    if(!rates.valid||!K.pct(coef)){gaps.push(key);continue;}
    if(!single)continue;
    const bound=(x,other)=>typeof x==='number'?x:String(x??'')===''?other:K.n(x);
    const min=bound(range.lo,0),max=bound(range.hi,100);
    if(!Number.isFinite(min)||!Number.isFinite(max)||min>max){absent.push(key);continue;}
    const a=q.lo*K.n(coef)/K.n(rates.y),b=q.hi*K.n(coef)/K.n(rates.y);
    if(a>max+1e-8||b<min-1e-8)outside.push(key+(a>max?' выше':' ниже'));
    else if(a<min-1e-8||b>max+1e-8)unclear.push(key);
  }
  if(outside.length)texts.push('Отдельно не подходит · '+outside.join(', ')+'. Проверьте в смеси.');
  if(unclear.length)texts.push('Диапазон выходит за пределы · '+unclear.join(', ')+'. Нужен анализ или смесь.');
  if(absent.length)texts.push('Нужен анализ · '+absent.join(', ')+'.');
  if(gaps.length)texts.push(rates.valid?'Уточните усвоение · '+gaps.join(', ')+'.':'Нужен выход в металл.');
  if(!texts.length)texts.push(single?'По составу явных отклонений нет. Запас и весы проверим в балансе.':pending(v)?'Для проверки Si задайте модификаторы.':'Оценим состав в общем балансе.');
  if(l.source!=='stock')for(const key of [...absent,...unclear,...outside.map(x=>x.split(' ')[0])]){
    const j=v.els.findIndex(e=>e.id===key);
    buttons.push(navButton('cardFix15','Уточнить '+key,'quiet','data-pos="'+i+'" data-col="'+j+'"'));
  }
  return '<div class="status15 '+(outside.length?'red':absent.length||unclear.length||gaps.length?'amber':'')+'" id="status15-'+i+'"><span>'+esc(texts.join(' '))+'</span>'+buttons.join('')+'</div>';
}
function openCell15(b){
  const el=$('cardVal-'+b.dataset.pos+'-'+b.dataset.col);
  if(!el)return;
  el.closest('details').open=true;focusOn(el.id);
}
let blends15=[];
function blendForm15(){
  const v=d();blends15=[];
  const saved=book.lots.filter(x=>x.demo===v.demo&&['base','return'].includes(x.role)&&K.n(x.stock)>0&&!v.rows.some(y=>fold(y.name)===fold(x.name)));
  panel('Разбавление по кремнию',
    '<div id="mix15"><p>Проверим, сколько сырья с меньшим содержанием кремния можно добавить. Подбор стремится сохранить как можно больше исходной шихты и учитывает остальные заданные элементы, запасы, угар и округление. Оценку массы подтвердите отдельно.</p>'+
    '<div id="warehouse15"></div>'+
    '<details '+(!saved.length?'open':'')+'><summary>Проверить свою партию</summary><div class="ranges15">'+
    field('mixName15','Название партии','','Уникальное название',true,'',70)+field('mixStock15','Запас, кг','','По наличию')+
    v.els.map((e,i)=>field('mixVal15-'+i,esc(M.names[e.id])+' · '+e.id+', %','','Анализ или диапазон',true,'',40)).join('')+
    '</div><p>Для своей партии применяется действующий порядок учёта потерь. После переноса сверьте коэффициенты. Цель подбора изменится на «Максимум имеющегося сырья».</p>'+
    navButton('probe15','Проверить смесь','primary')+'<div id="blend15" role="status"></div></details></div>');
  const cards=[];
  for(const l of saved){
    try{cards.push(blendCard15(l));}catch(e){cards.push('<p>'+esc(l.name)+' · '+esc(e.message)+'</p>');}
  }
  html('warehouse15',cards.length?'<h3>Доступные партии по отдельности</h3>'+cards.join(''):'<p>Других партий основного сырья или возврата на складе нет. Введите фактический анализ ниже.</p>');
}
function blendCard15(l){
  const v=d();
  for(const e of v.els)if(!l.values[e.id]?.trim())throw Error('Нужен анализ · '+e.id+'.');
  const t=W.dilute15(book,v,l),r=t.r,s=t.rawSi;
  const j=blends15.push(l)-1;
  return '<section class="blend15"><b>'+esc(l.name)+' · добавить '+massValue(t.piece.x)+'</b><p>'+
    r.used.filter(q=>q.x>1e-8).map(q=>esc(q.name)+' '+massValue(q.x)).join(' + ')+'</p><p>Si в печи '+M.range(s.from,s.to,5)+' % · '+(r.after&&!r.after.before?'после обработки ':'в печи ')+massValue(visibleNet15(r))+' ('+deltaText(W.deviation15(r))+').</p>'+
    navButton('blend15','Перенести смесь','','data-mix="'+j+'"')+'</section>';
}
function probe15(){
  const v=d(),read=k=>$(k).value.trim();
  try{
    const lot={name:read('mixName15'),stock:read('mixStock15'),demo:v.demo,price:'',feed:null,role:'base',values:Object.fromEntries(v.els.map((e,i)=>[e.id,read('mixVal15-'+i)]))};
    if(book.lots.some(x=>x.demo===v.demo&&fold(x.name)===fold(lot.name)))throw Error('Такая партия есть на складе. Проверьте её выше или уточните название новой партии.');
    if(!lot.name||!lot.stock)throw Error('Укажите название и доступный запас партии.');
    html('blend15',blendCard15(lot));
  }catch(e){set('blend15',e.message);}
  $('blend15').scrollIntoView({block:'center'});
}
function addBlend15(i){
  const v=d(),lot=blends15[i],a=W.dilute15(book,v,lot);
  const w=a.w;
  delete w.pick;
  dismiss();commitBasket({job:{blocked:[]}},w,[lot.name]);
  if(advice)focusOn('live');
  else if(result&&quick)overview();
}
$('workPanel').addEventListener('input',e=>{if(e.target.closest('#mix15'))html('blend15','');});

// Расход задан на тонну до обработки. Диапазон серии не становится допуском конкретной партии.
function bands15(v,k){
  const method=$('ex-method').value,sel=exEl(k,'Pick');
  if(!sel.value||sel.value==='own'||sel.dataset.doc||method!=='ladle')return null;
  const name=exEl(k,'Name').value;
  const match=matched16(v,exEl('mg','Name')?.value,exEl('in','Name')?.value,method)&&
    rolesFor(v).every(key=>!exEl(key,'Pick').dataset.doc&&exEl(key,'Pick').value!=='own');
  return rates17(v,k,name,method,match);
}
function invalidate15(){
  if(!$('scenarioBody15'))return;
  delete $('estimate13').dataset.trial;
  html('out15','');
}
function controls15(v){
  const a=readEstimate(),roles=rolesFor(v),box=$('scenarioBody15');
  const key=JSON.stringify([a.method,!!a.equal14,...roles.map(k=>[exEl(k,'Pick').value,a[k+'Name'],a[k+'Doc']])]);
  if(box.dataset.picks===key&&box.children.length)return;
  const previous={};
  if(box.dataset.picks){
    const [old,same,...picks]=JSON.parse(box.dataset.picks);
    roles.forEach((k,i)=>{
      const special=old==='ladle'&&picks[0]?.[1]===mg16&&picks[1]?.[1]===in16;
      const different=special&&(!matched16(v,a.mgName,a.inName,a.method)||a.mgDoc||a.inDoc||roles.some(x=>exEl(x,'Pick').value==='own'));
      if(!different&&old===a.method&&picks[i]&&JSON.stringify(picks[i])===JSON.stringify([exEl(k,'Pick').value,a[k+'Name'],a[k+'Doc']])){
        for(const e of box.querySelectorAll('input'))if(e.id.slice(5,7)===k&&(e.id.endsWith('Dose')||same===!!a.equal14))previous[e.id]=[e.value,e.dataset.cleared];
      }
    });
  }
  box.dataset.picks=key;
  const part=(key,title,unit,ref)=>{
    const hint=ref?'Справочно '+ref[0]+'–'+ref[1]+' '+unit+'. '+ref[2]:'Если поля пусты, используется значение из формы.';
    return '<section><b>'+esc(title)+'</b><div class="ends15">'+field('lo15-'+key,'От, '+unit,'','Из формы')+field('hi15-'+key,'До, '+unit,'','Из формы')+'</div><small>'+esc(hint)+'</small>'+
      (ref?navButton('ref15','Взять диапазон для сравнения','quiet','data-var="'+key+'"'):'')+'</section>';
  };
  html('scenarioBody15','<p>Доступные справочные интервалы подставлены для сравнения. Укажите свои границы или очистите оба поля, чтобы взять постоянное значение из формы. Выбор границ не подтверждает технологию.</p>'+
    '<div class="ranges15">'+roles.map(k=>part(k+'Dose',a[k+'Name']||(k==='mg'?'Сфероидизатор':'Инокулянт'),'кг/т',bands15(v,k))).join('')+'</div>'+
    '<details class="coef15"><summary>Диапазоны выхода и усвоения Si</summary><div class="ranges15">'+(a.equal14?part(roles[0]+'Yield','Общий коэффициент','%'):roles.map(k=>['Yield','Rec'].map(j=>part(k+j,(k==='mg'?'Сфероидизатор':'Инокулянт')+(j==='Rec'?' · усвоение Si':' · выход'),'%',j==='Rec'?recBand16(v,k):null)).join('')).join(''))+'</div></details>'+
    '<p>Сравниваются нижние, средние и верхние значения выбранных полей одновременно. Это три отдельных расчёта. Диапазон всех возможных исходов может быть шире.</p>'+navButton('run15','Сравнить три сценария','scenarioGo15'));
  for(const [id,[val,blank]] of Object.entries(previous))if($(id)){$(id).value=val;if(blank)$(id).dataset.cleared='1';}
  populate16(v);html('out15','');
}

// Проверяем, какие сведения по-прежнему применимы после ручной правки.
function changeBasis16(key){
  const k=key.slice(0,2),p=exEl(k,'Pick'),source=p.dataset.basis||'';
  if(source.startsWith('Справочно · Si из')&&key.endsWith('Yield'))return;
  if(source.startsWith('Справочно · Si 95')&&key.endsWith('Yield')){
    p.dataset.basis='Справочно · Si 95 %, только первая стадия Mg6RE1 и Si-Ba';
    return;
  }
  if(key.endsWith('Si')&&!source.startsWith('По замеру'))return;
  p.dataset.basis='';
}
function routeNotice16(v,a){
  if(!a)return '';
  const special=rolesFor(v).some(k=>a[k+'Basis']?.startsWith('Справочно · Si'));
  const wan=rolesFor(v).some(k=>a[k+'Name']==='Wanpu FeSiMg6RE2');
  const demo=matched16(v,a.mgName,a.inName,a.method);
  return (wan?'<p>FeSiMg6RE2 этой серии рассматривается только для небольших тонкостенных отливок с низким содержанием серы. Одной толщины для выбора недостаточно.</p>':'')+
    (demo?'<p>Mg6RE1 и Si-Ba · только первая стадия обработки в специальном ковше с реакционной камерой. '+(special?'Усвоение Si 95 % принято по опубликованному расчёту. ':'')+'Последующие стадии в расчёт не входят.</p>':'')+
    (a.equal14?'<p>Использовано допущение об одинаковом выходе и усвоении.</p>':'');
}


function trialList15(a=readEstimate(),partial=false){
  const v=d(),roles=rolesFor(v),vars=[];
  const keys=roles.map(k=>k+'Dose').concat(a.equal14?[roles[0]+'Yield']:roles.flatMap(k=>[k+'Yield',k+'Rec']));
  for(const key of keys){
    const l=(a['l16'+key]||'').trim(),h=(a['h16'+key]||'').trim();
    if(!l&&!h)continue;
    const upper=key.endsWith('Dose')?1000:100,lower=key.endsWith('Rec')?0:.000001;
    if(!K.pct(l,lower,upper)||!K.pct(h,lower,upper)||K.n(l)>=K.n(h))throw Error('Заполните обе границы диапазона. Верхняя должна быть больше нижней, в допустимых единицах.');
    vars.push({key,values:[l,K.dec((K.n(l)+K.n(h))/2),h]});
  }
  if(!vars.length)throw Error('Задайте хотя бы один диапазон или выберите доступный ориентир поставщика.');
  if(!roles.every(k=>a[k+'Name']))throw Error('Сначала выберите материалы для обработки.');
  return ['Нижние','Средние','Верхние'].map((title,i)=>{
    const t={...a},labels=[];
    for(const {key,values} of vars){
      const k=key.slice(0,2),j=key.slice(2);
      t[key]=values[i];
      labels.push((j==='Dose'?(k==='mg'?'Сфероидизатор':'Инокулянт'):a.equal14?'Общий коэффициент':(k==='mg'?'Сфероидизатор':'Инокулянт')+(j==='Yield'?' · выход':' · усвоение Si'))+' '+values[i]+(j==='Dose'?' кг/т':' %'));
    }
    if(a.equal14)for(const k of roles)t[k+'Yield']=t[k+'Rec']=t[roles[0]+'Yield'];
    const missing=roles.flatMap(k=>['Si','Dose','Yield','Rec'].filter(j=>!t[k+j]).map(j=>(k==='mg'?'сфероидизатор':'инокулянт')+' · '+({Si:'Si',Dose:'расход',Yield:'выход',Rec:'усвоение Si'})[j]));
    if(!t.scale)missing.unshift('шаг весов добавок');
    const base={title,labels,t,vars,missing};
    if(needWall(v))missing.unshift('толщину стенки отливки по чертежу');
    if(!K.pct(massGoal(v),.001,1e6))missing.unshift('массу заказа');
    if(missing.length||partial)return base;
    try{
      if(needWall(v)||!K.pct(massGoal(v),.001,1e6))throw Error('Уточните задание и стенку отливки.');
      return {...base,...W.variant15(v,t,massGoal(v),preSpec(v),book)};
    }catch(e){return {...base,error:e.message};}
  });
}
function compare15(scroll=true){
  try{
    const list=trialList15(),missing=list[0].missing;
    const note=missing.length?'Для баланса уточните '+missing.join(', ')+'. Сценарии используют кг/т до обработки. При неизвестном выходе показаны только возможные границы массы, без подстановки процентов.':
      list.some(x=>x.loaded)?'В вариантах с результатом учтены партии и заданный шаг весов. Отклонение от заказа согласуется отдельно.':selectedRows(d()).length?'Проверьте сообщения по каждому варианту.':'Пока проверены только добавки. После выбора сырья пересчитаем массу с учётом состава и шага шихтовых весов.';
    html('out15','<p>'+esc(note)+'</p><div class="trial15">'+list.map(({title,labels,z,error,r,t},i)=>{
      const msg=error?'<small class="bad15">'+esc(error)+'</small>':z?
        '<span>В печи <b>'+massValue(z.mass)+'</b></span><span>После обработки <strong>'+massValue(z.end)+'</strong></span><span>К заказу '+(z.before?'до обработки ':'')+deltaText(z.delta)+'</span>'+
        '<span>Нужно Si в печи '+M.range(z.lo,z.hi,5)+' %</span>'+(r?'<span>Шихта '+massValue(r.gross)+'</span>':''):bound16(t);
      return '<div><b>'+title+'</b>'+labels.map(t=>'<small>'+esc(t)+'</small>').join('')+msg+
        (!error?navButton('pick15',z?'В форму':'Перенести значения','','data-trial="'+i+'" aria-label="Перенести '+title.toLowerCase()+' значения"'):'')+'</div>';
    }).join('')+'</div>');
  }catch(e){set('out15',e.message);}
  if(scroll)$('out15').scrollIntoView({block:'center'});
}
function pickTrial15(n){
  const v=d(),x=trialList15()[n];
  if(!x||x.error)throw Error(x?.error||'Повторите сравнение.');
  for(const {key} of x.vars){
    $('ex-'+key).value=x.t[key];
    if(!key.endsWith('Dose'))changeBasis16(key);
    if(key==='inRec'&&recBand16(v,'in')&&K.n($('lo15-inRec').value)===70&&K.n($('hi15-inRec').value)===90){
      exEl('in','Pick').dataset.basis='Справочно · Si из силикокальция, диапазон для серого чугуна';
    }
  }
  if(x.t.equal14)syncLink();
  $('estimate13').dataset.trial='Сравнение · '+x.title.toLowerCase()+' значения диапазонов';
  $('scenarios15').open=false;previewEstimate();errPanel('');
  $('ex-result').scrollIntoView({block:'center'});
}

function act15(b){
  const v=d();
  switch(b.dataset.ui){
    case 'guide15':
      if(guided15.has(v))guided15.delete(v);else guided15.add(v);
      guide15(v,true);break;
    case 'step15':guideStep15(b.dataset.step);break;
    case 'takeCloser15':takeCloser15();break;
    case 'pair15':selectPair15(+b.dataset.pair);break;
    case 'focus15':focusOn('ex-'+b.dataset.field);break;
    case 'ref15':{
      const k=b.dataset.var,ref=k.endsWith('Rec')?recBand16(v,k.slice(0,2)):bands15(v,k.slice(0,2));
      if(!ref)return true;
      $('lo15-'+k).value=K.dec(ref[0]);$('hi15-'+k).value=K.dec(ref[1]);$('estimate13').dataset.save16='yes';auto16(v);break;
    }
    case 'run15':compare15();break;
    case 'pick15':pickTrial15(+b.dataset.trial);break;
    case 'cardFix15':openCell15(b);break;
    case 'dilute15':blendForm15();break;
    case 'probe15':probe15();break;
    case 'blend15':addBlend15(+b.dataset.mix);break;
    default:return false;
  }
  return true;
}

function needChem(v,z){
  if(!plan()||!isIron(v)||needWall(v)||!K.pct(massGoal(v),.001,1e6))return '';
  if(!z&&v.finish)try{z=result?.after||orderOf(v);}catch{return '';}
  if(!z&&pending(v))return '<div class="limit14">Для расчёта пределов Si до обработки укажите модификаторы.</div>';
  const lim=v.els.flatMap((e,j)=>{
    const si=e.id==='Si'&&z;
    const lo=si?z.lo:K.pct(e.lo)?K.n(e.lo):0,hi=si?z.hi:K.pct(e.hi)?K.n(e.hi):100;
    return lo>0||hi<100?[{id:e.id,j,lo,hi}]:[];
  });
  const values=arr=>arr.map(q=>{
    const a=Math.ceil((q.lo-1e-11)*1e6)/1e6,b=Math.floor((q.hi+1e-11)*1e6)/1e6;
    return '<span>'+esc(q.id)+' <b>'+(a>b?'нет интервала':a===0?'≤ '+f(b,6):b===100?'≥ '+f(a,6):M.range(a,b,6))+' %</b></span>';
  }).join('');
  const rows=selectedRows(v);
  let note='При смешении это пределы для расплава в целом. Для одного материала без остатка при усвоении по выходу они совпадают с требованиями к сырью.';
  if(rows.length===1&&v.process==='clean'){
    const rate=K.state(book,v,rows[0]);
    if(rate.valid&&lim.every(e=>K.pct(rate.lines[e.j]?.value))){
      const raw=lim.map(e=>{
        const t=K.n(rate.lines[e.j].value)/K.n(rate.y);
        return {id:e.id,lo:t?e.lo/t:e.lo?101:0,hi:t?Math.min(100,e.hi/t):100};
      });
      note='Для одной партии «'+esc(rows[0].name)+'» '+(values(raw)===values(lim)?'при текущих коэффициентах действуют те же пределы.':'при текущих коэффициентах<div class="bands14">'+values(raw)+'</div>');
    }else note='Для пересчёта на исходную партию уточните выход и усвоение элементов.';
  }
  return '<div class="limit14"><b>Нужно в печи до обработки</b><div class="bands14">'+values(lim)+'</div><small>'+note+'</small></div>';
}
function assayLinks(v,issue){
  const j=v.els.findIndex(e=>e.id===issue.id);
  if(j<0)return '';
  const rows=v.rows.flatMap((x,i)=>W.empty(x)?[]:[{x,i}]);
  return '<div class="coachButtons">'+rows.map(({x,i})=>navButton('fixAssay14','Уточнить анализ · '+issue.id+(rows.length>1?' · '+x.name:''),'primary','data-lot="'+i+'" data-col="'+j+'"')).join('')+'</div>';
}
function splitLoads(r){
  const z=r?.after;if(!z)return '';
  const total=z.lines.reduce((a,b)=>a+b.x,0);
  return '<div class="split14"><div>Присадки шихты <b>'+massSmall(W.metrics({r}).add)+'</b></div><div>Модификаторы <b>'+massSmall(total)+'</b></div></div>';
}
const changeFor14=new WeakMap();
function sensitivityText(r){
  const h=changeFor14.get(r)??.1;
  const step=100*r.loss/r.gross+h>=100&&100*r.loss/r.gross>=h?-h:h;
  try{
    const a=M.burnTrial(r,step);
    return 'При той же загрузке изменение общего угара с '+f(100*r.loss/r.gross,5)+' до '+f(a.burn,5)+' % даст '+massValue(a.end)+(a.after?' после обработки':' в печи')+' ('+deltaText(a.delta)+'). Только оценка массы, состав нужно проверить заново.';
  }catch(e){return 'При изменении общего угара на '+f(step,6)+' п. п. пересчёт массы ограничен. '+e.message;}
}
function varianceView(r){
  if(!r.gross)return '';
  return '<section class="variance14"><div><h3>Если угар изменится</h3>'+field('burnDelta14','Изменение ±, п. п.',K.dec(changeFor14.get(r)??.1),'Например, 0,1')+'</div><div id="swing14" aria-live="polite"></div><small>Изменяем общий угар шихты в процентных пунктах при той же загрузке.'+(r.after?' Навески модификаторов округляются заново.':'')+' Состав и пригодность нужно проверить отдельно.</small></section>';
}
function showVariance(r){
  const raw=$('burnDelta14').value.trim();
  if(!K.pct(raw,.000001,99.999999)){changeFor14.delete(r);return set('swing14','Укажите изменение больше 0 и меньше 100 процентных пунктов. Для отчёта используется 0,1 п. п.');}
  changeFor14.set(r,K.n(raw));
  const row=(a,b,c)=>'<div><span>'+a+'</span><b>'+b+'</b><span>'+c+'</span></div>';
  const items=[-K.n(raw),0,K.n(raw)].map(h=>{
    const burn=f(r.loss*100/r.gross+h,6)+' %';
    if(!h)return row(burn,massValue(r.after?.end??r.liquid),'Сейчас');
    try{const a=M.burnTrial(r,h);return row(burn,massValue(a.end),deltaText(a.delta));}
    catch(e){return '<div class="failed14"><span>'+burn+'</span><span>'+esc(e.message)+'</span></div>';}
  });
  html('swing14',row('Угар',r.after?'Готовый чугун':'В печи','Разница')+items.join(''));
}
$('workPanel').addEventListener('input',e=>{if(e.target.id==='burnDelta14'&&result){showVariance(result);annotate(result);}});

function compareBrands(v,k,method){
  if(method==='custom')return 'Сопоставьте назначение, фракцию и сертификат партии с технологией цеха.';
  if(k==='mg')return 'Для получения шаровидного графита в высокопрочном чугуне. У Elmag 5500 диапазон Mg составляет 5–6 %, у Elmag 6000 — 5,5–6,5 %. Интервалы перекрываются, сверьте партию. Диапазон Si одинаковый. По содержанию Mg в сплаве нельзя определить остаточный Mg в чугуне.';
  if(method==='stream')return 'Выбран ввод в струе. У Foundrisil 75 есть фракции для этого способа. Проверьте вашу партию. Ковшевые ориентиры здесь не применяются.';
  return (ductile(v)?'Для высокопрочного чугуна подходит Ultraseed с церием.':'Для серого чугуна подходит Superseed 75 со стронцием.')+' Foundrisil 75 с барием применяют для обоих видов чугуна. Wanpu Ba-Si подходит для ковша при длительном переносе металла. Учитывайте исходный состав и толщину стенки.';
}
function guidance14(v,k,x,method){
  if(!x||x.doc||method==='custom')return '';
  if(x.name==='Wanpu FeSiMg6RE2')return 'Ориентир для семейства FeSiMg Wanpu 10–16 кг/т. Это ориентир для серии. Дозу конкретного материала нужно подтвердить. Сверьте серу, температуру и способ обработки.';
  if(x.name==='SIBAR 7'&&method==='ladle')return 'Для серии SIBAR при обработке в ковше ориентир 1–3 кг/т. Проверьте сертификат, фракцию и условия ввода.';
  if(method==='ladle'&&(x.name===mg16||x.name===in16)){
    const paired=rolesFor(v).every(z=>exEl(z,'Pick')?.value!=='own'&&!exEl(z,'Pick')?.dataset.doc)&&matched16(v,exEl('mg','Name')?.value,exEl('in','Name')?.value,method);
    const bands=rates17(v,k,x.name,method,true);
    return paired?'Справочно '+bands[0]+'–'+bands[1]+' кг/т. '+bands[2]:'Справочный расход доступен только в сочетании Mg6RE1 и Si-Ba для первой стадии в ковше с реакционной камерой.';
  }
  if(k==='mg')return 'Дозу проверьте по сере в исходном чугуне, способу обработки и требованиям к остаточному Mg.';
  if(method!=='ladle')return 'Нужна норма именно для ввода в струе.';
  if(x.name==='Wanpu Ba-Si')return 'Ориентир Wanpu по серии инокулянтов для '+(ductile(v)?'ВЧ 4–8 кг/т (0,4–0,8 %)':'СЧ 2–5 кг/т (0,2–0,5 %)')+'. Уточните по составу расплава и стенке. Это не допуск конкретной партии.';
  if(x.name==='Foundrisil 75'&&!ductile(v))return 'Ориентир Elkem для СЧ против отбела при обычном содержании серы — 2–3 кг/т (0,2–0,3 %), иногда меньше. При S ниже 0,05 % этот ориентир не применяйте.';
  if(x.name==='Foundrisil 75')return 'Для ВЧ расход зависит от марки и стенки. Ориентир Elkem для серого чугуна здесь неприменим.';
  return 'Для этой марки в расчёте нет подтверждённого диапазона расхода. Укажите норму цеха.';
}
function scope14(v,k){
  return {grade:v.profile,variant:v.variant||'',furnace:(v.furnace||'').trim(),lining:book.lining.plan,process:v.process,
    method:$('ex-method').value,role:k,material:$('ex-'+k+'Name').value.trim(),cert:$('ex-'+k+'Pick').dataset.doc||''};
}
function sampleSet(v,k){
  const sc=scope14(v,k);
  if(!sc.material||!sc.furnace||needWall(v)||v.demo)return null;
  return M.shopMean(registry().observations,sc);
}
const exEl=(k,j)=>$('ex-'+k+j);
function statUI(v,k,auto=false){
  const el=$('history14-'+k),sc=scope14(v,k),avg=sampleSet(v,k),pick=exEl(k,'Pick');
  if(!el)return;
  el.hidden=!pick.value||v.demo;
  if(el.hidden)return;
  const lines=(avg?.rows||[]).map(x=>'<div class="logRow14"><span>'+esc(x.heat)+' · '+esc(x.y)+' / '+esc(x.rec)+' % · '+(x.source==='single'?'замер':'журнал')+'</span>'+navButton('removeObs14','Удалить','quiet','data-role="'+k+'" data-index="'+registry().observations.indexOf(x)+'"')+'</div>').join('');
  const available=!!sc.furnace&&!needWall(v)&&sc.material;
  const headline=avg?'По цеху · '+avg.n+' '+(avg.n===1?'наблюдение':'набл.')+' · выход '+avg.y+' % · усвоение Si '+avg.rec+' %':'Выход и усвоение по своим плавкам';
  const note=!sc.material?'Введите название материала.':!sc.furnace?'Для подбора статистики задайте название печи в задании.':needWall(v)?'Подтвердите толщину стенки в задании.':'';
  const button=(key,label,style)=>navButton(key,label,style,'data-role="'+k+'"');
  el.innerHTML='<details><summary>'+esc(headline)+'</summary>'+(available?
    '<p>'+esc([sc.grade,G.catalog.get(sc.grade)?.conditions?.[sc.variant],sc.furnace,'Футеровка '+liningNames[sc.lining].toLowerCase(),M.processes[sc.process],methods[sc.method],sc.material,sc.cert].filter(Boolean).join(' · '))+'</p>'+
    (avg?'<p>Среднее арифметическое по плавкам. Выход / усвоение Si, %.</p>'+lines+button('mean14','Подставить по цеху',''):'')+
    '<p>Запишите подтверждённые показатели одной добавки. Общая проба после двух материалов не показывает вклад каждого.</p>'+
    '<div class="obsGrid14">'+field('heat14-'+k,'№ плавки','','Из журнала',true,'',36)+sel('source14-'+k,'Какие есть данные',{'journal':'Известны проценты','single':'Раздельный замер'},'journal')+'</div>'+
    '<div class="obsGrid14" id="byPct14-'+k+'">'+field('yield14-'+k,'Выход, %','')+field('rec14-'+k,'Усвоение Si, %','')+'</div>'+
    '<div hidden id="byMass14-'+k+'"><p>Между замерами поступил только этот материал. Других потерь и поступлений нет. Укажите точный Si по анализу партии.</p><div class="obsGrid14">'+
    [['before','До, кг'],['after','После, кг'],['charge','Навеска, кг'],['initial','Si до, %'],['final','Si после, %'],['content','Si в добавке, %']].map(([id,t])=>field(id+'14-'+k,t,'')).join('')+'</div></div>'+
    button('addObs14','Записать наблюдение','')+'<small class="obsNote14" id="obsNote14-'+k+'" role="status"></small>':'<p>'+note+'</p>')+'</details>';
  if(auto&&avg&&!exEl(k,'Yield').value&&!exEl(k,'Rec').value&&!$('link14').checked)fillMean(v,k);
}
function fillMean(v,k){
  const avg=sampleSet(v,k);
  if(!avg)return;
  if($('link14').checked)toggleLink(false);
  invalidate15();exEl(k,'Yield').value=avg.y;exEl(k,'Rec').value=avg.rec;
  exEl(k,'Pick').dataset.basis='По цеху · '+avg.n+' '+(avg.n===1?'наблюдение':'набл.');
}
function editObservation(b){
  const v=d(),k=b.dataset.role,source=$('source14-'+k).value;
  const read=t=>$(t+'14-'+k).value.trim(),lib=clone(registry());
  lib.observations||=[];
  const msg='obsNote14-'+k;
  try{
    if(b.dataset.ui==='removeObs14'){
      if(!confirm('Удалить это наблюдение из справочника проекта?'))return;
      lib.observations.splice(+b.dataset.index,1);
    }else{
      const record={...scope14(v,k),heat:read('heat'),si:exEl(k,'Si').value.trim(),source,y:read('yield'),rec:read('rec')};
      if(!record.heat)throw Error('Укажите номер плавки.');
      if(source==='single'){
        const input=Object.fromEntries(['before','after','charge','initial','final','content'].map(t=>[t,read(t)]));
        if(!input.content||!input.before||!(K.n(input.before)>0))throw Error('Укажите массу металла до обработки и точный Si в добавке.');
        const m=K.measure(input);record.y=m.yield;record.rec=m.recovery;record.si=input.content;
      }
      if(!record.y||!record.rec)throw Error('Нужны и выход, и усвоение Si.');
      lib.observations.push(record);
    }
    const auto=exEl(k,'Pick').dataset.basis||(!exEl(k,'Yield').value&&!exEl(k,'Rec').value);
    const saved=writeRegistry(lib);
    if(auto&&!$('link14').checked){
      for(const j of ['Rec','Yield'])exEl(k,j).value='';
      exEl(k,'Pick').dataset.basis='';
    }
    statUI(v,k,true);$('history14-'+k).querySelector('details').open=true;
    set(msg,saved+(auto&&!$('link14').checked?'':' Текущие коэффициенты сохранены без изменений.'));
    $(msg).scrollIntoView({block:'center'});
    previewEstimate();
  }catch(e){set(msg,e.message);}
}
function syncLink(){
  const v=d(),on=$('link14').checked,k=rolesFor(v)[0],val=exEl(k,'Yield').value;
  for(const a of rolesFor(v))for(const j of ['Yield','Rec']){
    const e=exEl(a,j),hide=on&&(k!==a||j==='Rec');
    if(hide)e.value=val;
    e.parentNode.hidden=hide;
  }
  exEl(k,'Yield').parentNode.querySelector('span').textContent=on?'Выход и усвоение Si, %':'Выход, %';
  $('linkText14').hidden=!on;
}
function toggleLink(on,initial=false){
  const v=d(),c=$('link14');
  c.checked=on;
  for(const k of rolesFor(v)){
    const pick=exEl(k,'Pick');
    if(on){
      pick.dataset.was=initial?(activeDraft16(v)?.[k+'PriorBasis']||''):pick.dataset.basis||'';pick.dataset.basis='';
    }else if(pick.dataset.was!==undefined){
      pick.dataset.basis=pick.dataset.was;delete pick.dataset.was;
    }
    for(const j of ['Yield','Rec']){
      const e=exEl(k,j);
      if(on)e.dataset.individual=initial?(activeDraft16(v)?.[k+'Prior'+j]||''):e.value;
      else if(e.dataset.individual!==undefined){e.value=e.dataset.individual;delete e.dataset.individual;}
    }
  }
  if(on&&!initial&&new Set(rolesFor(v).flatMap(k=>['Yield','Rec'].map(j=>exEl(k,j).value)).filter(Boolean).map(K.n)).size>1)exEl(rolesFor(v)[0],'Yield').value='';
  syncLink();
  if(!on)for(const k of rolesFor(v))statUI(v,k,true);
}
function act14(b){
  const key=b.dataset.ui;
  if(key==='fixAssay14'){
    const id='lotVal-'+b.dataset.lot+'-'+b.dataset.col,el=$(id);
    if(el){el.closest('details').open=true;focusOn(id);el.select();}else focus('v-'+b.dataset.lot+'-'+b.dataset.col);
  }else if(key==='addObs14'||key==='removeObs14')editObservation(b);
  else if(key==='mean14'){fillMean(d(),b.dataset.role);previewEstimate();}
  else return false;
  return true;
}

const methods={ladle:'В ковше',stream:'Инокуляция в струе',custom:'Другой способ по карте'};
const basisOf=v=>v.basis||v.finish?.recipe.side||(v.finish?'after':'before');
const methodOf=v=>v.method||v.finish?.recipe.method||'ladle';
const pending=v=>v.mode==='plan'&&isIron(v)&&basisOf(v)==='after'&&!v.finish;
const massGoal=v=>v.finish?.goal??v.target;
const sideLabel=v=>basisOf(v)==='after'?'после обработки':'до обработки';
const selectedCard=v=>{
  if(v.demo||!isIron(v)||needWall(v)||!v.furnace||v!==ironSource())return null;
  const found=registry().routes.filter(x=>routeMatch(x)&&x.data.method);
  return found.length===1?found[0].data:null;
};
function recheckMass(w){
  if(!w.pick)return;
  try{if(K.use(M,book,w,false).ok){pickInputs.set(w,pickKey(w));return;}}catch{}
  delete w.pick;pickInputs.delete(w);
  toast('При выбранной массе расчёт не прошёл проверку. Возвращено исходное задание.');
}
const editingOrder=new WeakMap();
function setOrder(v,value,basis){
  const prev=v.finish||editingOrder.get(v);
  if(v.finish)editingOrder.set(v,v.finish);
  v.basis=basis;v.target=value;delete v.pick;delete v.finish;
  if(!prev)return;
  const recipe={...prev.recipe,side:basis};
  if(recipe.kind==='estimate')v.estimate=recipe;
  try{
    const z=M.planIron(recipe,v.profile,value,preSpec(v));
    v.target=K.dec(z.mass);v.finish={...prev,recipe,goal:value};editingOrder.delete(v);
  }catch{ /* Пока масса неполная, не выдаём старый расчёт. */ }
}
function runBalance(v,advise){
  if(v.mode==='plan')return K.use(M,book,v,advise);
  const w=clone(v);
  for(const row of w.rows)if(W.empty(row)&&!row.min&&!row.yield&&!row.burn&&!row.chem.some(q=>q.recovery))row.stock='0';
  let si;
  // Для пробы связанной плавки расчётный интервал меняется вместе с измеренной массой.
  if(linked()&&book.plan.finish&&K.pct(w.base,.001,1e6)){
    const z=orderOf(book.plan),here=M.ironAt(z,K.n(w.base));
    si=w.els.find(q=>q.id==='Si');
    if(!si)throw Error('В связанном задании требуется кремний Si. Верните его в состав.');
    if(si){si.lo=String(Math.ceil((here.lo-1e-11)*1e6)/1e6);si.hi=String(Math.floor((here.hi+1e-11)*1e6)/1e6);}
  }
  const r=K.use(M,book,w,advise);
  if(r.ok&&si){
    const next=M.ironAt(orderOf(book.plan),r.liquid),x=r.analysis.find(q=>q.id==='Si');
    if(x.from<next.lo-1e-8||x.to>next.hi+1e-8)throw Error('После доводки меняются навески модификаторов. Проверьте Si по новой пробе.');
    r.beforeSi=[next.lo,next.hi];
  }
  return r;
}
let groupExpanded=false,extrasExpanded=false,wantRun=false;
$('workPanel').addEventListener('cancel',()=>{cache16();wantRun=false;});
function syncLinkedSilicon(v){
  const j=v.els.findIndex(e=>e.id==='Si'),lo=$('e-'+j+'-lo'),hi=$('e-'+j+'-hi');
  if(!lo||!hi)return;
  const use=v.mode==='trim'&&linked()&&book.plan.finish;
  if(!use){
    if(lo.dataset.auto13){lo.value=v.els[j].lo;hi.value=v.els[j].hi;lo.readOnly=hi.readOnly=false;delete lo.dataset.auto13;}
    $('explainSi13')?.remove();return;
  }
  lo.readOnly=hi.readOnly=true;lo.dataset.auto13='yes';
  if(!$('explainSi13'))$('targets').insertAdjacentHTML('afterend','<p class="hint" id="explainSi13"></p>');
  let note='Для Si показаны пределы до обработки. Укажите измеренную массу расплава.';
  lo.value=hi.value='';
  if(K.pct(v.base,.001,1e6))try{
    const z=M.ironAt(orderOf(book.plan),K.n(v.base));
    lo.value=f(Math.ceil((z.lo-1e-11)*1e6)/1e6,6);hi.value=f(Math.floor((z.hi+1e-11)*1e6)/1e6,6);
    note='Пределы Si до обработки учитывают модификаторы. Для готового чугуна задано '+M.range(z.low,z.high,5)+' %. Изменить заказ можно на вкладке «До плавки».';
  }catch(e){note=e.message;}
  set('explainSi13',note);
}
function paintOrder(){
  const v=d(),first=plan()&&quick&&stage===1,iron=isIron(v),el=$('target'),root=$('tool');
  root.classList.toggle('fastStart',first);
  root.classList.toggle('showGroup',groupExpanded);
  root.classList.toggle('showExtras',extrasExpanded);
  root.classList.toggle('wallMissing',first&&needWall(v)&&!v.wallMm);
  if(el){
    el.readOnly=false;
    if(iron){
      el.parentNode.querySelector('span').textContent='Масса заказа, кг';
      el.setAttribute('aria-label','Масса заказа '+sideLabel(v)+', кг');
      el.placeholder=basisOf(v)==='after'?'Готовый чугун':'В печи';
      if(!$('basisBar'))el.parentNode.insertAdjacentHTML('afterend','<div id="basisBar" role="group" aria-label="Когда нужна эта масса">'+navButton('basisBefore','До обработки')+navButton('basisAfter','После обработки')+'</div>');
      for(const b of $('basisBar').children)b.setAttribute('aria-pressed',String(basisOf(v)==='after'?b.dataset.ui==='basisAfter':b.dataset.ui==='basisBefore'));
      if(pending(v)&&K.pct(massGoal(v),.001,1e6))el.removeAttribute('aria-invalid');
    }else $('basisBar')?.remove();
  }
  if(!$('quickRun'))$('question3').insertAdjacentHTML('afterend','<div id="quickRun"></div>');
  show('quickRun',first);
  syncLinkedSilicon(v);
  guide15(v,first);launch31(v);
  if(!first){$('need14')?.remove();$('heatKey')?.remove();$('bandSwitch')?.remove();return;}
  show('moveStep',false);
  if(!$('heatKey'))$('params').insertAdjacentHTML('beforeend','<div id="heatKey"><span>Индукционная печь</span><button data-ui="equipment" id="chooseHeat"></button></div>');
  const heat=[v.furnace,v.cap?v.cap+' кг':'',v.step?'шаг '+v.step+' кг':''].filter(Boolean);
  set('chooseHeat',heat.join(' · ')||'Указать печь и весы');
  if($('wallMm')){
    if(!$('bandSwitch'))$('wallMm').parentNode.insertAdjacentHTML('afterend','<div id="bandSwitch"></div>');
    html('bandSwitch',v.wallMm?'':navButton('expandBand',groupExpanded?'Вернуться к толщине':'Диапазон толщины по чертежу','quiet'));
    if(!v.wallMm&&!groupExpanded)$('coach').hidden=true;
    if(!v.wallMm&&needWall(v))$('bandSwitch').insertAdjacentHTML('beforeend',navButton(can20(v)?'open20':'info16','Толщина неизвестна','quiet','id="unknown16"'));
  }
  $('need14')?.remove();
  const spec14=needChem(v);
  if(spec14)$('question3').insertAdjacentHTML('afterbegin','<div id="need14">'+spec14+'</div>');
  const ready=selectedRows(v).length>0,card=iron?selectedCard(v):null;
  if(iron)show('ironPath',false);
  const mod=v.finish?.recipe,pre=mod?.kind==='estimate';
  const txt=mod?(pre?'Изменить модификаторы':'Карта '+mod.card):card?'Карта '+card.card+' · проверить':'Модификаторы';
  const btn=iron?navButton(mod&&!pre||!mod&&card?'ironPlan':'openEstimate',txt,'modKey','id="modifier"'):'';
  html('quickRun','<div class="runLine">'+btn+navButton('fullRun',can20(v)?'Рассчитать по своим материалам':'Рассчитать всю плавку',can20(v)?'quiet':'primary','id="fullRun"')+'</div>'+
    '<div class="runLinks">'+(iron?navButton('ironPlan','Техкарта цеха','quiet','id="shopLink"'):'')+navButton('toggleExtras',extrasExpanded?'Скрыть параметры':'Другие параметры','quiet','aria-expanded="'+extrasExpanded+'"')+
    (result?navButton('compare','Сравнить варианты','quiet'):'')+'</div>');
  if(iron&&mod&&pre)$('quickRun').insertAdjacentHTML('beforeend','<small class="caution13">Предварительная оценка без проверки по техкарте.</small>');
  root.classList.toggle('cleanStart',!ready&&!result&&!advice&&!v.demo&&!v.wallMm&&!extrasExpanded&&!v.target&&v.process==='clean');
  if(v.finish&&v.finish.recipe.kind==='estimate'&&v.estimate&&JSON.stringify(v.estimate)!==JSON.stringify(v.finish.recipe))$('quickRun').insertAdjacentHTML('beforeend','<p class="caution13">Есть правки в черновике. Для их учёта нажмите «Изменить модификаторы» и примените расчёт.</p>');
  if(iron&&pending(v)&&!ready&&!needWall(v)&&v.target&&problem==='modifier')html('live','<p>Начните с модификаторов. До выбора сырья увидите, сколько кремния допустимо в печи.</p>');
  if(iron&&pending(v)&&ready&&!needWall(v)&&problem==='modifier')html('live','<p>Укажите нормы обработки для расчёта массы в печи.</p>');
  if(v.finish&&result?.after)set('orderName','Задание · '+massValue(result.after.end)+' после обработки');
  if(iron&&pending(v)&&!v.target)$('target').removeAttribute('aria-invalid');
}
function focusOn(id){
  const el=$(id);if(!el)return;
  el.scrollIntoView({block:'center'});el.focus({preventScroll:true});
}
function fullRun(){
  const v=d();wantRun=false;
  if(can20(v)&&!selectedRows(v).length&&!v.finish&&!v.estimate&&!activeDraft16(v)&&!v.wallMm&&needWall(v)&&K.pct(massGoal(v),.001,1e6))return open20();
  if(!v.profile&&!v.els.some(e=>e.lo||e.hi)){toast('Выберите марку или задайте свой состав в других параметрах.');return focusOn('gradePick');}
  if(!K.pct(massGoal(v),.001,1e6)){toast('Укажите массу заказа в килограммах.');return focusOn('target');}
  if(needWall(v)){if(quick){report16();return;}toast('Для полного расчёта нужна стенка по чертежу.');return focusOn('wallMm');}
  if(v.process==='heel'&&!K.pct(v.base,.001,1e6)){toast('Укажите массу жидкого остатка.');return focusOn('base');}
  if(pending(v)){
    wantRun=true;
    return selectedCard(v)&&!v.estimate?treatOpen('plan'):openEstimate();
  }
  if(!selectedRows(v).length){wantRun=true;return catalog();}
  if(advice){wantRun=true;focusOn('live');$('live').querySelector('button')?.focus({preventScroll:true});return;}
  if(result){document.dispatchEvent(new Event('charge:calculated'));return overview();}
  if(!$('coach').hidden)return focusOn('coach');
  if(problem&&$(problem)?.offsetWidth)return focusOn(problem);
  focusOn('live');
}
function continueRun(){
  if(!wantRun||!quick||stage!==1||!plan()||$('workPanel').open)return;
  if(result||advice||pending(d())||!selectedRows(d()).length)fullRun();
}
function overview(){
  const v=d(),r=result;if(!r||!plan())return;
  const z=r.after,iron=isIron(v),goal=K.n(massGoal(v)),net=z?z.end:r.liquid,delta=z?z.delta:r.liquid-goal;
  const mods=z?.lines||[],input=mods.reduce((s,m)=>s+m.x,0),lost=input-(z?.gain||0);
  const tile=(name,val)=>'<div><span>'+esc(name)+'</span><b>'+esc(val)+'</b></div>';
  const line=(name,val)=>'<div class="statRow"><span>'+esc(name)+'</span><b>'+esc(val)+'</b></div>';
  const flag=z?.spec.estimate?'Предварительно · без проверки доз, сертификатов и допуска карты':z?'План по карте '+z.spec.ref+' · проверить по пробе':'План до обработки';
  const title=iron&&z?'После обработки':'Расплав в печи';
  const interval=x=>M.range(x.from,x.to,5)+' %';
  const sample=iron&&linked()?resultFor(book.trim):null;
  const fresh=iron&&activeTreatment();
  const checked=fresh?.r;
  panel('Баланс плавки · '+(v.profile||v.grade||'Свой состав'),
    '<article id="totalHeat"><p class="badge13">'+esc(v.demo?'Учебный расчёт · '+flag:flag)+'</p>'+
    '<div class="net13"><div><span>'+title+'</span><strong>'+massValue(net)+'</strong></div><div>Заказ '+(iron?sideLabel(v)+' ':'')+massValue(goal)+'<b>Отклонение '+(z?.before?'до обработки ':'')+deltaText(Math.abs(delta)<1e-9?0:delta)+'</b></div></div>'+
    (plan()&&r.used.some(a=>a.x>1e-10)?navButton('pro22','Рассчитать плавку','primary','id="overview22"'):'')+(r.used.some(a=>a.x>1e-10)?navButton('fixedJob21','Проверить фиксированные навески','quiet','id="fixedOverview21"'):'')+betterPanel15(r)+summary15(r)+
    (z?'':'<div class="tiles13">'+tile('Шихта',massValue(r.gross))+
    (r.base?tile('Остаток',massValue(r.base)):'')+tile('Потери шихты',massSmall(r.loss))+tile('В печи',massValue(r.liquid))+(z?tile('Прирост',massSmall(z.gain)):'')+'</div>')+
    '<div class="balance13"><section><h3>Загрузка</h3>'+r.used.filter(x=>x.x>1e-9).map(x=>line(x.name,massSmall(x.x))).join('')+
    (z?'<h3>Модификаторы</h3>'+mods.map(t=>line(t.label,massSmall(t.x))).join('')+'<h3>Потери</h3>'+line('Шихта',massSmall(r.loss))+line('Модификаторы',massSmall(Math.max(0,lost)))+line('Всего потерь',massSmall(Math.max(0,lost+r.loss))):'')+
    '</section><section><h3>Прогноз в печи</h3>'+r.analysis.map(x=>line(x.id+' · '+(M.names[x.id]||''),interval(x))).join('')+
    (z?'<h3>После обработки</h3>'+line('Кремний Si',interval(z))+line('Пределы Si',M.range(z.low,z.high,5)+' %')+'<p>Остальные элементы '+(ductile(v)?'и остаточный магний Mg ':'')+'проверить по пробе.</p>':'')+'</section></div>'+
    (z?.spec.trial?'<p class="origin14">'+esc(z.spec.trial)+'</p>':'')+
    (mods.some(x=>x.basis)?'<p class="origin14">'+mods.filter(x=>x.basis).map(x=>esc(x.label+' · '+x.basis)).join('<br>')+'</p>':'')+varianceView(r)+
    (checked?'<p><b>Расчёт по пробе '+esc(checked.sample)+'</b> · после обработки '+massValue(checked.end)+' · Si '+f(checked.siFinal,5)+' %. Подробности в итоговом листе.</p>':
     sample?'<p><b>'+(sample.gross>1e-9?'По пробе рассчитана доводка · '+massSmall(sample.gross)+'. После неё нужна свежая проба.':'По проверенным элементам доводка не требуется.')+'</b></p>':
     z?'<p>Навески ориентировочные. Доводку проверим по анализу пробы.</p>':'')+
    (warnings(r)?'<p>'+esc(warnings(r))+'</p>':'')+'</article><div class="stockBar stick">'+
    navButton('runWeigh','К навескам','primary')+(iron?navButton('ironSheet','Лист и печать')+navButton('sample13','Ввести пробу','quiet'):'')+
    navButton('close','К заданию','quiet')+'</div>');
  if($('burnDelta14'))showVariance(r);
}

// Справочные карточки марок. Нормы, фракцию и коэффициенты они не устанавливают.
function optionsFor(v,k,way){
  const list=[];
  const add=(name,si,note)=>list.push({name,si,note});
  if(way!=='custom'){
    if(k==='mg'&&ductile(v)){
      add('Elmag 6000','44–48','Mg 5,5–6,5 % · сфероидизатор для ВЧ, ввод в ковше');
      add('Elmag 5500','44–48','Mg 5–6 % · сфероидизатор для ВЧ, ввод в ковше');
      if(way==='ladle')add(mg16,'35–45','Проверить условия первичной обработки и сертификат партии');
      if(way==='ladle'&&(thin17(v)))add('Wanpu FeSiMg6RE2','38–44','Mg 5–7 % · небольшие тонкостенные отливки при низком содержании серы. Подтвердите применимость');
    }
    if(k==='in'){
      if(way==='ladle'&&ductile(v))add('Ultraseed','70–76','Для высокопрочного чугуна · с церием');
      if(way==='ladle'&&!ductile(v))add('Superseed 75','73–78','Для серого чугуна · со стронцием');
      add('Foundrisil 75','73–78','Для серого и высокопрочного чугуна · проверьте фракцию для '+(way==='stream'?'струи':'ковша'));
      if(way==='ladle')add('Wanpu Ba-Si','65–72','С барием · для обработки в ковше, в том числе при длительном переносе металла');
      if(way==='ladle')add('SIBAR 7','','Ковш · введите Si из сертификата партии');
      if(way==='ladle'&&ductile(v))add(in16,'65–70','Ковш · первичная инокуляция. Проверьте партию');
      if(way==='ladle'&&!ductile(v))add(ca16,'','Ковш · для серого чугуна. Требуется анализ Si');
    }
  }
  for(const p of registry().products.filter(p=>p.type===k))list.push({name:p.data[k+'Name'],si:p.data[k+'Si'],doc:p.data[k+'Cert'],note:'Сертификат '+p.data[k+'Cert']+' · применимость по карте цеха'});
  return list;
}
const rolesFor=v=>ductile(v)?['mg','in']:['in'];
const estimateWarning='Предварительно. Расчёт массы и кремния без допуска доз, проверки серы, температуры и остаточного магния. Для производства нужны техкарта, сертификаты и проба.';
function orderLine(v){
  const ok=K.pct(massGoal(v),.001,1e6);
  return '<div class="order13"><span>Заказ '+sideLabel(v)+'</span><b>'+esc(ok?massValue(K.n(massGoal(v))):'Укажите массу')+'</b>'+navButton('editGoal','Изменить','quiet')+'</div>';
}
function openEstimate(){
  const v=d();if(!isIron(v)||!plan())return;
  const a=activeDraft16(v)||{},way=a.method||methodOf(v);
  if($('workPanel').open)dismiss();
  const block=k=>'<section class="ep13"><div class="brand13"><h3>'+(k==='mg'?'Сфероидизатор':'Инокулянт')+'</h3><select id="ex-'+k+'Pick" aria-label="'+(k==='mg'?'Выбрать сфероидизатор':'Выбрать инокулянт')+'"></select></div>'+
    '<small id="ex-'+k+'Note"></small><details class="why14"><summary>Почему эти марки</summary><p id="compare14-'+k+'"></p></details><div id="rate14-'+k+'" class="rate14"></div><div class="xMass">'+field('ex-'+k+'Name','Свой материал',a[k+'Name']||'','Название',true,'full',80)+
    [['Si','Кремний Si, %','Число или диапазон'],['Dose','Норма, кг/т','По технологии'],['Yield','Выход, %','В металл'],['Rec','Усвоение Si, %','По плавкам']].map(([j,t,h])=>field('ex-'+k+j,t,a[k+j]||'',h,j==='Si')).join('')+'</div>'+control16(k)+'<div class="history14" id="history14-'+k+'"></div></section>';
  panel('Модификаторы · '+v.profile,
    '<div id="estimate13" class="'+(quick?'isQuick17':'')+'">'+orderLine(v)+'<div class="tab13"><b>Предварительный расчёт</b>'+navButton('toCard','По техкарте цеха')+'</div>'+
    '<p class="warn13">'+esc(estimateWarning)+'</p><div class="epGrid">'+sel('ex-method','Способ обработки',methods,way)+field('ex-scale','Шаг весов добавок, кг',a.scale||registry().steps.scale||v.step,'Укажите шаг')+
    field('ex-vessel','Предел в ковше, кг',a.vessel||'','Если известен')+'</div><p id="ex-why"></p><div id="pairs15"></div>'+
    '<div id="source16" hidden></div><details id="scenarios15"><summary>Сравнить три сценария</summary><div id="scenarioBody15"></div><div id="out15" role="status"></div></details>'+
    '<div class="linkBox14"><label><input type="checkbox" id="link14"><span>'+(ductile(v)?'Один коэффициент для двух материалов и кремния':'Принять усвоение Si равным выходу')+'</span></label><small id="linkText14" hidden>Упрощённая оценка. Введите общий процент выхода и усвоения Si. Для раздельных значений снимите отметку.</small></div>'+
    '<div class="expertLine17">'+navButton('expert17',quick?'Замеры и журнал · профессиональный режим':'Вернуться в быстрый режим','quiet','id="expert17"')+'</div>'+
    rolesFor(v).map(block).join('')+
    '<details class="help13"><summary>Как понимать нормы и границы состава</summary><p>Расход каждого материала дан на тонну металла до обработки. Выход показывает, какая часть навески перейдёт в металл. Усвоение Si относится к кремнию в добавке. Эти величины задаёт цех. При изменении марки их нужно ввести заново.</p><p>Справочные интервалы описывают марку. Проверяем обе границы. Если известен точный анализ, впишите его вместо диапазона. Список отобран по виду чугуна и способу обработки. Перед применением проверьте фракцию, сертификат и карту.</p></details>'+
    '<div id="missing15"></div><div id="ex-result" role="status"></div></div><div class="stockBar stick">'+navButton('useEstimate','Рассчитать всю плавку','primary')+navButton('preview16','Ориентировочная плавка')+navButton('keepEstimate','Сохранить ввод','quiet')+navButton('close','Закрыть','quiet')+'</div>');
  $('scenarioBody15')._open16=a;
  syncBrands(v,a);
  if(a.equal14==='yes')toggleLink(true,true);
  $('estimate13').dataset.trial=a.trial15||'';
  previewEstimate();
  auto16(v,Object.keys(a).some(k=>/^[lh]16/.test(k)));
}
function syncBrands(v,a){
  pairMenu15(v);
  const way=$('ex-method').value;
  set('ex-why',(way==='custom'?'Выберите материал цеха или введите свой. ':way==='stream'&&ductile(v)?'Сфероидизатор в ковше, инокулянт в струе. ':'')+'Нормы на тонну до обработки. Проверьте фракцию по технологии.');
  for(const k of rolesFor(v)){
    const xs=optionsFor(v,k,way),el=$('ex-'+k+'Pick');
    el.innerHTML='<option value="">Выбрать марку</option>'+xs.map((x,i)=>'<option value="'+i+'">'+esc(x.name+(x.doc?' · '+x.doc:''))+'</option>').join('')+'<option value="own">Свой материал</option>';
    const idx=xs.findIndex(x=>x.name===a[k+'Name']&&(x.doc||'')===(a[k+'Doc']||''));
    el.value=idx>=0?String(idx):a[k+'Name']?'own':'';
    el.dataset.basis=/^(По цеху|Справочно · Si|По замеру)/.test(a[k+'Basis']||'')?a[k+'Basis']:'';
    showBrand(v,k,false);
    statUI(v,k,true);
  }
}
function showBrand(v,k,reset){
  const get=key=>$('ex-'+k+key),idx=get('Pick').value,x=optionsFor(v,k,$('ex-method').value)[idx];
  get('Name').parentNode.hidden=idx!=='own';
  if(reset){
    get('Name').value=x?.name||'';get('Si').value=x?.si||'';
    for(const key of ['Dose','Rec','Yield'])get(key).value='';
  }
  get('Pick').dataset.doc=x?.doc||'';
  set('compare14-'+k,compareBrands(v,k,$('ex-method').value));
  set('rate14-'+k,guidance14(v,k,x,$('ex-method').value));
  if(reset){resetMeasure16(k);get('Pick').dataset.basis='';statUI(v,k,true);}
  get('Note').textContent=x?(x.doc?'По партии':'Справочно')+(x.si?' · Si '+x.si+' %':'')+' · '+x.note:idx==='own'?'Введите название и анализ партии.':'Выберите марку или свой материал.';
}
function readEstimate(){
  const v=d(),a={kind:'estimate',side:basisOf(v),furnace:v.furnace||'',lining:book.lining.plan};
  if($('estimate13').dataset.trial)a.trial15=$('estimate13').dataset.trial;
  if($('link14').checked)a.equal14='yes';
  for(const e of $('estimate13').querySelectorAll('input[id^="ex-"],select[id^="ex-"]'))if(!e.id.endsWith('Pick'))a[e.id.slice(3)]=e.value.trim();
  for(const k of rolesFor(v)){
    const sel=$('ex-'+k+'Pick'),x=optionsFor(v,k,a.method)[sel.value];
    if(a.equal14){
      a[k+'Basis']='Допущение · единый выход и усвоение Si';
      for(const j of ['Yield','Rec'])if(exEl(k,j).dataset.individual)a[k+'Prior'+j]=exEl(k,j).dataset.individual;
      if(sel.dataset.was)a[k+'PriorBasis']=sel.dataset.was;
    }
    else if(sel.dataset.basis)a[k+'Basis']=sel.dataset.basis;
    a[k+'Doc']=sel.dataset.doc||'';
    a[k+'Source']=!x||x.si!==a[k+'Si']?'Ввод вручную':x.doc?'По сертификату':'Справочный интервал';
  }
  return rangesTo16(a);
}
function previewEstimate(){
  if(!$('estimate13'))return;
  const v=d(),a=readEstimate();html('ex-result','');
  for(const k of rolesFor(v))lastProbe16(v,k);
  for(const k of rolesFor(v)){
    const x=optionsFor(v,k,a.method)[exEl(k,'Pick').value];
    set('rate14-'+k,guidance14(v,k,x,a.method));
  }
  controls15(v);specialView16(v,a);missing15(v,a);auto16(v);
  if(needWall(v))return set('ex-result','Без стенки можно сравнить все группы. Для точного подбора укажите толщину по чертежу.');
  if(!K.pct(massGoal(v),.001,1e6))return set('ex-result','Укажите массу заказа. Можно сохранить ввод и вернуться к расчёту позже.');
  const roles=rolesFor(v);
  if(roles.some(k=>!a[k+'Name']))return set('ex-result',ductile(v)?'Выберите сфероидизатор и инокулянт.':'Выберите инокулянт.');
  const left=roles.flatMap(k=>['Si','Dose','Yield','Rec'].filter(t=>!a[k+t]&&(!a.equal14||t!=='Rec'&&(t!=='Yield'||k===roles[0])))).length+Number(!a.scale);
  if(left)return set('ex-result','Осталось заполнить числовых полей — '+left+'. Расход указывайте на тонну до обработки.');
  try{
    const z=M.planIron(a,v.profile,massGoal(v),preSpec(v));
    html('ex-result',(a.trial15?'<p class="origin14">'+esc(a.trial15)+'</p>':'')+'<b>До обработки '+massValue(z.mass)+' · после '+massValue(z.end)+'</b><p>Кремний в печи '+M.range(z.lo,z.hi,5)+' %. С добавками перейдёт '+M.range(z.siMin,z.siGain,5)+' кг кремния.</p>'+needChem(v,z));
  }catch(e){set('ex-result',e.message);}
}
$('workPanel').addEventListener('input',e=>{
  if(!e.target.closest('#estimate13'))return;
  const v=d(),id=e.target.id;
  if(/^(lo|hi)15-/.test(id)){
    e.target.dataset.cleared='1';$('estimate13').dataset.save16='yes';auto16(v);return;
  }
  if(id==='link14'||id.startsWith('ex-'))invalidate15();
  if(id==='link14'){toggleLink(e.target.checked);invalidateBasis16(readEstimate());previewEstimate();return;}
  if(id.startsWith('source14-')){
    const k=id.slice(-2);show('byMass14-'+k,e.target.value==='single');show('byPct14-'+k,e.target.value!=='single');return;
  }
  if(!id.startsWith('ex-'))return;
  const prevBrand=id.endsWith('Pick')&&exEl(id.slice(3,5),'Name').value;
  if((id==='ex-method'||prevBrand)&&$('link14').checked)toggleLink(false);
  if(id.endsWith('Yield')||id.endsWith('Rec')){changeBasis16(id.slice(3));syncLink();}
  if(id.endsWith('Name')){
    const k=id.slice(3,5);resetMeasure16(k);
    if(exEl(k,'Pick').dataset.basis){
      exEl(k,'Pick').dataset.basis='';for(const j of ['Yield','Rec'])exEl(k,j).value='';
    }
    statUI(v,k,true);
  }
  if(id==='ex-method'){
    for(const k of rolesFor(v))for(const j of ['Name','Si','Dose','Yield','Rec'])$('ex-'+k+j).value='';
    for(const k of rolesFor(v))resetMeasure16(k);
    syncBrands(v,{});
  }
  if(id.endsWith('Pick')){
    const k=id.slice(3,5),prior=$('link14').checked?exEl(rolesFor(v)[0],'Yield').value:'';
    showBrand(v,k,true);
    if($('link14').checked){exEl(rolesFor(v)[0],'Yield').value=prior;syncLink();}
  }
  if(id.endsWith('Si')){
    changeBasis16(id.slice(3));
    const k=id.slice(3,5),x=optionsFor(v,k,$('ex-method').value)[$('ex-'+k+'Pick').value];
    if(x){showBrand(v,k,false);if(e.target.value.trim()!==x.si)$('ex-'+k+'Note').textContent+=' · Si изменён вручную';}
  }
  invalidateBasis16(readEstimate());errPanel('');previewEstimate();
  if(id.endsWith('Pick'))auto16(v,true);
});
function rememberEstimate(a){
  const v=d();
  if(methodOf(v)!==a.method)routeChange(v);
  drafts16.delete(book);v.method=a.method;v.estimate=a;dirty.plan=true;
}
function useEstimate(action){
  const v=d(),a=readEstimate(),goal=massGoal(v);
  if(action!=='useEstimate'){
    rememberEstimate(a);dismiss();redraw();
    if(action==='toCard')return treatOpen('plan');
    toast('Ввод сохранён отдельно. Чтобы обновить баланс, примените расчёт.');return;
  }
  if(needWall(v)||!K.pct(goal,.001,1e6)){rememberEstimate(a);dismiss();redraw();return fullRun();}
  let z;
  try{z=M.planIron(a,v.profile,goal,preSpec(v));}
  catch(e){const id='ex-'+(e.field||'');focusOn(id.endsWith('Name')&&!$(id)?.offsetWidth?id.replace('Name','Pick'):id);throw e;}
  if(v.cap&&K.n(v.cap)+1e-9<z.mass)throw Error('Масса до обработки превышает предел печи. Проверьте заказ или вместимость.');
  rememberEstimate(a);
  v.finish={goal,grade:v.profile,variant:v.variant,process:v.process,recipe:clone(a)};
  if(v.target!==K.dec(z.mass))delete v.pick;
  v.target=K.dec(z.mass);checkedTreatment=null;lastAddition=null;
  dismiss();stage=1;redraw();fullRun();
}
function act13(b){
  const v=d();
  switch(b.dataset.ui){
    case 'expandBand':groupExpanded=!groupExpanded;refresh();break;
    case 'toggleExtras':extrasExpanded=!extrasExpanded;refresh();break;
    case 'basisBefore':case 'basisAfter':{
      const side=b.dataset.ui==='basisAfter'?'after':'before';
      if(side!==basisOf(v)){setOrder(v,massGoal(v),side);dirty.plan=true;redraw();}
      break;
    }
    case 'sample13':{
      dismiss();
      pairProbe();
      if(!linked()){toast('На вкладке пробы другое задание. Чтобы не заменить данные, откройте передачу фактических навесок.');handover();break;}
      document.querySelector('[data-mode="trim"]').click();focusOn('base');break;
    }
    case 'fullRun':fullRun();break;
    case 'runWeigh':dismiss();navigate(4);break;
    case 'editGoal':if($('estimate13'))rememberEstimate(readEstimate());else if($('trForm'))shareData({...v.treat,...formFields()});dismiss();stage=1;redraw();focusOn('target');break;
    case 'openEstimate':openEstimate();break;
    case 'toEstimate':shareData({...v.treat,...formFields()});dismiss();openEstimate();break;
    case 'toCard':case 'keepEstimate':case 'useEstimate':useEstimate(b.dataset.ui);break;
    default:return false;
  }
  return true;
}

let checkedTreatment=null,formMode='',flowPrint='',flowFocus='',unifiedText='';
const emptyRegistry=()=>({routes:[],products:[],steps:{scale:'',mgStep:'',inStep:''}});
const registry=()=>book.foundry||emptyRegistry();
const sampleKeys=['lab','net','temp','carbon','manganese','silicon','sulfur','mgFact','siFact','control'];
const certKeys=k=>[k+'Name',k+'Cert',k+'Si',...(k==='mg'?['mgFraction']:[])];
const stepKeys=['scale','mgStep','inStep'];
const only=(a,keys)=>Object.fromEntries(keys.map(k=>[k,a[k]||'']));
const noProbe=a=>Object.fromEntries(Object.entries(a).filter(([k])=>!sampleKeys.includes(k)));
const isIron=v=>!!G.info(v)?.iron,ductile=v=>G.info(v)?.group==='ductile';
const sameAssay=(v,w)=>isIron(v)&&v.profile===w.profile&&v.variant===w.variant&&v.demo===w.demo;
const linked=()=>!!book.plan.heatLink&&book.trim.heatLink===book.plan.heatLink&&sameAssay(book.plan,book.trim);
const ironSource=()=>plan()||linked()?book.plan:d();
const linkMark=()=>Date.now().toString(36)+'-'+Math.round(performance.now()*1000).toString(36);
const flowKey=()=>JSON.stringify([linked()?[book.plan,book.trim]:[book.active,d()],book.cards,book.lining]);
const routeTag=x=>[x.data.card,x.data.revision,x.grade,x.data.furnace,methods[x.data.method],liningNames[x.data.lining],G.catalog.get(x.grade)?.conditions?.[x.variant],M.processes[x.process]].filter(Boolean).join(' · ');
const certTag=x=>x.data[x.type+'Name']+' · '+x.data[x.type+'Cert'];
const certType=k=>k==='mg'?'Сфероидизатор':'Инокулянт';
function routeMatch(x){
  const v=ironSource();return x.grade===v.profile&&x.variant===v.variant&&x.process===v.process&&
    (x.data.furnace||'')===(v.furnace||'')&&(x.data.method||'ladle')===methodOf(v)&&(!x.data.method||(x.data.lining||'')===book.lining[v.mode]);
}
function writeRegistry(lib){
  if(d().demo)throw Error('Чтобы сохранить производственную карту или сертификат, начните свой расчёт.');
  M.checkLibrary(lib);book.foundry=lib;dirty[book.active]=true;
  const saved=persist('foundry',lib);draft();
  return saved?'Сохранено в проекте и в этом браузере.':'Сохранено в проекте. Для переноса сохраните файл проекта.';
}
function initFoundry(){
  if(remembering)try{
    const lib=getData('foundry',null);if(lib)book.foundry=M.checkLibrary(lib);
  }catch{toast('Локальный справочник не прочитан. Можно открыть сохранённый проект.');}
}
function activeTreatment(){return checkedTreatment&&checkedTreatment.key===flowKey()?checkedTreatment:null;}
function treatmentNotes(){return activeTreatment()?.notes||[];}
function shareData(a){
  const shared=linked();
  d().treat=clone(a);dirty[book.active]=true;
  if(shared){book[plan()?'trim':'plan'].treat=clone(a);dirty.plan=dirty.trim=true;}
}
function clearLink(v){
  delete v.heatLink;delete v.weighed;
}
function detachOrder(v){
  editingOrder.delete(v);
  if(v.finish){v.target=v.finish.goal;delete v.finish;delete v.pick;if(plan()&&v===d()&&$('target'))$('target').value=v.target;}
}
function routeChange(v){
  drafts16.delete(book);
  editingOrder.delete(v);
  if(v.finish){detachOrder(v);toast('Масса заказа сохранена. Проверьте обработку для новых условий.');}
  else if(v.treat)toast('Условия изменились. Для нового задания выберите карту и проверьте пробу заново.');
  clearLink(v);delete v.treat;delete v.estimate;if(!isIron(v)){delete v.basis;delete v.method;}
}
function pairProbe(){
  const v=book.plan;
  if(!plan()||!isIron(v)||needWall(v)||linked()||v.demo)return;
  if(v.finish&&book.trim.demo&&!dirty.trim){book.trim=M.init('trim',false);book.trim.policy='guide';book.lining.trim='';}
  const w=book.trim;if(w.demo)return;
  if(w.profile||w.grade||w.base||w.ref||w.treat||w.els.some(e=>e.initial||e.lo||e.hi)||selectedRows(w).length||w.heatLink||w.weighed||batches.trim.trim()||w.els.map(e=>e.id).join()!=='C,Mn,Si')return;
  G.apply(w,v.profile,v.variant,v.more);w.heatLink=v.heatLink=linkMark();
  if(v.wallMm)w.wallMm=v.wallMm;
  if(v.treat)w.treat=clone(v.treat);
  if(!w.step)w.step=presets.trim?.step||'';
  if(!w.cap&&presets.trim?.cap)w.cap=presets.trim.cap;
}
function connectTransfer(v,w,values){
  if(!isIron(v))return;
  w.heatLink=v.heatLink=linkMark();if(v.wallMm)w.wallMm=v.wallMm;
  if(v.treat)w.treat=clone(v.treat);
  w.weighed=v.rows.map((r,i)=>({name:r.name,kg:String(values[i]).trim()||'0'}));
  w.step=presets.trim?.step||'';
  if(presets.trim?.cap)w.cap=presets.trim.cap;
}
function hasCorrections(){
  return (!plan()||linked())&&isIron(book.trim)&&resultFor(book.trim)?.gross>1e-9;
}
function probeValues(){
  const t=book.trim;
  if(plan()&&!linked()||!isIron(t))return {};
  const out={};
  const symbols={C:'carbon',Mn:'manganese',Si:'silicon',S:'sulfur'};
  if(K.n(t.base)>0)out.net=t.base;
  for(const e of t.els)if(symbols[e.id]&&K.pct(e.initial))out[symbols[e.id]]=e.initial;
  return out;
}
function preSpec(v){
  const si=v.els.find(e=>e.id==='Si');
  if(!si||!K.pct(si.lo)||!K.pct(si.hi))throw Error('Задайте обе границы Si готового чугуна.');
  return {lo:K.n(si.lo),hi:K.n(si.hi)};
}
function orderOf(v){
  if(!v.finish)return null;
  return M.planIron(v.finish.recipe,v.profile,v.finish.goal,preSpec(v));
}
function resultFor(v){
  if(!v||!isIron(v)||needWall(v))return null;
  if(d()===v)return result;
  try{const r=runBalance(v,false);return r.ok?r:null;}catch{return null;}
}
function afterWords(z){
  if(!z)return [];
  const materialNotes=z.spec.estimate?z.lines.map(t=>t.label+' · Si '+M.range(t.contentLo,t.content,6)+' % ('+t.origin+'), норма '+f(t.dose,6)+' кг/т, выход '+f(t.y,6)+' %, усвоение Si '+f(t.siRec,6)+' %.'+(t.basis?' '+t.basis+'.':'')):[];
  const fsi=z.from==null?'':' Прогноз Si после обработки '+M.range(z.from,z.to,6)+' %.';
  return [...(z.spec.estimate?[estimateWarning,...(z.spec.trial?[z.spec.trial]:[])]:[]),'Заказ '+(z.before?'до':'после')+' обработки '+massValue(z.goal)+(z.spec.estimate?' · оценка':' · карта '+z.spec.ref)+'. До обработки требуется '+massValue(z.mass)+'.',
    'Кремний до обработки '+M.range(z.lo,z.hi,6)+' %. После обработки требуется '+M.range(z.low,z.high,6)+' %.'+fsi,
    (z.spec.estimate?'Оценка по введённым нормам':'План по нормам карты')+' · '+z.lines.map(t=>t.label+(t.cert?' ['+t.cert+']':'')+' '+massSmall(t.x)+' (шаг '+massSmall(t.step)+')').join(', ')+'. Прирост массы '+massSmall(z.gain)+'.',
    ...materialNotes,'Потери модификаторов '+massSmall(Math.max(0,z.lines.reduce((s,l)=>s+l.x,0)-z.gain))+'.','После обработки по плану '+massValue(z.end)+'. Отклонение '+(z.before?'до':'после')+' обработки '+deltaText(z.delta)+'. Прогноз до пробы. Остальные элементы проверяются отдельно.'];
}
function finalMetric(z){
  if(!z)return '';
  return '<div class="finishMetric"><span>'+(z.spec.estimate?'После обработки · предварительно':'После обработки по плану')+'</span><strong>'+massValue(z.end)+'</strong><span>К заказу '+(z.before?'до обработки ':'')+deltaText(z.delta)+' · Si '+M.range(z.from,z.to,5)+' %</span></div>';
}
function renderPath(){
  const v=d(),iron=isIron(v),box=$('ironPath');
  show('ironPath',iron);$('tool').classList.toggle('ironFlow',iron);
  if(!iron){if(plan()&&$('target')){$('target').readOnly=false;$('target').removeAttribute('title');}box.innerHTML='';return;}
  const src=ironSource(),order=src.finish,t=activeTreatment(),stored=registry().routes.filter(routeMatch);
  const title=esc(v.profile)+(v.wallMm?' · '+esc(v.wallMm)+' мм':'')+(order?' · заказ '+massValue(K.n(order.goal)):'');
  const pre=resultFor(src),after=pre?.after;
  let line=needWall(v)?'Укажите толщину стенки или подтвердите группу по чертежу.':
    t?'Расчёт по пробе '+esc(t.r.sample)+' готов. '+esc(t.r.status):
    order?(order.recipe.kind==='estimate'?'Предварительно':('Карта '+esc(order.recipe.card)))+' · в печи по заданию '+massValue(K.n(src.target))+'. '+(after?'После обработки '+massValue(after.end)+' ('+deltaText(after.delta)+').':'Сверьте навески шихты.'):
    !plan()?'Данные пробы можно перенести в обработку.':
    'Масса в задании · '+sideLabel(src)+'. '+(stored.length?'Доступно карт для этих условий — '+stored.length+'.':'Для расчёта от готового расплава откройте «Заказ и карта».');
  if(!plan()&&order)line+=' Для доводки до обработки границы Si определяются по измеренной массе и добавкам из плана.';
  const marker=order?(order.recipe.kind==='estimate'?'Оценка':'С картой'):t?'По пробе':'Чугун';
  html('ironPath','<div class="pathInfo"><div><span class="pathTag">'+marker+'</span><b>'+title+'</b></div><p>'+line+'</p></div><div class="pathOps">'+
    (plan()?navButton('ironPlan',order?'Изменить заказ и карту':'Заказ и карта','routeBtn'):'')+
    navButton('treatOpen',t?'Проверить обработку':'Модифицирование по техкарте','quiet')+
    navButton('ironSheet','Итоговый лист','quiet')+'</div>');
  if(quick&&plan()){
    $('steps').insertAdjacentHTML('beforeend','<button data-ui="ironFact"><b>5</b><span>Проба</span></button><button data-ui="ironSheet"><b>6</b><span>Итог</span></button>');
  }
}
function addAfter(r){
  if(!r.after)return;
  const z=r.after;
  $('result').insertAdjacentHTML('afterbegin','<section class="afterPanel"><h3>Заказ '+massValue(z.goal)+(z.before?' до':' после')+' обработки</h3>'+finalMetric(z)+
    '<p>До обработки '+massValue(r.liquid)+' · прирост '+massValue(z.gain)+'. Допустимый Si до ввода материалов '+M.range(z.lo,z.hi,6)+' %.</p><p>'+(z.spec.estimate?estimateWarning:'Ориентир по карте. Дозировку уточняют по фактической пробе.')+'</p></section>');
}
function registryOptions(group,k,current){
  const opts=registry()[group].flatMap((item,i)=>{
    if(group==='routes'?!routeMatch(item):item.type!==k)return [];
    const tag=group==='routes'?routeTag(item):certTag(item);
    return ['<option value="'+i+'"'+(String(i)===String(current)?' selected':'')+'>'+esc(tag)+'</option>'];
  });
  return '<option value="">'+(opts.length?'Выберите из сохранённых':'Пока пусто · заполните ниже')+'</option>'+opts.join('');
}
function libControls(k){
  const group=k==='route'?'routes':'products',isCard=group==='routes';
  return '<div class="libControls"><label><span>'+(isCard?'Карты цеха для этих условий':'Материал и сертификат')+'</span><select id="lib-'+k+'" data-library="'+k+'">'+registryOptions(group,k,'')+'</select></label>'+
    navButton('libDelete','Удалить','quiet','data-kind-lib="'+k+'" hidden id="del-'+k+'"')+'</div>';
}
const formFields=()=>{
  const a=Object.fromEntries([...$('trForm').querySelectorAll('[id^="tr-"]')].map(n=>[n.id.slice(3),n.value.trim()]));
  const src=ironSource();
  return {...a,method:methodOf(src),furnace:src.furnace||'',lining:book.lining[src.mode],side:basisOf(src)};
};
function putForm(data){
  for(const [k,x]of Object.entries(data))if($('tr-'+k))$('tr-'+k).value=x;
  for(const a of document.querySelectorAll('.trUnit'))a.textContent=$('tr-unit').value==='pct'?'%':'кг/т';
}
function libInput(k){
  const l=$('lib-'+k),isRoute=k==='route';
  $('del-'+k).hidden=l.value==='';
  if(l.value==='')return;
  const saved=registry()[isRoute?'routes':'products'][+l.value];
  if(!saved)return;
  if(isRoute){
    if(!routeMatch(saved))throw Error('Карта не соответствует условиям задания.');
    for(const x of ['mg','in'])if($('lib-'+x)){$('lib-'+x).value='';$('del-'+x).hidden=true;}
    const a=formFields();
    for(const name of Object.keys(a))if(!sampleKeys.includes(name)&&!['vessel'].includes(name))a[name]='';
    putForm({...a,...saved.data});$('cardBlock').open=false;
    for(const t of ['mg','in'])if($('part-'+t))$('part-'+t).open=false;
  }else putForm(only(saved.data,certKeys(k)));
  invalidateForm();
  libStatus(isRoute?'Карта подставлена. Для правки раскройте нужную группу. Данные пробы сохранены.':'Состав подставлен по сертификату. Проверьте нормы карты для выбранного материала.');
}
function libStatus(msg){set('libStatus',msg);show('libStatus',!!msg);}
function libraryEdit(k,remove=false){
  const a=formFields(),lib=clone(registry()),isCard=k==='route',name=isCard?'routes':'products',rows=lib[name],l=$('lib-'+k);
  let index=-1;
  if(remove){
    if(l.value==='')return;
    const i=Number(l.value);
    if(!confirm('Убрать запись из справочника? Значения в текущей плавке и в сохранённых картах останутся.'))return;
    rows.splice(i,1);
  }else{
    const src=ironSource();
    if(isCard&&needWall(src))throw Error('Сначала укажите толщину стенки по чертежу.');
    if(isCard)M.recipeSpec(a,src.profile,true);else M.materialSpec(a,k,true);
    const entry=isCard?{grade:src.profile,variant:src.variant,process:src.process,data:noProbe(a)}:{type:k,data:only(a,certKeys(k))};
    const key=isCard?routeTag:certTag;
    index=rows.findIndex(item=>(isCard||item.type===k)&&key(item)===key(entry));
    if(index>=0&&!confirm('Обновить сохранённую запись «'+key(entry)+'»? В других картах останутся их исходные данные.'))return;
    if(index<0){index=rows.length;rows.push(entry);}else rows[index]=entry;
  }
  const msg=writeRegistry(lib);
  for(const key of (isCard?['route']:['mg','in']))if($('lib-'+key)){
    html('lib-'+key,registryOptions(name,key,key===k?index:-1));$('del-'+key).hidden=key!==k||remove;
  }
  errPanel('');libStatus(msg);toast(msg);renderPathAfterLib();
}
function renderPathAfterLib(){if($('trForm'))formProgress();}
function saveScales(){
  const a=formFields(),lib=clone(registry()),s=only(a,stepKeys);
  if(!s.scale||!K.pct(s.scale,.000001,1e6))throw Error('Введите основной шаг весов обработки в кг.');
  if(!ductile(d()))s.mgStep=lib.steps.mgStep;
  lib.steps=s;
  const msg=writeRegistry(lib);errPanel('');libStatus(msg);toast(msg);
}


function treatOpen(kind='fact'){
  const v=d(),src=ironSource(),duct=ductile(v),setup=kind==='plan';
  if(!isIron(v))throw Error('Сначала выберите марку чугуна.');
  if(setup&&!plan())throw Error('Откройте заказ до плавки.');
  formMode=kind;flowFocus='';
  const registrySteps=registry().steps;
  const exact=src.finish?.recipe.kind==='estimate'?null:src.finish?.recipe;
  const match=!exact&&!v.treat?selectedCard(src):null;
  const a={...registrySteps,...(match||{}),...(exact||{}),...(v.treat||{})};
  const known=setup?{}:probeValues(),changed= !setup&&hasCorrections();
  const used=[];
  if(!setup&&!changed)for(const [k,val]of Object.entries(known))if(!a[k]){a[k]=val;used.push(k);}
  const unit=a.unit==='pct'?'%':'кг/т';
  const cell=(id,title,text=false,ph='')=>field('tr-'+id,title,a[id]||'',ph,text,'',text?80:24);
  const capCell=cell('vessel','Предел массы после обработки, кг',false,'Если известна');
  const section=(title,content)=>'<section class="trBlock"><h3>'+title+'</h3><div class="trGrid">'+content+'</div></section>';
  const extra=(id,title,open,body)=>'<details class="routePart" id="'+id+'" '+(open?'open':'')+'><summary>'+title+'<small data-caption="'+id+'"></small></summary>'+body+'</details>';
  const manualSave=(key,title)=>v.demo?'':navButton('libSave',title,'quiet saveSmall','data-kind-lib="'+key+'"');
  const product=k=>extra('part-'+k,k==='mg'?'Сфероидизатор':'Инокулянт',!a[k+'Name'],
    libControls(k)+'<div class="trGrid">'+cell(k+'Name','Материал',true)+cell(k+'Cert','Номер сертификата',true,'Партия или документ')+cell(k+'Si','Кремний Si, %')+
    (k==='mg'?cell('mgFraction','Магний Mg, %'):'')+'</div>'+manualSave(k,'Сохранить материал в каталог')+
    '<div class="trGrid doseGrid">'+cell(k+'Dose','Норма, <i class="trUnit">'+unit+'</i>')+cell(k+'Tol','Допуск ±, <i class="trUnit">'+unit+'</i>')+
    cell(k+'Rec','Усвоение Si, %')+cell(k+'Yield','Выход в металл, %')+'</div>'+
    '<small>Норма и абсолютный допуск по карте. Выход — доля массы присадки, перешедшая в расплав.</small>');
  const userStep=src.step;
  const grade=G.info(src),scope=[v.profile,grade.condition,M.processes[src.process],src.furnace||'Печь без номера',methods[methodOf(src)]].filter(Boolean).join(' · ');
  const aim=massGoal(src)||'';
  const dataBlock=setup?
    '<div class="tab13">'+navButton('toEstimate','Предварительно')+'<b>По техкарте цеха</b></div>'+orderLine(src)+
    '<input type="hidden" id="orderGoal" value="'+esc(aim)+'"><section class="trBlock"><div class="trGrid routeOrder">'+sel('way13','Способ обработки',methods,methodOf(src))+capCell+'</div>'+
    '<p class="routeHint">Масса жидкого металла. Предел печи и выход годного литья учитывают отдельно.</p></section>':
    '<section class="trBlock"><h3>Проба перед обработкой</h3>'+
    (changed?'<p class="notice">По пробе рассчитана доводка. Если присадки внесены, укажите новую массу и свежий анализ. Предыдущая проба автоматически не переносится.</p>':'')+
    (Object.keys(known).length?'<div class="probeBar"><span>'+(used.length?'Перенесено полей из пробы — '+used.length+'.':'Доступен анализ со вкладки пробы.')+' Если была доводка, используйте анализ после неё.</span>'+navButton('readProbe','Взять из пробы','quiet')+'</div>':'')+
    '<div class="trGrid">'+cell('lab','Номер пробы',true)+cell('net','До обработки, кг',false,'По замеру')+cell('temp','Температура, °C')+
    cell('carbon','Углерод C, %')+cell('manganese','Марганец Mn, %')+cell('silicon','Кремний Si, %')+cell('sulfur','Сера S, %')+capCell+
    '</div><p class="routeHint">Проверьте фактическую массу и пробу перед вводом материалов. Расчёт шихты не заменяет измерение.</p></section>';
  panel((setup?'Заказ и карта · ':'Модифицирование · ')+v.profile,
    '<div id="trForm">'+(v.demo?'<p class="notice">Учебная плавка. Для производства не применять. Справочник цеха доступен в новом расчёте.</p>':'')+
    '<div class="routeScope">'+esc(scope)+'</div>'+dataBlock+
    '<div class="libPanel">'+libControls('route')+'<div id="shortRoute"></div><p id="libStatus" role="status" hidden></p></div>'+
    '<div class="routeProgress" id="routeProgress" aria-live="polite"></div>'+
    extra('cardBlock','Технологическая карта',!a.card,'<div class="trGrid">'+cell('card','Номер техкарты',true)+cell('revision','Редакция карты',true,'Если указана')+
    sel('tr-unit','Единицы нормы',{kgt:'кг на тонну расплава',pct:'% от массы расплава'},a.unit||'kgt')+
    cell('minT','Температура от, °C')+cell('maxT','Температура до, °C')+cell('maxS','Сера до обработки ≤, %')+
    cell('maxSi','Кремний после ≤, %')+(duct?cell('mgLo','Остаточный Mg от, %')+cell('mgHi','Остаточный Mg до, %'):'')+'</div><small>Обе нормы относятся к одной массе до обработки. Карты с другой базой дозирования здесь неприменимы.</small>')+
    extra('scaleBlock','Весы для обработки',!a.scale,'<div class="trGrid">'+cell('scale','Основной шаг, кг',false,'Шаг весов')+(duct?cell('mgStep','Сфероидизатор, шаг, кг',false,'Основной'):'')+cell('inStep','Инокулянт, шаг, кг',false,'Основной')+'</div>'+
      '<div class="routeActions">'+(K.n(userStep)>0?navButton('takeScale','Как для '+(src.mode==='plan'?'шихты':'доводки')+' · '+massSmall(K.n(userStep)),'quiet'):'')+(v.demo?'':navButton('storeScales','Запомнить весы','quiet'))+'</div>')+
    (duct?product('mg'):'')+product('in')+
    '<div class="routeActions">'+manualSave('route','Сохранить карту с материалами')+'</div>'+
    (setup?'<div id="planPreview"></div>':extra('qualityBlock','Контроль после обработки',!!a.mgFact||!!a.siFact||!a.card,'<div class="trGrid">'+cell('control','Номер контрольной пробы',true,'Если есть')+(duct?cell('mgFact','Остаточный Mg, %',false,'Если измерен'):'')+cell('siFact','Кремний Si, %',false,'Если измерен')+'</div>'))+
    '<p class="routeHint">Модификаторы учитываются отдельно от шихты и доводки. Не включайте их в расчёт дважды.</p>'+
    (setup?'<label class="trCheck"><input id="planOK" type="checkbox"> Нормы и сертификаты сверены для планирования. Навески уточню по пробе.</label>':
      '<label class="trCheck"><input id="attest" type="checkbox"> Сверены техкарта для выбранной марки, сертификаты и фактическая проба этой плавки</label>')+
    '<div id="trResult" aria-live="polite"></div></div>'+
    '<div class="stockBar stick irFoot">'+
    (setup?navButton('applyOrder','Применить к шихте','primary')+(src.finish?navButton('detachOrder','Отключить учёт','quiet'):''):
      navButton('treatCalc','Рассчитать по карте','primary'))+navButton('treatDraft','Сохранить ввод','quiet')+navButton('close','Закрыть','quiet')+'</div>');
  if(match){$('lib-route').value=String(registry().routes.findIndex(x=>x.data===match));$('del-route').hidden=false;libStatus('Подставлена карта для этой печи и способа обработки. Сверьте редакцию и сертификаты.');}
  if($('way13'))$('way13').onchange=()=>{
    const way=$('way13').value;
    if(way!==methodOf(src)){routeChange(src);src.method=way;dirty.plan=true;dismiss();redraw();treatOpen('plan');}
  };
  formProgress();
}
function invalidateForm(){
  const box=$('attest')||$('planOK');if(box)box.checked=false;
  html('trResult','');errPanel('');
  $('workPanel').querySelector('[data-ui=treatDraft]').hidden=false;
  if(formMode==='fact'&&checkedTreatment){checkedTreatment=null;refresh();}
  formProgress();
}
function focusFlow(key){
  const input=$(key==='goal'?'orderGoal':'tr-'+key)||$(key);
  if(key==='goal'){shareData({...d().treat,...formFields()});dismiss();stage=1;redraw();return focusOn('target');}
  if(!input)return;
  const group=input.closest('details');if(group)group.open=true;
  input.scrollIntoView({block:'center'});input.focus({preventScroll:true});
}
function formProgress(){
  if(!$('trForm')||!$('workPanel').open)return;
  const a=formFields(),setup=formMode==='plan',duct=ductile(d()),unit=a.unit==='pct'?'%':'кг/т';
  const sections=setup?{orderGoal:['goal']}:{lab:['lab','net','temp','carbon','manganese','silicon','sulfur']};
  Object.assign(sections,{card:['card','minT','maxT','maxS','maxSi',...(duct?['mgLo','mgHi']:[])],scale:['scale']});
  for(const k of (duct?['mg','in']:['in']))sections[k]=[k+'Name',k+'Cert',k+'Si',...(k==='mg'?['mgFraction']:[]),k+'Dose',k+'Tol',k+'Rec',k+'Yield'];
  const groups={lab:'Проба',card:'Карта',scale:'Весы',mg:'Сфероидизатор',in:'Инокулянт',orderGoal:'Масса заказа'};
  const empty=Object.entries(sections).map(([g,keys])=>[g,keys.filter(key=>!(key==='goal'?$('orderGoal')?.value.trim():a[key]))]).filter(x=>x[1].length);
  const count=empty.reduce((s,t)=>s+t[1].length,0);
  const caption=(id,text)=>{const el=$('trForm').querySelector('[data-caption="'+id+'"]');if(el)el.textContent=text;};
  caption('cardBlock',[a.card,a.revision].filter(Boolean).join(' · ')||'Заполнить по документам цеха');
  caption('scaleBlock',a.scale?('Шаг '+a.scale+' кг'+(a.mgStep?' · Mg '+a.mgStep+' кг':'')+(a.inStep?' · инокулянт '+a.inStep+' кг':'')):'Заполнить');
  for(const k of ['mg','in'])caption('part-'+k,[a[k+'Name'],a[k+'Dose']?a[k+'Dose']+' '+unit:''].filter(Boolean).join(' · ')||'Заполнить');
  caption('qualityBlock','По контрольной пробе');
  html('shortRoute',a.card?'<strong>'+esc([a.card,a.revision].filter(Boolean).join(' · '))+'</strong> <span>'+esc([a.mgName,a.inName].filter(Boolean).join(' + '))+'</span>':'');
  html('routeProgress',count?'<b>Осталось заполнить полей — '+count+'</b><div>'+empty.map(([key,items])=>navButton('focusFlow',groups[key]+' · '+items.length,'quiet','data-field="'+items[0]+'"')).join('')+'</div>':'<b>Обязательные поля заполнены</b><span>Сверьте значения и подтвердите данные внизу.</span>');
  if(!setup)return;
  html('planPreview','');
  if(empty.length)return;
  try{
    const v=d(),z=M.planIron(a,v.profile,$('orderGoal').value.trim(),preSpec(v));
    html('planPreview','<div class="orderBalance"><b>Предварительный баланс до подбора шихты</b><div>'+
      [['До обработки',massValue(z.mass)],['Прирост',massSmall(z.gain)],['После обработки',massValue(z.end)]].map(([title,x])=>'<span>'+title+'<strong>'+x+'</strong></span>').join('')+'</div>'+
      '<p>Кремний в печи нужен в пределах <b>'+M.range(z.lo,z.hi,6)+' %</b>. После обработки — '+M.range(z.low,z.high,6)+' %.</p>'+
      '<p>Модификаторы вносят '+massSmall(z.siGain)+' кремния. Шаг весов шихты проверяется при подборе партий.</p></div>');
  }catch(e){html('planPreview','<p class="notice">'+esc(e.message)+'</p>');}
}
function orderCommit(){
  if(!plan()||formMode!=='plan')return;
  const v=d(),goal=$('orderGoal').value.trim(),a=formFields();
  if(needWall(v))throw Error('Сначала укажите толщину стенки в задании.');
  if(!$('planOK').checked)throw Error('Сверьте карту и сертификаты для планирования.');
  const z=M.planIron(a,v.profile,goal,preSpec(v));
  if(v.cap&&K.n(v.cap)+1e-9<z.mass)throw Error('Масса до обработки превышает указанный предел печи.');
  const recipe=noProbe(a);
  v.basis=basisOf(v);v.finish={goal,grade:v.profile,variant:v.variant,process:v.process,recipe};
  v.target=K.dec(z.mass);delete v.pick;checkedTreatment=null;lastAddition=null;
  shareData({...v.treat,...a,orderMass:goal});dismiss();stage=1;redraw();if(wantRun)fullRun();else if(quick)focusOn('fullRun');else focusOn('ironPath');
}
function storeTreatment(){
  const data=formFields();
  if(formMode==='plan'){
    const v=d(),x=$('orderGoal').value.trim();
    if(x&&!K.pct(x,.001,1e6))throw Error('Сверьте заказ по массе.');
    data.orderMass=x;
  }
  shareData({...d().treat,...data});checkedTreatment=null;
  dismiss();refresh();toast('Черновик сохранён. Для применения заново сверьте карту и пробу.');
}
function applyProbe(){
  const known=probeValues(),a=formFields();
  if(!Object.keys(known).length)throw Error('Сначала заполните вкладку анализа пробы.');
  if(hasCorrections()&&!confirm('В расчёте доводки есть присадки. Переносить можно только данные, актуальные перед обработкой. Перенести эти измерения?'))return;
  if(Object.entries(known).some(([k,x])=>a[k]&&a[k]!==x)&&!confirm('Заменить совпадающие поля значениями с вкладки пробы?'))return;
  putForm(known);invalidateForm();libStatus('Перенесены значения пробы. Проверьте время отбора относительно доводки.');
}
$('workPanel').addEventListener('input',e=>{
  const el=e.target;
  if(!el.closest('#trForm')||el.dataset.library!==undefined||['planOK','attest'].includes(el.id)&&el.checked)return;
  if(el.id==='tr-unit')for(const a of document.querySelectorAll('.trUnit'))a.textContent=el.value==='pct'?'%':'кг/т';
  if(el.id==='tr-unit'||el.id.endsWith('Name')||el.id.endsWith('Cert'))libStatus('Ручное изменение для этой плавки. Сверьте норму и единицы по карте.');
  invalidateForm();
});
$('workPanel').addEventListener('change',e=>{
  const key=e.target.dataset.library;
  if(key!==undefined)try{libInput(key);}catch(error){errPanel(error.message);}
});


function trNotes(r,a){
  return ['Модифицирование · по карте '+r.ref+' · '+r.grade+' · проба '+r.sample+'.'+(d().demo?' Учебная плавка.':''),
    'До обработки '+massValue(r.mass)+' · шаг '+massSmall(r.step)+(a.vessel?' · вместимость '+massValue(K.n(a.vessel)):'')+'. Температура '+f(r.temperature,6)+' °C при пределах '+range(r.low,r.high,6)+' °C.',
    'Проба, % · C '+f(r.c,6)+' · Mn '+f(r.mn,6)+' · Si '+f(r.si,6)+' · S '+f(r.s,6)+' (≤ '+f(r.sMax,6)+').',
    ...r.lines.flatMap(t=>[t.title+' · '+t.label+(t.cert?' · сертификат '+t.cert:'')+' · '+massSmall(t.x)+' · шаг '+massSmall(t.step)+' при норме '+f(t.dose,6)+' ± '+f(t.tol,6)+' '+r.unit+' от исходной массы. По весам '+f(t.rate,8)+' '+r.unit+'.',
      'По сертификату Si '+f(t.content,6)+' %'+(t.mg?', Mg '+f(t.mg,6)+' %':'')+'. Усвоение Si '+f(t.siRec,6)+' %, выход материала '+f(t.y,6)+' %.']),
    'Оценка после обработки '+massValue(r.end)+' · Si '+f(r.siFinal,6)+' % (≤ '+f(r.maxSi,6)+' %).'+(r.band?' По карте Mg '+range(...r.band,6)+' %.':''),
    r.status+' Дозы из карты ввёл пользователь. Проверены только указанные ограничения. Структуру и свойства подтверждают испытаниями.'];
}

function treatCalc(){
  html('trResult','');errPanel('');
  const a=formFields(),v=d();
  try{
    for(const k of rolesFor(v))if(!a[k+'Cert'])throw Error('Для расчёта по фактической пробе укажите номер сертификата · '+certType(k)+'.');
    const r=M.treatment(a,v.profile,$('attest').checked,a.vessel);
    const src=ironSource(),target=preSpec(src);
    const low=target.lo,high=Math.min(target.hi,r.maxSi);
    if(r.siFinal<low-1e-9||r.siFinal>high+1e-9)throw Error('После обработки Si '+f(r.siFinal,6)+' % выходит за пределы заказа '+M.range(low,high,6)+' %. Сверьте пробу и карту.');
    const notes=trNotes(r,a);
    if(a.revision)notes.push('Редакция техкарты · '+a.revision+'.');
    if(src.finish){
      const baseline=src.finish.recipe;
      const changed=Object.entries(baseline).some(([k,x])=>x!==(a[k]||''));
      const delta=(basisOf(src)==='before'?r.mass:r.end)-K.n(src.finish.goal);
      notes.push('Заказ '+sideLabel(src)+' '+massValue(K.n(src.finish.goal))+' · оценка после обработки по пробе '+massValue(r.end)+' · отклонение от заказа '+deltaText(delta)+'.');
      if(changed)notes.push('В расчёте по пробе есть изменения относительно карты планирования. Сверьте расхождения.');
    }
    if(a.siFact){
      if(!K.pct(a.siFact))throw Error('Проверьте контрольную долю кремния.');
      notes.push('Кремний по контрольной пробе '+a.siFact+' % · '+(K.n(a.siFact)<low||K.n(a.siFact)>high?'вне пределов заказа.':'в пределах заказа.'));
    }else notes.push('Для контроля Si после обработки нужна проба.');
    if(a.control)notes.push('Контрольная проба · '+a.control+'.');
    shareData(a);
    checkedTreatment={key:flowKey(),notes,r};
    refresh();
    $('workPanel').querySelector('[data-ui=treatDraft]').hidden=true;
    html('trResult','<div class="trOutput"><h3>Навески по карте '+esc(r.ref)+'</h3>'+
      r.lines.map(t=>'<div><span>'+esc(t.title)+' · '+esc(t.label)+'</span><strong>'+massSmall(t.x)+'</strong></div><small>До округления '+massSmall(t.theory)+' · шаг '+massSmall(t.step)+' · по весам '+f(t.rate,8)+' '+r.unit+'</small>').join('')+
      '<p>После обработки ориентировочно <b>'+massValue(r.end)+'</b>. Кремний '+f(r.siFinal,6)+' % при пределах '+M.range(low,high,6)+' %.</p>'+
      '<p class="notice">'+esc(r.status)+'</p>'+notes.filter(t=>/^(Заказ |Кремний по|В расчёте по)/.test(t)).map(t=>'<p>'+esc(t)+'</p>').join('')+
      '<p>Для подтверждения марки проверьте структуру, свойства и состав отливки.</p>'+
      navButton('ironSheet','Итоговый лист','primary')+navButton('treatSave','Скачать расчёт этапа','quiet')+'</div>');
    $('trResult').scrollIntoView({block:'nearest'});
  }catch(e){errPanel(e.message);}
}
function saveTreatment(){
  const lines=treatmentNotes();
  if(!lines.length||!$('attest').checked)throw Error('Повторите расчёт по карте.');
  save(new Blob(['\uFEFF'+lines.join('\r\n')],{type:'text/plain;charset=utf-8'}),'Модифицирование '+d().profile+'.txt');
}
function pairedNotes(){
  if(!linked())return [];
  const r=resultFor(plan()?book.trim:book.plan),extra=plan()?[]:afterWords(r?.after);
  if(r?.used?.some(q=>q.x>0)){
    extra.push((plan()?'Доводка по пробе, план':'Шихта, план')+' · '+r.used.filter(q=>q.x>0).map(q=>q.name+' '+massSmall(q.x)).join(', ')+'.');
  }
  if(book.trim.weighed)extra.push('Фактический расход при передаче · '+book.trim.weighed.map(q=>q.name+' '+massSmall(K.n(q.kg))).join(', ')+'.');
  return extra;
}
function combined(){
  const src=ironSource(),work=activeTreatment(),r=work?.r,p=src.mode==='plan'?resultFor(src):null;
  const trim=linked()||!plan()?resultFor(book.trim):null,actual=linked()?book.trim.weighed:null;
  let parts=[];
  const section=(title,lines)=>{parts.push({title,lines:lines.filter(Boolean)});};
  const heading='Лист плавильщика · '+src.profile;
  section('Задание',[src.demo?'Учебные данные. Для производства не применять.':'Сверить с действующей техкартой и анализами партий.',
    [src.ref,G.info(src)?.title,src.furnace,methods[methodOf(src)],src.wallMm?'Стенка '+src.wallMm+' мм':'',M.processes[src.process]].filter(Boolean).join(' · '),
    src.finish?'Заказ '+sideLabel(src)+' '+massValue(K.n(src.finish.goal)):pending(src)?'Заказ после обработки · баланс ожидается':src.mode==='plan'&&K.n(src.target)>0?'Задание до обработки '+massValue(K.n(src.target)):'']);
  if(p){
    section('1. Шихта по расчёту',[...p.used.filter(q=>q.x>0).map(q=>q.name+' · '+massSmall(q.x)),
      'Загрузка '+massValue(p.gross)+(p.base?' · жидкий остаток '+massValue(p.base):'')+' · потери '+massValue(p.loss)+' · до обработки '+massValue(p.liquid)+'.',
      'Состав до обработки, % · '+p.analysis.map(q=>q.id+' '+M.range(q.from,q.to,6)).join(' · '),warnings(p),p.gross>0?sensitivityText(p):'']);
    if(p.after)section('План обработки до пробы',afterWords(p.after));
  }else section('1. Шихта',['Расчёт шихты не завершён или не связан с этой пробой.']);
  if(actual)section('Фактическая загрузка при передаче',actual.map(q=>q.name+' · '+massSmall(K.n(q.kg))));
  if(trim&&trim.gross>1e-9)section('Доводка по пробе · расчёт',[...trim.used.filter(q=>q.x>0).map(q=>q.name+' · '+massSmall(q.x)),'После доводки требуется актуальная проба перед модифицированием.']);
  if(r){
    section('2. Проба до обработки',[work.notes[0],work.notes[1],work.notes[2]]);
    section('3. Модификаторы по пробе',r.lines.map(q=>q.title+' · '+q.label+(q.cert?' · сертификат '+q.cert:'')+' · '+massSmall(q.x)+' при шаге '+massSmall(q.step)+'. Норма '+f(q.dose,6)+' ± '+f(q.tol,6)+' '+r.unit+'.'));
    section('4. Контроль',[...work.notes.slice(3+2*r.lines.length),'Порядок строк не определяет последовательность ввода.']);
  }else{
    section('2. Проба и обработка',['Ожидается подтверждённая проба. Плановые значения нельзя использовать вместо фактических.']);
    section('3. Контроль',['Уточните навески по карте и проверьте состав после обработки.']);
  }
  section('Сверка',['Плавка __________________   Дата ____________   Подпись __________________']);
  unifiedText=[heading,...parts.map(a=>a.title+'\r\n'+a.lines.join('\r\n'))].join('\r\n\r\n');
  return '<article class="unified"><h2>'+esc(heading)+'</h2>'+parts.map(a=>'<section><h3>'+esc(a.title)+'</h3>'+a.lines.map(t=>'<p>'+esc(t)+'</p>').join('')+'</section>').join('')+'</article>';
}
function showSheet(){
  if($('workPanel').open)dismiss();
  panel('Итог плавки',combined()+'<div class="stockBar stick">'+navButton('ironPrint','Печать / PDF','primary')+navButton('ironText','Сохранить текст','quiet')+navButton('close','Закрыть','quiet')+'</div>');
}
function printSheet(){
  flowPrint=combined();forOperator=false;html('print',flowPrint);window.print();
}

// Быстрый расчёт ВЧ. Данные сравнения отделены от партий, техкарт и рабочего расчёта.
const pref20=new WeakMap();
let sheet20=null;
function config20(v){
  const old=pref20.get(v);
  if(old&&old.profile===v.profile)return old;
  const a={profile:v.profile,recycle:false,mg:'auto',ino:'ba',excluded:[],caps:{},wall:'',undo:[],custom:false};
  pref20.set(v,a);return a;
}
function can20(v){return quick&&plan()&&ductile(v)&&!v.demo&&v.process==='clean'&&v.policy==='guide'&&!!settings17(v).burn;}
const fmt20=(r,n=2,unit=' кг')=>{
  const j=10**n,t=x=>f(x,n);
  if(r[0]===r[1]&&Math.abs(r[0]*j-Math.round(r[0]*j))<1e-8)return t(r[0])+unit;
  const l=Math.floor(r[0]*j+1e-8)/j,h=Math.ceil(r[1]*j-1e-8)/j;
  return (l===h?t(l):t(l)+'–'+t(h))+unit;
};
const pct20=r=>fmt20(r,3,' %');
const kg20=r=>fmt20(r,r[1]<.1?6:r[1]<10?3:2);
const label20={thin:'До 50 мм',medium:'Св. 50 до 100 мм',thick:'Свыше 100 мм'};
const synthetic20=b=>b.use.every(r=>!['pig','ductile'].includes(r.kind));
const pick20=(key,title,active,attr='')=>navButton(key,title,'',attr+' aria-pressed="'+!!active+'"');
const return20=(a)=>'<div class="switch20" role="group" aria-label="Возврат отливок">'+pick20('return20','Без возврата',!a.recycle,'data-val="no"')+pick20('return20','Есть возврат',a.recycle,'data-val="yes"')+'</div>';
function main20(v){
  if(!can20(v))return '';
  const a=config20(v);
  return '<section id="first20"><div><b>Возврат отливок</b>'+return20(a)+'</div><div><span>По справочнику · обработка «Сэндвич»</span>'+
    navButton('launch22','Рассчитать плавку','primary','id="launch22"')+navButton('open20','Подобрать шихту и добавки','quiet','id="open20"')+'</div><div class="direct21"><span>Проверить одну и ту же загрузку</span>'+navButton('direct21','Фиксированные навески','quiet')+'</div></section>';
}
const brief20=r=>r.kind==='c'?'Desulco 9012':r.kind==='si'?r.code:r.kind==='ductile'?'Возврат '+r.name.split(' · ')[0].replace('Возврат ',''):r.kind==='pig'?'Чушковый чугун':r.name.split(' · ')[0].replace('Лом стали','Лом');
const notes20={risk:'Риск выхода',ok:'В пределах',low:'Ниже',high:'Выше',unknown:'Нет данных'};
const state20=(s,t='')=>'<span class="flag20 '+s+'">'+esc(t||notes20[s])+'</span>';
const name20=(k)=>esc(M.names[k]+' ('+k+')');
const rate20=a=>pct20(a.map(x=>x*100));
const numeral20=(key,label,value,hint)=>'<label><span>'+esc(label)+'</span><input type="text" inputmode="decimal" autocomplete="off" maxlength="14" data-num20="'+key+'" value="'+esc(value??'')+'" placeholder="'+esc(hint)+'"></label>';
function wall20(r){
  if(r.error)return 'Нет смеси';
  const bad=r.controls.filter(c=>c.state!=='ok');
  return bad.length?(r.rejected?'Вне цели · ':'Риск · ')+bad.map(c=>c.id).join(', '):'В ориентирах';
}
function group20(s){
  const {all,b}=s;
  if(all.results.length===1)return '<p class="meta20">По заданию · '+esc(b.label)+'</p>';
  const rows=all.results.map(x=>'<tr class="'+(b===x?'select20':'')+'"><th scope="row">'+pick20('wall20',label20[x.key],b===x,'data-size="'+x.key+'"')+'</th>'+
    (x.error?'<td colspan="3">Нет подходящей загрузки</td>':
      '<td>'+pct20(x.limits.C)+'</td><td>'+pct20(x.limits.Si)+'</td><td>'+kg20(x.gross)+'</td>')+
      '<td>'+state20(x.error||x.rejected?'low':x.controls.some(c=>c.state!=='ok')?'risk':'ok',wall20(x))+'</td></tr>').join('');
  return '<section id="groups20"><h3>Если толщина стенки неизвестна</h3><p>Выберите строку, чтобы пересчитать смесь для этой группы. Толщина в задании останется пустой.</p>'+
    '<table class="walls20"><thead><tr><th>Стенка</th><th>Цель по C</th><th>Цель по Si</th><th>В печь</th><th>По составу</th></tr></thead><tbody>'+rows+'</tbody></table></section>';
}
function details20(s){
  const {b,a,all}=s,mg=b.lad?.mg||M.alloys20[a.mg==='m9'?'m9':'m7'],ino=M.alloys20[a.ino],ba=a.ino==='ba',opts=all.o;
  const basis=opts.fsi||({before:'80–85',after:'90–95'}[d().guide.iron]||'Нужно указать');
  const label=(key,txt,values)=>'<label><span>'+txt+'</span><select data-choice20="'+key+'">'+Object.entries(values).map(([k,v])=>'<option value="'+k+'"'+(a[key]===k?' selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>';
  const pick='<div class="fields20">'+label('mg','Сфероидизатор',{auto:'Автоподбор по составу',m7:'ФСМг7',m9:'ФСМг9'})+label('ino','Инокулянт',{ba:'ФС65Ба17 · с барием',fs:'ФС75 · без бария'})+'</div>';

  const mat='<div class="info20"><div><b>'+mg.name+'</b> · Si '+pct20(mg.si)+', Mg '+pct20(mg.mg)+'<br><small>'+mg.origin+'</small></div><div><b>'+ino.name+'</b> · Si '+pct20(ino.si)+(ba?', Ba '+pct20(ino.ba):'')+'<br><small>'+ino.origin+'</small></div></div>';
  const controls='<p>Автоподбор сравнивает ФСМг7 и ФСМг9 по разбросу C, Mn и Si. При равенстве оценки и расхода остаётся первая марка. При вводе расхода или усвоения Si для сфероидизатора расчёт закрепляет показанную марку. При смене марки её поправки сбрасываются. Остаток Mg проверяют отдельно.</p>'+
    '<h4>Усвоение элементов, %</h4><p>Оставьте поля пустыми для справочной оценки. Если переход кремния в ковше неизвестен, расчёт охватывает границы от 0 до 100 %.</p><div class="fields20">'+
    numeral20('siMg','Si из сфероидизатора',a.siMg,'Неизвестно')+numeral20('siIn','Si из инокулянта',a.siIn,'Неизвестно')+
    numeral20('carbon','C из кокса в печи',a.carbon,'80–85')+numeral20('fsi','Si из ферросилиция в печи',a.fsi,basis)+'</div>'+
    '<h4>Расход на тонну до обработки, кг/т</h4><div class="fields20 trio20">'+
    numeral20('mgRate','Сфероидизатор',a.mgRate,'17–24')+numeral20('inRate','Инокулянт',a.inRate,ba?'1,5–2':'3–7')+numeral20('coverRate','Металлический пригруз',a.coverRate,'15–20')+'</div>'+
    '<p>Угар основной шихты '+esc(opts.burn)+' %. Порядок ввода и угар можно изменить в задании через «Угар и коэффициенты». Расход для класса сплавов требует сверки по условиям применения.</p>';
  return '<details class="field20" id="mods20"><summary>Марки и коэффициенты</summary>'+pick+mat+controls+'<div class="bar20">'+navButton('calc20','Пересчитать','primary')+navButton('resetRates20','Вернуть справочные значения','quiet')+'</div></details>';
}
function stock20(s){
  const {a,all}=s;
  const keys=all.names.map(({code,name})=>'<div><label><input type="checkbox" data-src20="'+code+'" '+(!a.excluded.includes(code)?'checked':'')+'><span>'+esc(name)+'</span></label><input inputmode="decimal" autocomplete="off" maxlength="14" data-qty20="'+code+'" value="'+esc(a.caps[code]||'')+'" aria-label="Запас, кг · '+esc(name)+'" placeholder="кг"'+(a.excluded.includes(code)?' disabled':'')+'></div>').join('');
  return '<details id="stock20"><summary>Доступное сырьё и запас</summary><p>Оставьте доступные позиции. Пустой запас означает, что количество неизвестно. Указанного запаса должно хватать на верхнюю границу. Массы в килограммах.</p><div class="options20">'+keys+'</div>'+
    '<p>Сортированный лом 65Г учитывается только для подтверждённого сортового проката. Заготовки для патентированной проволоки исключены. Чушковый чугун приведён по типовым показателям Stena Metal.</p>'+
    '<div class="bar20">'+navButton('calc20','Подобрать заново','primary')+navButton('resetStock20','Вернуть весь выбор','quiet')+'</div></details>';
}
function extras20(s){
  const {b,a}=s;
  let text='';
  if(b.use&&!b.rejected){
    text=b.alternatives().map(({remove,alt})=>{
      const title='Без '+(remove.kind==='pig'?'чушкового чугуна':remove.kind==='steel'?remove.name.split(' · ')[0].replace('Лом','лома'):remove.kind==='ductile'?'возврата':brief20(remove)+(remove.kind==='si'?' в печи':''));
      return '<div><div><b>'+esc(title)+'</b>'+(alt?'<p>'+esc(alt.use.map(x=>brief20(x)+' '+kg20(x.kg)).join(' · '))+'</p><small>В печь '+kg20(alt.gross)+' · '+alt.lad.mg.name+' и '+alt.lad.ino.name+' · '+esc(wall20(alt))+'</small>':'<p>Не удалось одновременно охватить ориентиры с этим запасом и набором сырья.</p>')+'</div>'+
        (alt?navButton('swap20','Выбрать вариант','','data-drop="'+remove.family+'" aria-label="'+esc('Выбрать вариант · '+title.toLowerCase())+'"'):'')+'</div>';
    }).join('');
  }
  return '<section id="replace20" tabindex="-1"><h3>Что заменить?</h3><p>Каждая строка показывает отдельный пересчёт без одного из материалов. Наличие и запас остальных сохраняются.</p><div class="alts20">'+text+'</div>'+
    navButton('jump20','Изменить марки модификаторов','quiet','data-dest="mods20"')+'</section>';
}
function elements20(s){
  const {b}=s;
  const row=(id,pre,after,goal,state)=>'<tr><th scope="row">'+name20(id)+'</th><td>'+pre+'</td><td>'+after+'</td><td>'+goal+'</td><td>'+state20(state)+'</td></tr>';
  const extra=Object.entries(b.limits).filter(([id])=>!b.controls.some(c=>c.id===id)).map(([id,t])=>row(id,'—','—','≤ '+f(t[1],3)+' %','unknown')).join('');
  return '<section id="elements20" tabindex="-1"><h3>Что получится по составу</h3><p>Для каждого случая навески подбираются заново. Ориентиры для сравнения взяты по группе «'+esc(b.label)+'».</p>'+
    '<table class="elems20"><thead><tr><th>Элемент</th><th>В печи</th><th>После обработки</th><th>Ориентир</th><th>Проверка</th></tr></thead><tbody>'+
    b.controls.map(c=>row(c.id,pct20(c.before),pct20(c.after),pct20(c.target),c.state)).join('')+
    row('Mg','—','—','По технологии','unknown')+extra+'</tbody></table>'+
    '<p>Со сфероидизатором вводится '+kg20(b.lad.mgInput)+' магния. Остаточное содержание магния в чугуне неизвестно. Для оценки нужны исходное содержание серы и усвоение магния. Подтвердите результат анализом пробы после обработки. Проверку прочности проводят отдельно.</p></section>';
}


const stageName20=k=>({mg:'Сфероидизатор',in:'Инокулянт',cover:'Пригруз'})[k];
const memo20=r=>r.kind==='c'?'Науглероживатель · C > 99,7 %':r.kind==='si'?'Печной ферросилиций · Si '+pct20(r.si):r.kind==='pig'?'Stena Metal · для ВЧ':r.code==='metal-65Г'?'Только сортовой прокат':r.origin;
const option20=o=>'«Сэндвич» · '+(o.ino==='ba'?'с барием':'без бария');
function ledger20(s){
  const {b,a}=s;
  const line=(label,note,kg,j,dose='')=>'<tr><th scope="row"><i class="d20-'+j+'"></i>'+esc(label)+'</th><td>'+esc(note)+'</td><td>'+esc(dose)+'</td><td>'+kg20(kg)+'</td></tr>';
  const section=(title,kg)=>'<tr class="part20"><th colspan="3" scope="row">'+title+'</th><td>'+kg20(kg)+'</td></tr>';
  const order={pig:0,ductile:1,steel:2,c:3,si:4};
  const who=[...b.use].sort((x,y)=>order[x.kind]-order[y.kind]);
  const bar='<div class="ribbon20" aria-hidden="true">'+who.map((r,j)=>'<i class="d20-'+j+'" style="flex-grow:'+r.x+'"></i>').join('')+'</div>';
  return '<section id="ledger20" tabindex="-1"><div class="bar20"><h3>Шихта и добавки</h3>'+navButton('alt20','Что заменить?','more20','aria-expanded="'+!!a.alts+'"')+'</div>'+
    bar+'<table class="ticket20" aria-label="Шихта и ковшевые добавки"><thead><tr><th>Материал</th><th>Назначение или источник</th><th>кг/т в ковше</th><th>На заказ, кг</th></tr></thead><tbody>'+section('В печь',b.gross)+
    who.map((r,j)=>line(brief20(r),memo20(r),r.kg,j)).join('')+
    section('В ковш',b.lad.added)+b.lad.stages.map((p,i)=>line(p.name,i===2?'Отдельно от шихты':stageName20(p.k)+' · Si '+pct20(p.material.si),p.kg,5+i,fmt20(p.dose,2,''))).join('')+
    '</tbody></table><p>'+(synthetic20(b)?'Синтетический чугун на стальном ломе. Проверьте возможность науглероживания в вашей печи. ':'')+'Расход в кг/т относится к расплаву до обработки. Границы разных строк нельзя складывать. '+navButton('jump20','Сверить баланс','quiet','data-dest="mass20"')+'</p></section>';
}
function totals20(s){
  const {b,all:{o}}=s;
  const row=(label,get)=>'<tr><th scope="row">'+esc(label)+'</th>'+b.cases.map(z=>'<td>'+f(get(z),get(z)<.1?6:3)+'</td>').join('')+'</tr>';
  return '<details id="mass20"><summary>Баланс массы на заказ</summary><p>Два предельных случая, кг. Сверяйте значения внутри столбца. В строке потерь учтены печь и ковш.</p><table><thead><tr><th>Стадия</th><th>Меньше шихты</th><th>Больше шихты</th></tr></thead><tbody>'+
    row('Шихта',z=>z.charge)+row('В печи',z=>z.bath)+row('В ковш',z=>z.add)+row('Потери',z=>z.lossTotal)+row('После обработки',z=>z.end)+'</tbody></table>'+
    '<p>Шихта плюс ковшевые добавки за вычетом потерь дают массу после обработки. Здесь нет поправки на весы или на выход годных отливок.</p></details>';
}
function silicon20(b){
  const c=b.controls.find(c=>c.id==='Si'),lad=b.lad;
  const part=k=>b.use.filter(r=>r.kind===k);
  const input=(rs,id)=>[0,1].map(j=>sum20(rs.map(r=>r.x*r.chem[id][j]))*lad.bath[j]/100);
  const inc=lad.stages.slice(0,2).map(p=>p.si.map((x,i)=>x*p.kg[i]));
  const co=part('c'),fs=part('si');
  return [
    ['Кремний из основы',input(b.use.filter(r=>r.kind!=='si'),'Si')],
    ['Из печного '+(fs.length?fs[0].code:'ферросилиция'),input(fs,'Si')],
    ['Из '+lad.mg.name,inc[0]],['Из '+lad.ino.name+' в ковше',inc[1]],
    ['Ориентир Si в готовом металле',lad.end.map((x,j)=>x*c.target[j]/100)],
    ['Углерод из основы',input(b.use.filter(r=>r.kind!=='c'),'C')],
    ['Из науглероживателя',input(co,'C')]
  ];
}
const sum20=items=>items.reduce((a,b)=>a+b,0);
function assumptions20(s){
  const {b,a,all:{o}}=s;
  const rows=silicon20(b).map(([n,r])=>'<tr><th scope="row">'+esc(n)+'</th><td>'+kg20(r)+'</td></tr>').join('');
  const notes=b.use.map(r=>'<p><b>'+esc(r.name)+'</b> · '+esc(r.origin)+'. '+(r.kind==='c'?'Графитированный нефтяной кокс. C > 99,7 %, S < 0,03 %. В расчёте учитываем массу усвоенного углерода.':r.kind==='si'?'Доля кремния '+pct20(r.si)+'. Учитываем потерю неусвоенного Si. Остаток условно переходит в расплав.':'Состав по марке или типовой поставке. '+Object.entries(r.chem).map(([id,r])=>id+' '+pct20(r)).join(', ')+'.')+(r.eta?' Усвоение '+rate20(r.eta)+'.':'')+'</p>').join('');
  return '<details id="how20"><summary>Баланс кремния и углерода</summary><p>Масса элементов, перешедших в металл. Каждая строка даёт собственные границы. Влияние обработки на итоговую массу учтено.</p><table><tbody>'+rows+'</tbody></table>'+notes+
    '<p>Угар '+esc(o.burn)+' % относится к чушке, лому и разрешённому возврату. Их состав при потере массы принят неизменным. Кокс учтён с твёрдой завалкой. Печной ферросилиций и кокс считаются отдельно. Расчёт ориентируется на доли в жидкой ванне. При изменении усвоения требуются другие массы твёрдых материалов.</p>'+
    '<p>Пригруз предполагается железным без возврата. Его примеси, следовые примеси добавок, выгорание C и Mn в ковше не моделируются. Без данных об усвоении Si и выходе сплавов рассматриваем крайние варианты. Переход Si ограничен массой сплава, оставшейся в металле.</p>'+
    '<p>Сравниваем варианты по сумме отклонений от середины ориентиров C, Mn и Si с учётом ширины каждого интервала. Совпадение расчётных диапазонов с ориентирами не гарантирует одновременного выполнения всех требований. Для ВЧ применены рекомендации ГОСТ 7293-85, приложение 2.</p></details>';
}
function outcome20(s){
  const {a,b,all:{o}}=s;
  const problem=b.controls.filter(c=>c.state!=='ok');
  const si=b.controls.find(c=>c.id==='Si');
  const cap=d().cap,off=cap&&(!K.pct(cap,.001,1e6)||b.lad.bath[1]>K.n(cap)+1e-7);
  const warning=off?'<p class="err20">Проверьте предел печи. Верхняя граница расплава не подтверждена по вместимости.</p>':'';
  const unknown=b.lad.stages.slice(0,2).filter(p=>p.eta[0]!==p.eta[1]).map(p=>p.name);
  return '<section id="top20"><div class="tagline20"><span>'+esc(o.recycle?'Возврат разрешён':'Без возврата')+' · '+esc(label20[b.key])+(o.fixed?'':' для сравнения')+'</span>'+navButton('jump20','Настроить','quiet','data-dest="mods20"')+'</div>'+
    '<div class="route20"><div><small>Загрузка печи</small><strong>'+kg20(b.gross)+'</strong></div><i aria-hidden="true">→</i><div><small>Расплав в печи</small><strong>'+kg20(b.lad.bath)+'</strong></div><i aria-hidden="true">→</i><div><small>'+(o.side==='after'?'Заказ после обработки':'После обработки')+'</small><strong>'+kg20(b.lad.end)+'</strong></div></div></section>'+
    '<div class="signal20"><b>'+(problem.length?'Проверьте '+problem.map(c=>M.names[c.id].toLowerCase()).join(', '):'C, Mn и Si в расчётных пределах')+'</b> · Si после обработки '+pct20(si.after)+' при ориентире '+pct20(si.target)+'. '+
    (unknown.length?'Неизвестно усвоение Si из '+esc(unknown.join(' и '))+'. ':'')+'Остаток Mg не подтверждён. '+navButton('jump20','Все элементы','quiet','data-dest="elements20"')+'</div>'+warning;
}
function summary20(s){
  const {b,all:{o}}=s,l=b.lad;
  const lines=[s.title,'Справочная оценка жидкого металла · '+(o.recycle?'возврат разрешён':'без возврата'),
    option20(o)+' · '+b.label+(o.fixed?' по заданию':' только для сравнения'),
    'Угар основы '+o.burn+' % · '+(o.own?'ручной ввод':'справочно'),
    '','В печь · '+kg20(b.gross),...b.use.map(r=>r.name+' · '+kg20(r.kg)+(r.eta?' · усвоение '+rate20(r.eta):'')),
    'В печи до обработки · '+kg20(l.bath),'','В ковш · '+kg20(l.added),
    ...l.stages.map(p=>p.name+' · '+kg20(p.kg)+' · '+fmt20(p.dose,2,' кг/т')+(p.k==='cover'?'': ' · усвоение Si '+(p.eta[0]===p.eta[1]?rate20(p.eta):'неизвестно'))),
    'После обработки · '+kg20(l.end),'','После обработки / ориентир по группе',
    ...b.controls.map(c=>M.names[c.id]+' · '+pct20(c.after)+' / '+pct20(c.target)+' · '+notes20[c.state].toLowerCase()),
    'Остаточный Mg и примеси ('+Object.keys(b.limits).filter(id=>!b.controls.some(c=>c.id===id)).join(', ')+') не проверены.',
    'Содержание примесей в пригрузе и потери C и Mn в ковше не учтены.',
    'Границы строк нельзя складывать. Для каждого случая навески подбираются заново. Массы без округления по весам. Расход в кг/т дан до обработки.',
    'Проверить анализ партий, условия обработки, вместимость печи, остаточный Mg и свойства отливки. Для планирования, не для выдачи навесок.'];
  if(synthetic20(b))lines.splice(4,0,'Синтетический чугун на стальном ломе. Проверьте условия науглероживания.');
  if(d().cap&&(!K.pct(d().cap,.001,1e6)||l.bath[1]>K.n(d().cap)+1e-7))lines.splice(4,0,'Предел печи не подтверждён для всего диапазона.');
  if(b.use.some(r=>r.code==='metal-65Г'))lines.push('65Г — только подтверждённый сортовой прокат. Заготовки для патентированной проволоки исключены.');
  return lines.join('\r\n');
}



function refresh20(focus){
  const v=d(),a=config20(v),opts=settings17(v),fixed=needWall(v)?'':v.variant;
  const how=basisOf(v)==='after'?'после обработки':'в печи';
  const title=v.profile+' · '+massValue(K.n(massGoal(v)))+' '+how;
  const cfg={...opts,...a,fixed,goal:massGoal(v),side:basisOf(v)};
  let all,error='';
  try{all=M.quick20(v,cfg);}catch(e){error=e.message;}
  if(error){
    errPanel(error);
    $('brief20')?.setAttribute('disabled','');
    if(!$('page20'))html('workBody','<p>Измените параметры плавки или массу заказа.</p>'+navButton('close','К заданию'));
    return;
  }
  errPanel('');
  const b=all.results.find(x=>x.key===a.wall)||all.results[0];
  const s=sheet20={title,all,b,a};
  const good=!b.error&&!b.rejected;
  if(good)document.dispatchEvent(new Event('charge:calculated'));
  const undo=a.undo.length?navButton('back20','Отменить замену','quiet'):'';
  const issue=b.error||(!good?'Нет пересечения по '+b.controls.filter(x=>x.state==='low'||x.state==='high').map(x=>M.names[x.id].toLowerCase()+' ('+(x.state==='low'?'ниже':'выше')+')').join(', ')+'. Измените сырьё или параметры обработки.':'');
  const key=navButton('jump20',all.results.length>1?'Толщина стенки':'Диапазон толщины','quiet','data-dest="groups20"');
  const nav='<nav class="tabs20" aria-label="Условия подбора">'+return20(a)+(all.results.length>1?key:'')+
    navButton('jump20','Сырьё','quiet','data-dest="stock20"')+navButton('jump20','Модификаторы','quiet','data-dest="mods20"')+undo+'</nav>';
  const bar='<footer class="bottom20">'+(good?navButton('brief20','Скачать сводку','primary','id="brief20"')+navButton('print20','Печать','quiet','id="printBtn20"'):'')+
    navButton('close','К заданию','quiet')+'<span>Справочно · без проверки свойств</span></footer>';
  const lead='<div class="lead20"><span>'+option20(cfg)+' · угар основы '+esc(opts.burn)+' %'+(opts.own?' по заданию':'')+'</span><span>Жидкий чугун · до округления по весам</span></div>';
  const warn='<div class="err20" role="status">'+esc(issue)+' '+navButton('jump20','Выбрать сырьё','quiet','data-dest="stock20"')+'</div>';
  const stack=good?outcome20(s)+'<div class="start21"><span>Сравните выход, учтите взвешивания и внесите пробу.</span>'+navButton('sheet22','Рассчитать плавку','primary','id="sheet22"')+'<button type="button" data-eco31="quick" class="quiet" id="costQuick31">Экономичная шихта</button>'+navButton('fixed21','Зафиксировать навески','quiet','id="hold21"')+'</div>'+(a.alts?extras20(s):'')+ledger20(s)+elements20(s):warn;
  const fix='<div id="pending20" hidden>Изменения ещё не учтены. '+navButton('calc20','Пересчитать','primary')+'</div>';
  const content=lead+nav+fix+'<div id="list20">'+stack+group20(s)+'</div>'+details20(s)+stock20(s)+
    '<div id="expl20">'+(good?totals20(s)+assumptions20(s):'')+'</div>'+
    '<p class="note20">Справочный подбор без данных партий и журнала. Оценка для планирования. До плавки проверьте состав, вместимость печи и применимость выбранных материалов. '+navButton('other20','Другие способы обработки','quiet')+'</p>'+bar;
  set('workName',title);html('workBody','<article id="page20">'+content+'</article>');
  if(focus&&$(focus))jump20(focus);
  else $('workPanel').scrollTop=0;
}
function jump20(id){
  const el=$(id);
  if(!el)return;
  if(el.tagName==='DETAILS')el.open=true;
  const first=el.querySelector('summary')||el;
  if(first.tabIndex<0)first.tabIndex=-1;
  first.focus({preventScroll:true});el.scrollIntoView({block:'start'});
}
function open20(){
  const v=d();
  if(!can20(v))return report16();
  if(!K.pct(massGoal(v),.001,1e6)){toast('Укажите массу заказа в килограммах.');focusOn('target');return;}
  if(v.wallMm&&needWall(v)){toast('Уточните толщину стенки или оставьте поле пустым.');focusOn('wallMm');return;}
  config20(v).explicit=true;saved18.delete(v);
  view17=null;sheet20=null;
  panel('Расчёт ВЧ','');refresh20();
}
function draft20(){
  const a=config20(d()),cfg={...a,caps:{...a.caps},excluded:[...a.excluded]};
  for(const x of $('page20').querySelectorAll('[data-num20]'))cfg[x.dataset.num20]=x.value.trim();
  if(cfg.mg==='auto'&&(cfg.siMg||cfg.mgRate))cfg.mg=sheet20.b.lad?.mgCode||'m7';
  for(const x of $('page20').querySelectorAll('[data-src20]')){
    const k=x.dataset.src20;
    cfg.excluded=cfg.excluded.filter(c=>c!==k);if(!x.checked)cfg.excluded.push(k);
  }
  for(const x of $('page20').querySelectorAll('[data-qty20]'))cfg.caps[x.dataset.qty20]=x.value.trim();
  return cfg;
}
function apply20(change={},jump=''){
  if(!$('page20'))return;
  const v=d(),a=config20(v),next={...draft20(),...change};
  try{
    const test=M.quick20(v,{...settings17(v),...next,goal:massGoal(v),side:basisOf(v),fixed:needWall(v)?'':v.variant});
    if(!test.results.length)throw Error('Уточните толщину стенки отливки.');
  }catch(e){errPanel(e.message);return;}
  Object.assign(a,next);refresh20(jump);
}
function stale20(input){
  if(!$('page20')||!input.matches('[data-num20],[data-qty20],[data-src20]'))return;
  if(input.dataset.src20)$('page20').querySelector('[data-qty20="'+input.dataset.src20+'"]').disabled=!input.checked;
  show('list20',false);show('expl20',false);show('pending20',true);
  if($('brief20')){button('brief20',true);button('printBtn20',true);}
}
$('workPanel').addEventListener('input',e=>stale20(e.target));
$('workPanel').addEventListener('change',e=>{
  if(!$('page20')||!e.target.matches('[data-choice20]'))return;
  const k=e.target.dataset.choice20;
  const patch=k==='mg'?{mg:e.target.value,siMg:'',mgRate:''}:{ino:e.target.value,siIn:'',inRate:''};
  apply20({...patch,alts:false,undo:[]},'mods20');
  if(!$('workError').hidden)e.target.value=config20(d())[k];
});
$('workPanel').addEventListener('keydown',e=>{
  if(e.key==='Enter'&&e.target.closest('#page20')&&e.target.matches('input[type=text],input[data-qty20]')){
    e.preventDefault();apply20({alts:false,undo:[]});
  }
});
// Варианты хранятся отдельно от рабочего задания. Менять загрузку может только пользователь.
const drafts21=new WeakMap(),letters21=['А','Б','В'];
let fixedView21=null;
const fixBtn21=(key,label,cls='',extra='')=>navButton(key,label,cls,extra);
const f21=(x,n=2)=>f(Math.abs(x)<.5*10**-n?0:x,n);
function bounds21(z,n=2){
  if(Math.max(...z.map(Math.abs))<.099&&Math.max(...z.map(Math.abs))>1e-6)n=Math.max(n,5);
  const a=f21(z[0],n),b=f21(z[1],n);
  return a===b?a:a+'–'+b;
}
const goal21=j=>(j.trim?'Исходный итог ':'Заказ ')+f(j.target,6)+' кг'+(j.before?' в печи':j.rows.some(r=>r.pan)?' после обработки':'');
const captions21=j=>j.quick?j.grade+' · '+(j.original?'возврат разрешён':'без возврата')+' · '+j.wall+(j.confirmed?'':' для сравнения'):j.grade+(j.demo?' · учебный пример':'')+(j.base?' · исходно '+f(j.base,6)+' кг':'');
const raw21=(key,title,value,hint='',cl='')=>'<input class="'+cl+'" data-f21="'+key+'" aria-label="'+esc(title)+'" type="text" inputmode="decimal" maxlength="16" autocomplete="off" spellcheck="false" placeholder="'+esc(hint)+'" value="'+esc(value)+'">';
const triple21=(cb)=>letters21.map((l,i)=>cb(i,l)).join('');
function head21(label){
  return '<div class="fr21 hd21"><b>'+esc(label)+'</b>'+triple21((i,l)=>'<b>Вариант '+l+'</b>')+'</div>';
}
function field21(a){
  const hint=a.optional?(a.section==='Ковш'?'?':'авто'):'';
  return '<div class="fr21 param21"><span>'+esc(a.label)+'</span>'+triple21((i,l)=>raw21(i+'_'+a.key,a.label+', вариант '+l+', %',a.vals[i],hint))+'</div>';
}
function loads21(v){
  const j=v.j;
  const batch=pan=>j.rows.map((r,i)=>r.pan===pan||(!r.pan&&!pan)?'<label><span>'+esc(r.name)+'</span>'+raw21('w'+i,r.name+', масса в кг',v.weights[i])+'</label>':'').join('');
  const assays=j.quick?j.rows.map((r,i)=>{
    const elems=Object.entries(r.chem).filter(([id,b])=>b[1]>b[0]);
    if(!elems.length)return '';
    return '<fieldset><legend>'+esc(r.name)+'</legend>'+elems.map(([id,b])=>'<label><span>'+name20(id)+' %</span>'+raw21('a'+i+id,r.name+' · '+id+', %',v.assays['a'+i+id]||'',bounds21(b,4))+'</label>').join('')+'</fieldset>';
  }).join(''):'';
  return '<details id="weights21"><summary><span>Навески, кг</span><span id="total21"></span></summary>'+
    '<p>Введите взвешенные массы. Они одинаковы для трёх вариантов. Ноль исключает материал.</p>'+
    '<div class="pairs21"><fieldset><legend>В печь</legend>'+batch(false)+'</fieldset>'+
    (j.rows.some(a=>a.pan)?'<fieldset><legend>В ковш</legend>'+batch(true)+'</fieldset>':'')+'</div>'+
    (j.quick?'<p>Начальная загрузка взята целиком из одного предельного случая подбора. Кнопки ниже заменяют все массы.</p>':'')+
    '<div class="btns21">'+fixBtn21('light21',j.quick?'Меньше шихты':'Вернуть массы из расчёта','more20')+(j.quick?fixBtn21('heavy21','Больше шихты','more20'):'')+'</div></details>'+
    (assays?'<details id="chem21"><summary>Состав партий, %</summary><p>Для всех трёх вариантов. Пустое поле сохраняет интервал, показанный серым. Для материалов с другим составом используйте расчёт по партиям.</p><div class="pairs21">'+assays+'</div></details>':'');
}
function layout21(v){
  const j=v.j,main=j.fields.filter(a=>a.section==='Печь');
  const ext=['Ковш','Усвоение по партиям'].map(section=>{
    const fields=j.fields.filter(a=>a.section===section);
    if(!fields.length)return '';
    const pan=section==='Ковш';
    return '<details id="'+(pan?'pan21':'lot21')+'"><summary>'+(pan?'Ковш · выход добавок и усвоение кремния':'Усвоение элементов по партиям')+'</summary><p>'+
      (pan?'Выход — доля всей добавки, перешедшая в металл. Усвоение относится только к кремнию. Оставьте поле пустым, если значение неизвестно. Тогда результат покажет границы по балансу массы.':'Пустое поле означает усвоение по выходу этой партии. Указанные проценты заменяют это допущение. Угар и усвоение должны согласовываться по массе.')+
      '</p>'+head21('В процентах')+fields.map(field21).join('')+'</details>';
  }).join('');
  const explain=j.quick?'Исходные варианты используют границы справочных коэффициентов или заданные вами значения. Угар действует на основу. Для кокса считаем только усвоенный углерод. Для ферросилиция в печи вычитаем потерю кремния один раз.':'Варианты начинают с коэффициентов задания. Измените значения для сравнения. Угар задаёт общий выход материала. Усвоение элемента считается от его исходной массы.';
  return '<article id="page21"><div class="context21">'+esc(goal21(j))+' · '+esc(captions21(j))+'</div>'+
    '<div class="lock21"><div><strong id="fixedInfo21">Одна загрузка</strong><small id="source21"></small></div>'+fixBtn21('mass21','Изменить навески','edit21')+'</div>'+
    '<section id="compare21">'+head21('Условия, %')+main.map(field21).join('')+'</section>'+
    '<div id="answer21" aria-live="polite"></div>'+ext+loads21(v)+
    '<details id="audit21"><summary>Баланс массы и состав в печи</summary><div id="math21"></div></details>'+
    '<details><summary>Как читать результат</summary><p>'+explain+'</p><p>Одна строка загрузки даёт одинаковую массу сырья во всех вариантах. Выход равен исходному металлу плюс поступления из каждой навески. Содержание элемента — его масса в расплаве, делённая на массу расплава и умноженная на 100.</p>'+
    '<p>Диапазон отражает неизвестные параметры в пределах модели. Границы разных строк могут относиться к разным условиям. Сравнение с ориентиром выполнено до округления. Изменения хранятся до смены задания или перезагрузки страницы.</p></details>'+
    '<div class="btns21">'+fixBtn21('mirror21','Скопировать А в Б и В','quiet')+fixBtn21('restore21','Вернуть исходные коэффициенты','quiet')+'</div>'+
    '<footer class="foot21">'+fixBtn21('save21','Скачать сравнение','primary','id="download21"')+fixBtn21('print21','Печать','quiet','id="paper21"')+fixBtn21('back21',j.quick?'К подбору':'К результату','quiet')+'</footer></article>';
}
// Сохраняются исходные данные, расчётные значения восстанавливаются заново.
let desk22=null,memory22=null;
const fail22=(ok,msg='Проверьте файл рабочей плавки.')=>{if(!ok)throw Error(msg);};
const raw22=(v)=>String(+v.toFixed(6)).replace('.',',');
const titles22=['А','Б','В'],qty22=(x,n=2)=>bounds21(x,n)+' кг';
const sourceKeys22=['recycle','mg','ino','excluded','caps','fixed','goal','side','mgRate','inRate','coverRate','siMg','siIn','carbon','fsi'];
const pairs22=(obj,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(obj,k)).map(k=>[k,clone(obj[k])]));
function job22(src){
  const b=M.project(clone(src.book)),v=b.plan;
  fail22(b.active==='plan');
  let j;
  if(src.quick){
    const h=K.scope(b,v),o=pairs22(src.options,sourceKeys22);
    fail22(h.common&&h.loss&&typeof o.recycle==='boolean'&&typeof o.fixed==='string'&&typeof src.wall==='string'&&Array.isArray(o.excluded)&&o.excluded.every(x=>typeof x==='string')&&o.caps&&typeof o.caps==='object'&&!Array.isArray(o.caps));
    fail22(Object.values(o.caps).every(v=>typeof v==='string')&&Object.entries(o).every(([k,x])=>['excluded','recycle','caps'].includes(k)||typeof x==='string'));
    fail22(o.goal===massGoal(v)&&o.side===basisOf(v)&&(!o.fixed||o.fixed===v.variant));
    const all=M.quick20(v,{...o,burn:h.loss,own:h.own}),row=all.results.find(r=>r.key===src.wall);
    j=M.job21(row,all.o,v.cap);j.own=h.own;j.confirmed=!!o.fixed;j.step=K.n(v.step)||0;
  }else{
    const r=K.use(M,b,v);
    j=M.jobDetail21(r);j.confirmed=true;
  }
  j.grade=v.profile||v.grade||'Плавка';
  return j;
}
function snapshot22(v){
  return {kind:'ural-heat',version:1,source:v.src,keys:v.j.rows.map(r=>r.name),inputs:v.d,undo:v.undo||null,tab:v.tab,solved:!!v.solution,policy23:policy23(v.policy23)};
}
function refreshResume22(){
  show('resume22',!!(memory22||remembering&&getData('heat22',null)));
}
function store22(v){
  memory22=snapshot22(v);
  const done=v.persisted=!v.j.demo&&remembering&&persist('heat22',memory22);
  show('resume22',true);
  if($('saved22'))set('saved22',done?'Черновик в этом браузере':'Только в этой вкладке');
}
function restore22(obj){
  fail22(obj?.kind==='ural-heat'&&obj.version===1&&typeof obj.source?.quick==='boolean');
  const src=obj.source,j=job22(src),template=M.fields22(j);
  fail22(JSON.stringify(j.rows.map(r=>r.name))===JSON.stringify(obj.keys),'Состав шихты изменился. Проверьте исходное задание.');
  const read=o=>{
    if(o&&!Object.keys(M.blank24()).some(k=>Object.hasOwn(o,k)))o={...M.blank24(),...o};
    fail22(o&&Object.keys(o).length===Object.keys(template).length);
    const d={};
    for(const key of Object.keys(template)){
      const v=o[key];
      fail22(typeof v==='string'&&v.length<=120&&!/[\u0000-\u001f]/.test(v));
      if(['mode','fact','wallOK','cost'].includes(key))fail22(v===''||v==='1');
      if(key==='case')fail22(['0','1','2'].includes(v));
      d[key]=v;
    }
    return d;
  };
  const d=read(obj.inputs),undo=obj.undo?read(obj.undo):null;
  M.joint24(d);
  let policy='';
  if(undo&&policy23(obj.policy23)){
    try{
      const base={...d,fact:'',mass:''};
      for(const id of j.ids)base['lab'+id]='';
      j.rows.forEach((_,i)=>base['w'+i]=undo['w'+i]);
      const test=M.change22(j,base,M.forecast22(j,base),obj.policy23);
      if(test.next.w.every((x,i)=>K.n(x)===K.n(d['w'+i])))policy=obj.policy23;
    }catch{}
  }
  desk22={src,j,d,undo,policy23:policy,tab:[0,1,2].includes(obj.tab)?obj.tab:1,loaded:true};
  open22(true);
  if(obj.solved&&desk22.trial){
    try{desk22.solution=M.adjust22(j,d,desk22.trial);if($('answerLab22'))solve22(desk22,false);}
    catch(e){errPanel(e.message);}
  }
}
function start22(from=false,pro=false){
  if(!from&&!pro)open20();
  const s=sheet20;
  if(!pro&&(!$('page20')||!s||!$('pending20').hidden||s.b.error||s.b.rejected))return;
  const src={book:clone(book),quick:!pro};
  if(!pro){src.options=pairs22(s.all.o,sourceKeys22);src.wall=s.b.key;}
  const j=job22(src),d0=M.fields22(j);
  if(pro)fail22(JSON.stringify(j.rows.map(r=>r.name))===JSON.stringify(M.jobDetail21(result).rows.map(r=>r.name)),'Подбор изменился. Повторите расчёт перед переходом.');
  const old=desk22;
  if(old&&JSON.stringify(old.src)===JSON.stringify(src))return open22(true);
  desk22={src,j,d:d0,tab:1,undo:null};
  open22(true);
}
function box22(k,label,hint='',free=false,extra=''){
  const text=esc(label);
  return '<input type="text" '+(free?'maxlength="100"':'inputmode="decimal" maxlength="16"')+' data-d22="'+k+'" id="d22-'+k+'" aria-label="'+text+'" placeholder="'+esc(hint)+'" value="'+esc(desk22.d[k])+'" autocomplete="off" '+extra+'>';
}
const text22=(k,label,hint='',free=false)=>'<label>'+esc(label)+box22(k,label,hint,free)+'</label>';
const tick22=(k,label)=>'<label class="check22"><input type="checkbox" data-d22="'+k+'" id="d22-'+k+'" '+(desk22.d[k]?'checked':'')+'>'+esc(label)+'</label>';
const link22=(k,label,extra='',primary=false)=>navButton(k,label,primary?'primary':'quiet',extra);
const action22=(l,i)=>link22('step22',l,'data-index="'+i+'"');
const many22=(list,fn)=>list.map(fn).join('');
const note22=(s,bad=false)=>'<div class="msg22'+(bad?' bad22':'')+'">'+esc(s)+'</div>';
const details22=(title,body,open=false)=>'<details class="more22" '+(open?'open':'')+'><summary>'+esc(title)+'</summary>'+body+'</details>';
const hasPan22=j=>j.rows.some(r=>r.pan);
const locked22=({j,d})=>!!(d.fact||d.mass||j.ids.some(id=>d['lab'+id]));
const order22=(j,x)=>j.before?x.bath:x.end;
function desc22(j){
  return (j.quick?'Справочный подбор · '+(j.original?'возврат разрешён':'без возврата')+' · стенка '+j.wall.toLowerCase()+(!j.confirmed&&!desk22.d.wallOK?' для сравнения':''):'По партиям'+(j.demo?' · учебный пример':'')+(j.base?' · остаток '+f(j.base,6)+' кг':''))+' · цель '+(j.before?'в печи':hasPan22(j)?'после обработки':'по расплаву');
}
function open22(top=false){
  desk22.ladle24=null;
  desk22.review23=null;
  const v=desk22,{d,j,tab}=v,scroll=$('workPanel').scrollTop;
  const buttons=['Загрузка и цены','Навески и состав','Проба и доводка'];
  const resume=memory22||remembering&&getData('heat22',null);
  const heading='<div class="sub22">'+esc(desc22(j))+'</div>'+
    '<nav aria-label="Этапы плавки">'+many22(buttons,(name,i)=>link22('step22',name,'data-index="'+i+'" aria-pressed="'+(i===tab)+'"'))+'</nav>';
  const foot='<footer><div class="row22">'+link22('export22','Сохранить плавку','id="export22"',true)+link22('read22','Открыть')+
    link22('excel22','Excel','id="excel22"')+link22('paper22','Печать','id="paper22"')+'</div><small id="saved22">'+(v.saved?(v.persisted?'Черновик в этом браузере':'Только в этой вкладке'):v.loaded?'Плавка восстановлена':'Данные остаются на устройстве')+'</small></footer>';
  panel(j.grade+' · '+f(j.target,6)+' кг','<section id="desk22">'+heading+
    (resume&&!v.saved&&!v.loaded?'<div class="resume22">Есть сохранённая плавка '+link22('resume22','Продолжить расчёт')+'</div>':'')+
    '<div id="top22" aria-live="polite"></div><div id="mistake22" role="alert"></div>'+
    (tab===0?lots22(v):tab===1?cases22(v):lab22(v))+
    '<div id="event22" role="status"></div><div class="end22">'+
    (j.quick&&!v.loaded?link22('pick22','Изменить подбор'):'')+link22('close','К заданию')+
    '<small>'+(j.quick?'Свойства ВЧ, остаточный Mg, S, P и структура не подтверждены. ':'')+'Проверяйте по технологии цеха.</small></div>'+foot+'</section>');
  update22();
  if(!top)$('workPanel').scrollTop=scroll;
}
function lots22(v){
  const {j,d}=v,locked=locked22(v);
  const lines=many22(j.rows,(r,i)=>'<div class="charge22"><span><b>'+esc(r.name)+'</b><small>'+(r.pan?'Ковш':'Печь')+' · план '+esc(r.masses[0])+' кг'+(r.stock?' · запас '+esc(r.stock)+' кг':'')+'</small></span>'+box22('w'+i,r.name+', кг','',false,locked?'readonly':'')+box22('price'+i,r.name+', ₽/кг','—')+'</div>');
  const assays=many22(j.rows,(r,i)=>{
    const ids=Object.keys(r.chem);
    return ids.length?'<div class="chem22"><b>'+esc(r.name)+'</b><div class="form22">'+many22(ids,id=>text22('a'+i+id,id+', %',bounds21(r.chem[id],6)))+'</div></div>':'';
  });
  return '<div class="two22"><div><h3>Загрузка и цены</h3><div class="charge22 head22"><span>Материал</span><span>Масса, кг</span><span>₽/кг</span></div>'+lines+
    '<div id="bill22"></div>'+details22('Состав партий, %','<p>Пусто — весь интервал. Введите анализ партии в пределах справочного состава.</p>'+assays)+'</div><div>'+
    '<h3>Задание и весы</h3><div class="form22">'+text22('heat','Номер плавки','По журналу',true)+text22('step','Шаг в печь, кг','Без округления')+(hasPan22(j)?text22('panStep','Шаг в ковш, кг','Без округления'):'')+'</div>'+
    tick22('fact','Зафиксировать фактические навески')+
    (locked?note22('Загрузка защищена. Для изменения снимите отметку факта и очистите пробу.'):'<p>Новый вариант сначала появится для сравнения. Исходные навески останутся на месте.</p><div class="row22">'+link22('protect22','Компенсировать нехватку','',true)+link22('round22','Округлить по весам')+'<button type="button" data-eco31="work" class="quiet">Экономичная шихта</button>'+'</div>')+
    '<div class="row22">'+
    (!locked&&j.quick?link22('low22','Меньше шихты')+link22('high22','Больше шихты'):'')+(!locked&&v.undo?link22('undo22','Отменить замену'):'')+'</div>'+
    '<div id="loadStatus22"></div>'+action22('Сравнить сценарии →',1)+'</div></div>';
}
function cases22(v){
  const {j,d}=v;
  const fields=list=>'<div class="matrix22 fields22">'+many22(list,g=>'<div><span>'+esc(g.label)+', %</span>'+many22(titles22,(t,i)=>box22(i+'_'+g.key,g.label+' · '+t,g.optional?'—':''))+'</div>')+'</div>';
  const pan=j.fields.filter(g=>g.section==='Ковш'),other=j.fields.filter(g=>g.section==='Усвоение по партиям');
  const brief='<div class="headstrip23"><span id="loads22"></span><span id="advice23"></span></div><div id="boardSlot23"></div><div class="tools23" id="primary23"></div>';
  const cover=pan.length?'<div id="panInput24" class="section22"><h3>Переход в ковше</h3>'+tick22('mode','Разные коэффициенты по сценариям')+
    (d.mode?fields(pan):'<div class="form22">'+many22(pan,g=>text22('1_'+g.key,g.label+', %','Неизвестно'))+'</div>')+
    '<p>'+(j.quick?'У пригруза учитывается только масса. ':'')+'Выход — какая часть массы добавки останется в металле. Усвоение Si — какая часть её кремния перейдёт в расплав. Пусто — все допустимые значения, 0 — перехода нет.</p></div>':'';
  return brief+'<div id="causes22"></div><div class="coef23"><h3>Коэффициенты печи</h3>'+link22('reset22','Вернуть коэффициенты')+'</div><div class="matrix22"><div class="head22"><span>Сценарий</span><span>А</span><span>Б</span><span>В</span></div></div>'+fields(j.fields.filter(g=>g.section==='Печь'))+
    (other.length?details22('Усвоение по партиям, %','<p>Пустые поля следуют за выходом материала.</p>'+fields(other)):'')+
    '<div class="explain22" id="swing22"></div>'+
    cover+'<div id="detail22"></div>';
}
function lab22(v){
  const {j,d}=v;
  return '<div class="two22"><div><h3>Проба из печи до обработки</h3><p>Укажите массу всего расплава в печи на момент отбора пробы и результаты её анализа. Навески уже учтены.</p>'+
    '<div class="form22">'+text22('lab','Номер пробы','По протоколу',true)+text22('mass','Масса расплава в печи, кг','По замеру')+
    '<label>Сравнить со сценарием<select id="d22-case" data-d22="case">'+many22(titles22,(s,i)=>'<option value="'+i+'" '+(+d.case===i?'selected':'')+'>Сценарий '+s+'</option>')+'</select></label>'+
    many22(j.ids,id=>text22('lab'+id,M.names[id]+' · '+id+', %','По анализу'))+'</div>'+
    details22('Вставить анализ или открыть файл','<p>Первая строка — обозначения элементов, вторая — результаты. Доли в процентах, для миллионных долей напишите ppm в заголовке.</p><textarea id="paste22" placeholder="'+esc(j.ids.join('; '))+'" aria-label="Строки протокола"></textarea><div class="row22">'+link22('paste22','Внести анализ')+link22('labFile22','XLSX или CSV')+'</div><input id="assay22" type="file" accept=".xlsx,.csv,.tsv,.txt" hidden>')+
    '<div id="signal22" role="status"></div><div id="measured22"></div>'+link22('clearSample22','Очистить пробу')+'</div><div>'+
    '<h3>Доводка до обработки</h3><p>Учитываются только разрешённые вами материалы. Укажите доступный остаток после загрузки, состав и переход в жидкий металл. Неизвестные значения заполнять нулями нельзя.</p>'+
    (j.quick&&!j.confirmed?tick22('wallOK','Подтверждаю диапазон толщины стенки по заказу · '+j.wall):'')+
    '<div class="form22">'+text22('stepLab','Шаг дозирования, кг','Без округления')+'</div>'+tick22('cost','Минимальная стоимость вместо массы')+
    many22([0,1,2],i=>{
      const k='u'+i;
      const from=d[k+'from'],r=from!==''?j.rows[+from]:null;
      const options=many22(j.rows,(row,n)=>row.pan?'':'<option value="'+n+'" '+(String(n)===from?'selected':'')+'>'+esc(row.name)+'</option>');
      return details22('Материал '+(i+1)+(d[k+'name']?' · '+d[k+'name']:''),'<label class="lotPick22">Взять из загрузки<select data-lot22="'+k+'" id="lot22-'+i+'"><option value="">Другая партия</option>'+options+'</select></label>'+
        (r?'<p>Проверьте остаток и анализ партии. Выход и усвоение при доводке указываются отдельно.</p>':'')+
        '<div class="form22">'+(r?'':text22(k+'name','Материал и партия','Обозначение',true))+text22(k+'stock','Остаток, кг')+text22(k+'y','Выход, %')+text22(k+'price','Цена, ₽/кг')+'</div>'+
        many22(j.ids,id=>'<div class="form22">'+text22(k+id,id+' в добавке, %',r?.chem[id]?bounds21(r.chem[id],5):'По анализу')+text22(k+'r'+id,'Усвоение '+id+', %')+'</div>')+link22('clearLot22','Очистить','data-index="'+i+'"'),i===0||!!d[k+'name']);
    })+
    link22('solve22','Рассчитать доводку','id="solve22"',true)+'<div id="answerLab22" role="status"></div></div></div>';
}


const risk22=(j,out)=>j.ids.filter(id=>out.some(x=>x.state[id]!=='ok'));
const line22=(l,r)=>'<div class="pair22"><span>'+esc(l)+'</span><b>'+esc(r)+'</b></div>';
const warn22=out=>[...new Set(out.flatMap(q=>q.warnings))];
function delta22(x){
  const [a,b]=x.delta;
  if(a>=-1e-7&&b<=1e-7)return 'Масса по заказу';
  if(b< -1e-7)return 'Не хватает '+qty22([-b,-a]);
  if(a>=.005)return 'Сверх заказа '+qty22([a,b]);
  return a< -1e-7?'Возможен недобор до '+f(-a,2)+' кг':'Запас до '+f(b,2)+' кг';
}
const free24=d=>({...d,...M.blank24()});
const gainName24=d=>d.how24==='scales'?'Оценка по взвешиванию':d.how24==='band'?'Диапазон пользователя':'По материалам';
const pct24=z=>bounds21(z.map(x=>x*100),4)+' %';
const kg24=n=>f21(n,n>0&&n<.005?6:2)+' кг';
const width24=r=>Math.max(0,r[1]-r[0]);
function condition24(j,x){
  const need=Math.max(0,j.target-x.bath[0]);
  if(j.before)return 'Заказ задан до обработки. Ковш влияет только на итоговую массу и состав.';
  if(x.end[1]<j.target-1e-7)return 'Даже при максимальном выходе не хватит '+kg24(j.target-x.end[1])+'.';
  if(x.end[0]>=j.target-1e-7)return 'Массы достаточно при любом выходе в этом диапазоне.';
  if(need>x.gain[1]+1e-7)return 'При минимальной массе расплава в печи не хватит как минимум '+kg24(need-x.gain[1])+'.';
  return 'При минимальной массе расплава в печи в металл должно перейти '+kg24(need)+' из '+kg24(x.ladle)+' добавок.';
}
function threshold24(j,t){
  if(j.before)return '';
  const lows=t.out.map(x=>x.bath[0]),mass=Math.min(...lows),total=t.out[1].ladle;
  const need=Math.max(0,j.target-mass);
  const worstGap=Math.max(0,...t.out.map(x=>j.target-x.end[0]));
  if(worstGap<1e-7)return 'По массе заказ покрыт во всех трёх сценариях.';
  if(need>total+1e-7)return 'При минимальной массе расплава из печи даже при полном переходе добавок не хватит '+kg24(need-total)+'.';
  if(t.out.some(x=>x.end[0]<j.target-1e-7&&x.bath[0]+x.gain[1]<j.target-1e-7))return 'При заданных границах ковша часть сценариев не покрывает заказ. Пересчитайте навески.';
  const up=(v,p)=>f21(Math.ceil(v*10**p-1e-8)/10**p,p);
  return 'Чтобы покрыть заказ при минимальной массе из печи, в металле должно остаться не менее '+up(need,3)+' кг из '+f21(total,3)+' кг добавок. Порог выхода смеси — '+up(100*need/total,2)+' %. Фактический выход смеси нужно проверить отдельно.';
}
function showLadle24(v,tab=''){
  if(!v.t||!hasPan22(v.j))return;
  const {j,d}=v;
  if(!v.ladle24){
    const basis=M.forecast22(j,free24(d));
    v.ladle24={draft:{...d},basis};
  }
  const s=v.ladle24;
  s.tab=tab||d.how24||'band';
  const raw=s.basis.out[1],x=v.t.out[1],width=width24(x.end),pan=width24(x.gain);
  const parts=raw.parts.filter(g=>g.pan).map(g=>{
    const z=g.points.map(q=>q.w);
    return {r:j.rows[g.i],m:raw.kg[g.i],span:Math.max(...z)-Math.min(...z)};
  }).sort((a,b)=>b.span-a.span);
  const head='<div class="cause24"><div><span>Вклад добавок · Б</span><b>'+kg24(pan)+'</b></div><div><span>Общий разброс · Б</span><b>'+kg24(width)+'</b></div><div><span>Доля в разбросе</span><b>'+(width>1e-8?f21(Math.min(100,100*pan/width),1)+' %':'Разброса нет')+'</b></div></div>';
  const bars=many22(parts,o=>'<div class="portion24"><span>'+esc(o.r.name)+'</span><i><em style="width:'+(width24(raw.gain)>1e-9?Math.min(100,100*o.span/width24(raw.gain)):0).toFixed(3)+'%"></em></i><b>'+kg24(o.span)+'</b></div>');
  const info='<div class="origin24"><h3>От чего зависит разброс массы</h3><p>Вклад каждого материала до общей поправки, кг</p>'+bars+
   '<div class="why24"><b>Заказ '+kg24(j.target)+'</b><p><b>Базовый сценарий Б</b><br>'+esc(condition24(j,x))+'</p>'+
   (j.before?'':'<p><b>По всем сценариям</b><br>'+esc(threshold24(j,v.t))+'</p>')+'</div>'+
   '<p>Учитывайте все добавки, включая пригруз. Общий выход — доля их суммарной массы, оставшаяся в металле. Усвоение магния или кремния оценивают отдельно.</p>'+
   link22('individual22','Указать выход по материалам →')+'</div>';
  const field=(k,label,hint)=>'<label for="pan-'+k+'">'+label+'<input id="pan-'+k+'" data-pan24="'+k+'" type="text" inputmode="decimal" maxlength="16" autocomplete="off" placeholder="'+esc(hint)+'" value="'+esc(s.draft[k])+'"></label>';
  const tabBtn=(key,text)=>link22('panWay22',text,'data-pway="'+key+'" aria-pressed="'+(s.tab===key)+'"');
  const percent='<p>Какая доля массы добавок с пригрузом останется в металле? Введите проверенный диапазон или одно значение в оба поля.</p><div class="pair24">'+field('min24','Минимум, %','От 0 до 100')+field('max24','Максимум, %','От 0 до 100')+'</div>';
  const measured='<p>Используйте данные сопоставимой плавки. Обе массы металла измеряйте на одних весах без учёта тары и шлака. Укажите предел абсолютной погрешности разности масс.</p><div class="pair24">'+
    field('pre24','До обработки, кг','Масса металла')+field('post24','После обработки, кг','Масса металла')+
    field('dose24','Добавки с пригрузом, кг','Общая навеска')+field('err24','Погрешность разности масс, кг','По данным весов')+'</div>'+
    '<label class="consent24"><input type="checkbox" data-pan24="same24" id="pan-same24" '+(s.draft.same24?'checked':'')+'><span>Состав смеси и процесс сопоставимы. Другие потери и поступления металла исключены из разности масс.</span></label>';
  const right='<div class="source24"><h3>Общий выход добавок</h3><div class="choose24">'+tabBtn('band','Диапазон, %')+tabBtn('scales','По взвешиванию')+'</div>'+
    (s.tab==='band'?percent:measured)+'<div id="livePan24" aria-live="polite"></div></div>';
  const body='<div class="sub22">'+esc(j.grade)+' · '+kg24(j.target)+' · '+(v.t.joint?gainName24(d)+' · '+pct24(v.t.joint):'Без общего ограничения')+'</div>'+head+
    '<div class="grid24">'+info+right+'</div><div class="accept23 bottom24">'+link22('usePan22','Применить к расчёту','id="savePan24" disabled',true)+
    link22('backPan22','Отмена')+(v.t.joint?link22('clearPan22','Убрать общий выход'):'')+'<small>Навески сохранятся</small></div>';
  panel('Уточнить выход добавок','<section id="desk22" class="pan24">'+body+'</section>');
  updateLadle24(v);
}
function updateLadle24(v){
  const s=v.ladle24,{j,d}=v;
  s.next=null;
  button('savePan24',true);
  const band=s.tab==='band',keys=band?['min24','max24']:['pre24','post24','dose24','err24','same24'];
  if(!keys.some(k=>s.draft[k])){
    html('livePan24','<div class="prompt24">Нет проверенных данных? Оставьте поля пустыми и нажмите «Отмена». Сохранится текущий прогноз.</div>');return;
  }
  const next=free24(d);next.how24=s.tab;
  for(const k of keys)next[k]=s.draft[k];
  try{
    const t=M.forecast22(j,next),base=s.basis.out[1],x=t.out[1];
    const oldW=width24(base.end),newW=width24(x.end);
    const min=Math.min(...t.out.map(q=>order22(j,q)[0])),missing=Math.max(0,j.target-min);
    const message=missing>1e-7?'Недобор '+effect23(missing):'Недобора нет';
    const risk=riskText23(j,t);
    const preview='<div class="out24">'+line22('Общий выход',pct24(t.joint))+
      line22('Разброс по Б без поправки и с ней',kg24(oldW)+' → '+kg24(newW))+
      line22('После обработки в сценарии Б',qty22(x.end))+line22(j.before?'А, Б и В до обработки':'А, Б и В после обработки',message)+
      (risk?'<small>Проверить состав · '+esc(risk)+'</small>':'')+
      (oldW-newW<1e-7?'<small>В сценарии Б эта граница не сужает прогноз.</small>':'')+
      (!band?'<small>Оценка одной плавки. Разброс между плавками нужно оценивать отдельно.</small>':'')+'</div>';
    html('livePan24',preview);
    s.next=next;button('savePan24',false);
  }catch(e){html('livePan24',note22(e.message,true));}
}
$('workPanel').addEventListener('input',e=>{
  const key=e.target.dataset.pan24,v=desk22;
  if(!key||!v?.ladle24||!Object.hasOwn(M.blank24(),key))return;
  v.ladle24.draft[key]=e.target.type==='checkbox'?(e.target.checked?'1':''):e.target.value.trim();
  updateLadle24(v);
});
function include24(v,next){
  if(!next)return;
  M.forecast22(v.j,next);
  v.d=next;v.policy23='';v.solution=null;v.saved=true;v.tab=1;v.ladle24=null;
  store22(v);open22(true);
}
function panReport24(v,sumRows){
  const {d,j,t}=v,b=t.out[1],m=t.out.map(x=>order22(j,x)[0]),lo=Math.min(...m),hi=Math.max(...t.out.map(x=>order22(j,x)[1]));
  sumRows.push(['Все сценарии, кг',qty22([lo,hi],4)],['Минимум в сценарии',titles22.filter((_,i)=>Math.abs(m[i]-lo)<1e-7).join(', ')]);
  if(!v.policy23||!v.undo)sumRows.push(['Недобор до, кг',Math.max(0,j.target-lo)],['Избыток до, кг',Math.max(0,hi-j.target)]);
  if(!hasPan22(j))return;
  sumRows.push(['Общий выход добавок',t.joint?gainName24(d)+' · '+pct24(t.joint):'Без общей поправки'],['Вклад добавок в разброс массы в сценарии Б, кг',width24(b.gain)]);
  if(!t.joint)return;
  sumRows.push(['Масса после обработки без общей поправки в сценарии Б, кг',qty22(b.bath.map((x,i)=>x+b.rawGain[i]),4)],['Условия','Выход по массе применён ко всем сценариям. Проверьте его при изменении смеси.']);
  if(d.how24==='scales'){
    sumRows.push(['Контроль до обработки, кг',K.n(d.pre24)],['Контроль после обработки, кг',K.n(d.post24)],['Добавки с пригрузом, кг',K.n(d.dose24)],['Погрешность разности масс, кг',K.n(d.err24)],['Контрольная плавка','Пользователь подтвердил сопоставимость. Влияние разброса между плавками не оценено.']);
  }
}

function summary24(v){
  const {j,t}=v,b=t.out[1],rows=t.out,withPan=hasPan22(j),after=withPan&&!j.before;
  const lo=Math.min(...rows.map(x=>order22(j,x)[0])),hi=Math.max(...rows.map(x=>order22(j,x)[1]));
  const bad=titles22.filter((_,i)=>Math.abs(order22(j,rows[i])[0]-lo)<1e-7);
  const highCases=titles22.filter((_,i)=>Math.abs(order22(j,rows[i])[1]-hi)<1e-7);
  const gap=Math.max(0,j.target-lo),extra=Math.max(0,hi-j.target);
  const range=b.gain[1]-b.gain[0],what=after?'после обработки':j.before?'в печи':'расплав';
  const kg=kg24;
  const delta=gap>1e-7?'Недобор '+effect23(gap):'Недобора нет';
  const note='Минимум '+kg(lo)+' ('+bad.join(', ')+')'+(extra>1e-7?' · избыток '+effect23(extra)+' ('+highCases.join(', ')+')':'');
  const lower=order22(j,b)[0]-j.target;
  const summary=lower< -1e-7?'До массы заказа может не хватить '+kg(-lower):lower<.005?'Минимум совпадает с заказом':'Минимальный запас '+kg(lower);
  const last=withPan?'<div class="lever24"><span>'+(t.joint?'Выход добавок · '+pct24(t.joint):'Разброс из-за добавок · Б')+'</span><strong>'+(t.joint?'Разброс Б · ':'')+esc(kg(range))+'</strong>'+link22('clarify22',t.joint?'Изменить выход добавок →':'Уточнить выход добавок →','id="clarify24"')+'</div>':
   '<div><span>Состав по А, Б и В</span><strong>'+esc(risk22(j,rows).length?'Проверить '+risk22(j,rows).join(', '):'В пределах')+'</strong></div>';
  return '<div class="hero22 hero24"><div class="limit24 '+(gap>1e-7?'short24':'safe24')+'"><span>По всем сценариям · '+what+'</span><b>'+esc(delta)+'</b><span>'+esc(note)+'</span></div>'+
    '<div class="mid24"><span>Базовый сценарий Б · '+what+'</span><b>'+qty22(order22(j,b))+'</b><span>'+esc(summary)+'</span></div>'+last+'</div>';
}

function hero22(v){
  const {j,t,d}=v,i=v.tab===2?+d.case:1,probe=v.tab===2&&v.trial,x=probe?.x||t.out[i],pan=hasPan22(j);
  if(v.tab!==2)return summary24(v);
  const risks=risk22(j,[x]);
  const range=x.gain[1]-x.gain[0],bath=x.bath[1]-x.bath[0];
  let reason=pan&&range>bath+.000001?'Разброс из-за добавок составляет '+f(range,2)+' кг. Уточните выход добавок.':bath>.001?'Разброс в печи '+f(bath,2)+' кг. Уточните анализ сырья.':'';
  if(probe)reason=pan?'Анализ до обработки. Навески добавок в ковш сохранены.':'Измеренные значения до доводки.';
  if(v.tab===2&&!v.trial)reason='Показан план. Для расчёта по пробе нужны масса расплава и анализ.';
  return '<div class="hero22"><div><span>'+(probe?'По пробе':'Сценарий '+titles22[i])+' · '+(j.before?'в печи':pan?'после обработки':'расплав')+'</span><b>'+qty22(order22(j,x))+'</b></div><div><strong>'+esc(delta22(x))+'</strong><span>'+esc(reason)+'</span></div><div><span>'+(pan?'Состав после обработки':'Состав расплава')+'</span><strong>'+(risks.length?'Проверить '+risks.join(', '):'В заданных пределах')+'</strong></div></div>';
}
function matrix22(v){
  const {j,d,t}=v,out=t.out;
  const m=out.map(x=>order22(j,x)[0]);
  const byMass=i=>i===1?'Базовый':Math.max(...m)-Math.min(...m)<.000001?'':m[i]===Math.max(...m)?'Благоприятный':m[i]===Math.min(...m)?'Неблагоприятный':'Для сравнения';
  const row=(name,cell,cls='',hint='')=>'<div class="'+cls+'"><span>'+esc(name)+(hint?'<small>'+esc(hint)+'</small>':'')+'</span>'+many22(out,(x,i)=>'<span>'+cell(x,i)+'</span>')+'</div>';
  return '<div class="matrix22">'+row('Сценарий',(x,i)=>'<b>'+titles22[i]+'</b> <em>'+byMass(i)+'</em>','head22','По нижней массе')+
    row('В печи, кг',x=>bounds21(x.bath),j.before||!hasPan22(j)?'target22':'')+
    (hasPan22(j)?row('После обработки, кг',x=>bounds21(x.end),j.before?'':'target22'):'')+
    row('К заказу, кг',x=>diff21(x.delta))+
    many22(j.ids,id=>row(M.names[id]+' · '+id,x=>'<b class="state22 '+x.state[id]+'">'+bounds21(x.after[id],j.limits[id][1]<.1?5:3)+'</b><small class="'+x.state[id]+'">'+(x.state[id]==='risk'?'Есть риск':notes20[x.state[id]])+'</small>','chemRow22',bounds21(j.limits[id],5)+' %'))+'</div>';
}
function grouped22(out){
  const warnings=warn22(out),groups=new Map();
  for(const text of warnings){
    const cases=titles22.filter((_,i)=>out[i].warnings.includes(text)).join(', ');
    const tag=text.match(/^(.*?) — проверьте шаг весов( ковша)?\.$/);
    const label=tag?'Проверьте шаг весов'+(tag[2]||''):'';
    const key=cases+'|'+(label||text);
    if(!groups.has(key))groups.set(key,{cases,body:label||text,list:[]});
    if(tag)groups.get(key).list.push(tag[1]);
  }
  return [...groups.values()].map(({cases,body,list})=>[cases,body+(list.length?' для '+list.join(', ')+'.':'')]);
}
function effects22(v){
  const {t,j}=v,out=t.out;
  const signed=z=>Math.abs(z[0]-z[1])<1e-7?signed21(z[0],3):signed21(z[0],3)+' / '+signed21(z[1],3);
  const changes=t.moves.map(({label,diff,key})=>'<div><span>'+esc(label)+'</span>'+many22([0,1],i=>'<span>'+(diff[i]?signed(diff[i].mass):'Связанные поля')+'</span>')+'</div>');
  const first=t.moves.find(m=>m.impact>1e-7),side=first&&first.diff.findIndex(x=>x&&x.mass.some(y=>Math.abs(y)>=first.impact-1e-8));
  let why='Коэффициенты не меняют массу заказа между сравниваемыми вариантами.';
  if(first){
    const k=side?2:0;
    why=first.label+' с '+(t.ps[1][first.key]||'неизвестного значения')+' до '+(t.ps[k][first.key]||'неизвестного значения')+' % меняет выход на '+diff21(first.diff[side].mass)+' кг.';
  }
  const active=changes.length?details22('Влияние каждого коэффициента','<p>По одному меняем значение в Б. Две цифры через косую черту — сдвиги нижней и верхней границ. Влияния не складываются.</p><div class="impact22"><div class="head22"><span>Меняем только</span><span>Б → А, кг</span><span>Б → В, кг</span></div>'+changes.join('')+'</div>'):'';
  const w=grouped22(out);
  return note22(why)+active+(w.length?details22('Ограничения расчёта · '+w.length,many22(w,([c,text])=>note22(c+' · '+text,true)),true):'');
}
function detail22(v){
  const {j,t}=v;
  const full=(label,key)=>'<div><span>'+esc(label)+'</span>'+many22(t.out,q=>'<span>'+bounds21(q[key],4)+'</span>')+'</div>';
  return details22('Баланс массы и состав в печи','<div class="matrix22"><div class="head22"><span>Расчёт</span><span>А</span><span>Б</span><span>В</span></div>'+
    full('В печи, кг','bath')+full('Из ковша, кг','gain')+full('Потери, кг','loss')+
    many22(j.ids,id=>'<div><span>'+id+' в печи, %</span>'+many22(t.out,q=>'<span>'+bounds21(q.before[id],4)+'</span>')+'</div>')+
    many22(j.rows,(r,i)=>r.pan?'<div><span>'+esc(r.name)+', кг/т</span>'+many22(t.out,q=>'<span>'+bounds21(q.doses[i],3)+'</span>')+'</div>':'')+'</div>')+
    '<p>'+(j.quick?'Исходный Б использует середины справочных интервалов печи или ваши значения. ':'')+'Диапазоны учитывают неопределённость входных данных. Крайние значения разных строк могут соответствовать разным условиям. Сценарии оцениваются только по массе.</p>';
}
function loadInfo22(v){
  const {j,t,d}=v,x=t.out[1],{cost,unknown}=t.cost;
  const risks=risk22(j,t.out);
  html('bill22',line22('Печь',f(x.furnace,6)+' кг')+(hasPan22(j)?line22('Ковш',f(x.ladle,6)+' кг'):'')+
    (unknown?'<p>Для стоимости укажите цены ещё по '+unknown+' поз. Пустая цена не равна нулю.</p>':line22('Стоимость загрузки',f(cost,2)+' ₽')+line22('На тонну по Б',bounds21([1000*cost/x.end[1],1000*cost/x.end[0]],2)+' ₽')+(j.base?'<p>Без стоимости остатка в печи.</p>':'')));
  html('loadStatus22',line22('Масса по Б',qty22(order22(j,x)))+
    (risks.length?note22('Проверьте состав в сценариях по '+risks.join(', ')+'.',true):'')+many22(grouped22(t.out),([c,text])=>note22(c+' · '+text,true)));
}
const labels23={economy:'Минимальный перерасход',protect:'Максимальная защита',round:'Округление по весам'};
const policy23=key=>['economy','protect','round'].includes(key)?key:'';
const stage23=j=>j.before?'до обработки':hasPan22(j)?'после обработки':'по расплаву';
function weigh23(x){
  return f21(x,x>0&&x<.01?6:3);
}
function quantity23(value,klass=''){
  return '<span class="'+klass+'" title="'+esc(f21(value,6)+' кг')+'">'+esc(weigh23(value))+'</span>';
}
function loads23(j,t,prior,proposed){
  const recent=t.out[1],past=prior?.out[1];
  const pack=pan=>{
    const list=j.rows.map((row,i)=>({row,i})).filter(z=>!!z.row.pan===pan);
    if(!list.length)return '';
    const mode=pan?'ladle':'furnace';
    const line=(title,old,x,head=false)=>'<div class="massline23'+(head?' sum23':'')+'"><span>'+esc(title)+'</span>'+
      (past?quantity23(old,'previous23'):'')+quantity23(x,'actual23')+'</div>';
    return line(pan?'В ковш':'В печь',past?.[mode],recent[mode],true)+
      many22(list,({row,i})=>line(row.name,past?.kg[i],recent.kg[i]));
  };
  return '<div class="masslist23 '+(past?'diff23':'')+'"><div class="massline23 topic23"><b>Навески, кг</b>'+
    (past?'<span>Было</span><span>'+(proposed?'Станет':'Сейчас')+'</span>':'<span>Масса</span>')+'</div>'+
    (j.base?line22('Остаток в печи',weigh23(j.base)+' кг'):'')+pack(false)+pack(true)+
    '<div class="massline23 total23"><b>Вся загрузка</b>'+(past?quantity23(past.furnace+past.ladle,'previous23'):'')+quantity23(recent.furnace+recent.ladle,'actual23')+'</div></div>';
}
function board23(v,t,old,preview=false){
  const j=v.j,prior=old?{out:[null,{furnace:0,ladle:0,kg:[]}]}:null;
  if(old)for(const [i,row] of j.rows.entries()){
    const n=K.n(old['w'+i]),b=prior.out[1];
    b.kg.push(n);b[row.pan?'ladle':'furnace']+=n;
  }
  return '<div class="board23">'+loads23(j,t,prior,preview)+
    '<div class="prediction23"><div class="cap23"><b>Прогноз состава, %</b><span>'+(hasPan22(j)?'После обработки':'Жидкий металл')+'</span></div>'+
    '<div id="compare22">'+matrix22({...v,t})+'</div></div></div>';
}
function riskText23(j,t){
  return risk22(j,t.out).map(id=>id+' ('+titles22.filter((_,i)=>t.out[i].state[id]!=='ok').join(', ')+')').join(' · ');
}
function updateBoard23(v){
  const {j,d,t}=v,x=t.out[1],locked=locked22(v),policy=policy23(v.policy23);
  const prior=policy&&v.undo;
  const gap=Math.max(0,...t.out.map(q=>-q.delta[0]));
  const achieved=gap<1e-7;
  const state=d.fact?'Фактические навески':policy?labels23[policy]:'Фиксированные навески';
  html('loads22','<b>'+esc(state)+'</b> · в печь '+weigh23(x.furnace)+' кг'+(hasPan22(j)?' · в ковш '+weigh23(x.ladle)+' кг':''));
  html('boardSlot23',board23(v,t,prior));
  const reasons=riskText23(j,t);
  const caption=locked?'Зафиксировано':prior&&policy!=='round'?'Сравнить варианты':achieved?'Недобора нет':'Компенсировать нехватку';
  html('primary23',link22('goProtect22',caption,'id="choose23" '+(locked||achieved&&(!prior||policy==='round')?'disabled':''),true)+
    (!locked&&v.undo?link22('undo22','Отменить замену'):'')+
    action22(locked?'Проверить навески':'Изменить навески',0)+action22('Внести пробу →',2));
  html('advice23',reasons?'<span><b>Риск по составу</b> · '+esc(reasons)+'</span>':'<span>Проверенные элементы в пределах ориентиров.</span>');
}
function effect23(n,unit=' кг'){
  if(n>1e-7&&n<.005)return 'менее 0,005'+unit;
  return 'до '+f21(n,2)+unit;
}
function choiceCard23(r,selected,j){
  const name=labels23[r.kind],basis=r.kind==='protect'?'По нижней границе А, Б и В':'По нижней границе Б';
  const line=(type,l,val)=>'<span class="metric23 '+type+'"><span>'+esc(l)+'</span><b>'+esc(val)+'</b></span>';
  const detail=r.error?'<span class="choiceError23">'+esc(r.error)+'</span>':
    '<span class="extra23">'+esc(signed21(r.extra,3))+' кг <small>к загрузке</small></span>'+
    line(r.gap>1e-7?'miss23':'ok23','Недобор',r.gap>1e-7?effect23(r.gap):'нет')+
    line('','Избыток',r.excess>1e-7?effect23(r.excess):'нет')+
    (r.issues.length?'<span class="choiceError23">Есть ограничения</span>':'');
  return '<button class="select23" type="button" data-ui="choosePlan22" data-kind="'+r.kind+'" aria-pressed="'+(r.kind===selected)+'" '+(r.error?'disabled':'')+'>'+
    '<span class="option23"><i aria-hidden="true"></i><b>'+esc(name)+'</b></span><span class="scope23">'+basis+'</span>'+detail+'</button>';
}
function proposal22(v,kind){
  if(locked22(v)||!v.t)return;
  const recheck=kind!=='round'&&v.undo&&['protect','economy'].includes(v.policy23);
  const base={...v.d};
  if(recheck)for(const i of v.j.rows.keys())base['w'+i]=v.undo['w'+i];
  const current=recheck?M.forecast22(v.j,base):v.t;
  const options=(kind==='round'?['round']:['economy','protect']).map(key=>{
    try{return M.change22(v.j,base,current,key);}
    catch(e){return {kind:key,error:e.message};}
  });
  const right=options.find(o=>o.kind===(recheck?v.policy23:kind)&&!o.error&&!o.issues.length)||
    options.find(o=>!o.error&&!o.issues.length)||options.find(o=>!o.error);
  v.review23={options,base,current,selected:right?.kind||'',recheck};
  showOffer23(v,true);
}
function showOffer23(v,top=false){
  const {j,d,review23:r}=v,round=r.options[0].kind==='round';
  const option=r.options.find(o=>o.kind===r.selected&&!o.error);
  v.offer=option||null;
  const header='<div class="intro23"><div><b>'+(round?'Проверка после округления':'Компенсация недобора')+'</b><span>Вариант до загрузки · '+esc(stage23(j))+'</span></div>'+
    '<span class="preview23">Предпросмотр</span></div>';
  const cards=round?'':'<div class="cards23" role="group" aria-label="Цель компенсации">'+many22(r.options,item=>choiceCard23(item,r.selected,j))+'</div>';
  let content='';
  if(option){
    const {next,issues,extra}=option,crit=riskText23(j,next);
    const cost=next.cost.unknown||r.current.cost.unknown?'':' · стоимость '+signed21(next.cost.cost-r.current.cost.cost,2)+' ₽';
    const same=next.w.every((x,i)=>K.n(x)===K.n(d['w'+i]));
    const status=round?'Изменение загрузки '+signed21(extra,3)+' кг':'Все сценарии · '+qty22([option.min,option.max],3);
    const already=same&&(round||v.policy23===option.kind);
    const blocked=issues.some(s=>!/Расход в кг/.test(s));
    const price='<div class="cost23"><b>'+esc(status)+'</b>'+esc(cost)+'</div>';
    const signal='<div class="signal23 '+(crit?'warn23':'')+'">'+(crit?'Проверьте состав · '+esc(crit):'Проверенные элементы в пределах ориентиров.')+'</div>';
    const restriction=many22(issues,w=>note22(w,true));
    content=price+signal+restriction+board23(v,next,r.base,true)+
      '<p class="basis23">'+(round?'Округление к ближайшему делению.':'Навески в печь изменяются пропорционально. Для ковша проверяется расход на тонну. Пределы рассчитаны только для заданных сценариев.')+
      (!d.step&&(!hasPan22(j)||!d.panStep)?' Шаг весов не задан.':'')+
      (next.joint?' Общий выход добавок '+pct24(next.joint)+'. Проверьте его применимость к новым навескам.':'')+
      (j.quick?' Свойства ВЧ требуют проверки.':'')+'</p>'+
      '<div class="accept23">'+link22('apply22',already?'Навески совпадают':'Применить новые навески','id="apply22" '+(blocked||already?'disabled':''),true)+
      link22('cancel22','Отмена')+'<small>'+(blocked?'Устраните ограничения.':'До применения загрузка сохранена.')+'</small></div>';
  }else content=(round?note22(r.options[0].error,true):'')+link22('cancel22','Отмена');
  const title=j.grade+' · '+f(j.target,6)+' кг';
  const body='<div id="proposal22">'+header+cards+content+'</div>';
  if(top)panel(title,'<section id="desk22" class="previewMode23">'+body+'</section>');
  else{
    const saved=$('workPanel').scrollTop;
    html('desk22',body);
    const focus=$('desk22').querySelector('[data-kind="'+r.selected+'"]');
    if(focus)focus.focus({preventScroll:true});
    $('workPanel').scrollTop=saved;
  }
}
function applyChoice23(v){
  const offer=v.offer,review=v.review23;
  if(!review||!offer||locked22(v)||!$('apply22')||$('apply22').disabled)return;
  const repeat=M.change22(v.j,review.base,review.current,offer.kind);
  fail22(JSON.stringify(repeat.next.w)===JSON.stringify(offer.next.w)&&!repeat.issues.some(s=>!/Расход в кг/.test(s)),'Проверьте навески повторно.');
  v.undo=clone(review.base);v.d=repeat.after;v.saved=true;v.tab=1;v.solution=null;
  v.policy23=offer.kind;
  store22(v);open22(true);
}

function measured22(v){
  const {j,d,t,trial}=v;
  if(!trial){html('measured22',note22(v.labError,!!d.mass));return;}
  const q=t.out[+d.case],x=trial.x;
  const deviation=(a,z,u,n)=>a<z[0]-1e-7?f21(z[0]-a,n)+u+' ниже диапазона':a>z[1]+1e-7?f21(a-z[1],n)+u+' выше диапазона':'В диапазоне';
  html('measured22','<h3>Проба и прогноз печи</h3>'+
    line22('Масса · '+qty22(q.bath),deviation(K.n(d.mass),q.bath,' кг',4))+
    many22(j.ids,id=>line22(id+' · '+bounds21(q.before[id],4)+' %',deviation(K.n(d['lab'+id]),q.before[id],' п. п.',4)))+
    '<h3>'+(hasPan22(j)?'Прогноз после обработки без доводки':'До доводки')+'</h3>'+checklist22(j,x)+(risk22(j,[x]).length?'':note22('По проверенным элементам доводка не требуется. Сверьте массу заказа и технологию обработки.')));
}
function checklist22(j,x){
  return line22('Итог',qty22(x.end,4))+
    many22(j.ids,id=>line22(id+' · '+bounds21(j.limits[id],5)+' %',bounds21(x.after[id],5)+' % · '+notes20[x.state[id]]))+
    note22(delta22(x))+many22(x.warnings,s=>note22(s,true));
}
function solve22(v,focus=true){
  v.solution=null;
  try{
    fail22(v.trial,v.labError||'Проверьте введённые данные.');
    if(!risk22(v.j,[v.trial.x]).length){
      html('answerLab22',note22('По проверенным элементам доводка не требуется. Проверьте остальные требования заказа.'));
      if(focus){store22(v);$('answerLab22').scrollIntoView({block:'nearest'});}return;
    }
    const s=v.solution=M.adjust22(v.j,v.d,v.trial);
    document.dispatchEvent(new Event('charge:calculated'));
    html('answerLab22','<h3>Проверка доводки</h3>'+
      (s.quantities.some(x=>K.n(x)>0)?many22(s.lots,(lot,i)=>line22(lot.name,s.quantities[i]+' кг')):note22('По проверенным элементам добавки не нужны.'))+
      (s.total==null?'':line22('Добавки',f(s.total,2)+' ₽'))+
      checklist22(v.j,s.final)+note22((s.exact?'':'Минимум не доказан. ')+'Расчёт по составу. Проверьте технологию обработки, массу и повторную пробу.',true));
  }catch(e){html('answerLab22',note22(e.message,true));}
  if(focus){store22(v);$('answerLab22').scrollIntoView({block:'nearest'});}
}
function update22(changed=false){
  const v=desk22,{j,d}=v;
  errPanel('');v.offer=null;v.t=null;v.trial=null;
  if(changed){v.solution=null;v.saved=true;store22(v);}
  const wasOpen=$('causes22')?.querySelector('details')?.open,impactOpen=$('swing22')?.querySelector('details')?.open;
  for(const key of ['boardSlot23','primary23','advice23','causes22','mistake22','event22','proposal22','signal22','answerLab22','top22','loads22','compare22','swing22','detail22','bill22','loadStatus22','measured22'])if($(key))html(key,'');
  for(const el of $('desk22').querySelectorAll('[aria-invalid]'))el.removeAttribute('aria-invalid');
  try{
    const t=v.t=M.forecast22(j,d);
    document.dispatchEvent(new Event('charge:calculated'));
    try{v.trial=M.probe22(j,d);v.labError='';}
    catch(e){v.labError=e.message;}
    if(v.tab===1){
      updateBoard23(v);html('swing22',effects22(v));html('detail22',detail22(v));
      html('causes22',gaps22(v));
      if(wasOpen)$('causes22').querySelector('details').open=true;
      if(impactOpen&&$('swing22').querySelector('details'))$('swing22').querySelector('details').open=true;

    }else if(v.tab===0)loadInfo22(v);
    else{measured22(v);if(v.solution)solve22(v,false);}
    html('top22',hero22(v)+(t.joint?'<div class="used24">'+esc(gainName24(d))+' · '+pct24(t.joint)+' для А, Б и В. '+(d.how24==='scales'?'Одна плавка, без учёта разброса между плавками. ':'')+'При изменении смеси проверьте общий выход.</div>':''));
  }catch(e){
    v.t=null;const el=$('d22-'+e.control);
    if(el){el.setAttribute('aria-invalid','true');const g=el.closest('details');if(g)g.open=true;}
    html('mistake22',note22(e.message,true)+((!el?action22('К навескам',0)+action22('К коэффициентам',1):'')+(d.how24?link22('clearPan22','Убрать общий выход'):'')));
  }
  for(const key of ['excel22','paper22','solve22'])if($(key))button(key,!v.t);
}


function acceptLab22(rows){
  const v=desk22;
  fail22(rows.length===2,'Выберите одну пробу. Нужны заголовки и одна строка измерений.');
  const a=A.sample(rows,1,v.j.ids.map(id=>({id})));
  fail22(!a.missing.length,'В этой пробе отсутствуют '+a.missing.join(', ')+'. Предыдущие значения сохранены.');
  for(const id of v.j.ids)v.d['lab'+id]=$('d22-lab'+id).value=a.data[id];
  update22(true);
  const ignored=a.ignored.concat(a.other);
  html('signal22',note22('Внесены '+v.j.ids.join(', ')+'. Проверьте номер пробы и массу расплава в печи.'+(ignored.length?' Не использованы '+ignored.join(', ')+'.':'')));
}
$('workPanel').addEventListener('change',async e=>{
  if(e.target.dataset.lot22){
    const v=desk22,{d,j}=v,k=e.target.dataset.lot22,from=e.target.value,r=from!==''?j.rows[+from]:null;
    if(Object.keys(d).some(key=>key.startsWith(k)&&d[key])&&!confirm('Заменить эту строку доводки и очистить её коэффициенты?')){
      e.target.value=d[k+'from'];return;
    }
    for(const key of Object.keys(d))if(key.startsWith(k))d[key]='';
    if(r){
      d[k+'from']=from;d[k+'name']=r.name;d[k+'price']=d['price'+from];
      if(K.pct(r.stock,0,1000000)&&K.pct(d['w'+from],0,1000000))d[k+'stock']=raw22(Math.max(0,K.n(r.stock)-K.n(d['w'+from])));
      for(const id of j.ids){
        const t=r.chem[id];
        d[k+id]=d['a'+from+id]||(t&&t[0]===t[1]?raw22(t[0]):'');
      }
    }
    v.solution=null;v.saved=true;store22(v);open22();return;
  }
  if(e.target.id!=='assay22')return;
  const file=e.target.files[0],v=desk22;e.target.value='';
  if(!file)return;
  try{const rows=await A.load(file);if(v===desk22&&e.target.isConnected)acceptLab22(rows);}
  catch(err){if(v===desk22&&$('signal22'))html('signal22',note22(err.message,true));}
});
$('workPanel').addEventListener('input',e=>{
  const k=e.target.dataset.d22,v=desk22;
  if(!k||!v||!Object.hasOwn(v.d,k))return;
  const el=e.target,d=v.d,prior=d[k];
  if(/^(w\d+|a\d+\w+|step|panStep|mode|[012]_\w+)$/.test(k))v.policy23='';
  d[k]=el.type==='checkbox'?(el.checked?'1':''):el.value.trim();
  if(k==='mode'){
    const rows=v.j.fields.filter(g=>g.section==='Ковш');
    if(prior&&!d.mode&&rows.some(g=>[0,2].some(i=>d[i+'_'+g.key]!==d['1_'+g.key]))&&!confirm('Заменить коэффициенты ковша А и В значениями Б?')){
      d.mode=prior;el.checked=true;return;
    }
    for(const g of rows)for(const i of [0,2])d[i+'_'+g.key]=d['1_'+g.key];
  }
  if(!d.mode&&k.startsWith('1_l'))for(const n of [0,2])d[n+k.slice(1)]=d[k];
  update22(true);
  if(k==='mode'||k==='fact')open22();
});
function commit22(v,d){
  v.policy23="";
  v.undo=clone(v.d);v.d=d;v.saved=true;v.solution=null;
  store22(v);open22();
}
function do22(b){
  const k=b.dataset.ui;
  if(!k?.endsWith('22'))return false;
  const v=desk22;
  if(k==='launch22')start22();
  else if(k==='sheet22')start22(true);
  else if(k==='pro22')start22(true,true);
  else if(k==='resume22')restore22(memory22||getData('heat22',null));
  else if(!v||!$('desk22'))return false;
  else{
    const {j,d}=v;
    switch(k){
      case 'clarify22':showLadle24(v);break;
      case 'panWay22':showLadle24(v,b.dataset.pway);break;
      case 'usePan22':include24(v,v.ladle24?.next);break;
      case 'clearPan22':include24(v,free24(d));break;
      case 'backPan22':open22(true);break;
      case 'individual22':{
        v.tab=1;open22(true);
        const target=$('panInput24');
        if(target){
          target.setAttribute('tabindex','-1');target.focus({preventScroll:true});
          target.scrollIntoView({block:'center'});
        }
        break;
      }
      case 'focus22':{
        const field=$('d22-'+b.dataset.focus);
        if(field){field.focus({preventScroll:true});field.scrollIntoView({block:'center'});}
        break;
      }
      case 'pick22':open20();break;
      case 'step22':v.tab=+b.dataset.index;open22(true);break;
      case 'reset22':{
        const init=M.fields22(j),after=free24(d);
        for(const key in init)if(key==='mode'||/^[0-2]_/.test(key))after[key]=init[key];
        if(confirm('Вернуть начальные коэффициенты всех сценариев и снять общее ограничение ковша? Навески и проба сохранятся.')){v.policy23='';v.d=after;v.solution=null;v.saved=true;store22(v);open22();}
        break;
      }
      case 'high22':case 'low22':{
        if(locked22(v))break;
        const after=clone(d);j.rows.forEach((r,i)=>{after['w'+i]=r.masses[k==='high22'?1:0];});
        commit22(v,after);break;
      }
      case 'protect22':case 'round22':case 'goProtect22':
        if(locked22(v))break;
        
        if(v.t)proposal22(v,k==='round22'?'round':'protect');
        else $('mistake22').scrollIntoView({block:'nearest'});
        break;
      case 'choosePlan22':
        if(v.review23&&v.review23.options.some(o=>o.kind===b.dataset.kind&&!o.error)){
          v.review23.selected=b.dataset.kind;showOffer23(v);
        }
        break;
      case 'apply22':applyChoice23(v);break;
      case 'cancel22':v.offer=null;open22(true);break;
      case 'undo22':
        if(v.undo&&!locked22(v)){
          const copy=clone(d);
          for(const key of Object.keys(copy))if(/^w\d+$/.test(key))copy[key]=v.undo[key];
          v.d=copy;v.undo=null;v.policy23='';v.solution=null;v.saved=true;store22(v);open22();
        }
        break;
      case 'clearSample22':
        if(confirm('Удалить номер пробы, результаты анализа и введённую массу расплава? Навески и список разрешённых материалов сохранятся.')){
          d.lab=d.mass='';for(const id of j.ids)d['lab'+id]='';
          v.saved=true;v.solution=null;store22(v);open22();
        }
        break;
      case 'labFile22':$('assay22').click();break;
      case 'paste22':
        try{acceptLab22(A.textRows($('paste22').value));}
        catch(e){html('signal22',note22(e.message,true));}break;
      case 'clearLot22':
        for(const key of Object.keys(d))if(key.startsWith('u'+b.dataset.index))d[key]='';
        v.saved=true;v.solution=null;store22(v);open22();break;
      case 'solve22':solve22(v);break;
      case 'read22':$('file').click();break;
      case 'export22':{
        const file=new Blob([JSON.stringify(snapshot22(v))],{type:'application/json'});
        fail22(file.size<=2000000,'Файл превышает 2 МБ. Сократите справочник проекта.');
        save(file,'Рабочая плавка — '+j.grade+'.json');store22(v);break;
      }
      case 'excel22':if(v.t)save(window.meltWorkbook(tables22(v)),'Баланс плавки — '+j.grade+'.xlsx');break;
      case 'paper22':if(v.t)window.print();break;
      default:return false;
    }
  }
  return true;
}

function gaps22(v){
  const {j,t}=v,x=t.out[1],raw=j.base+x.furnace+(j.before?0:x.ladle);
  const list=x.parts.filter(p=>!p.base&&(!(j.before||x.limited)||!p.pan)).map(p=>{
    const z=p.points.map(t=>t.w),a=Math.min(...z),b=Math.max(...z);
    return {row:j.rows[p.i],span:b-a};
  }).sort((a,b)=>b.span-a.span);
  if(!j.before&&x.limited){list.push({row:{name:'Ковш с общей поправкой'},span:width24(x.gain)});list.sort((a,b)=>b.span-a.span);}
  const width=list.reduce((s,r)=>s+r.span,0),first=list[0],out=order22(j,x);
  const key=first?.row.key,p=t.ps[1],focus=first?.row.pan&&first.span>1e-6?(!p[key+'y']?key+'y':!p[key+'si']?key+'si':''):'';
  const title='Из чего складывается выход в сценарии Б';
  const inner=line22('До потерь на выбранном этапе',f(raw,4)+' кг')+line22('Потери',qty22([raw-out[1],raw-out[0]],4))+
    line22('Расчётный выход',qty22(out,4))+(hasPan22(j)?note22(condition24(j,x)):'')+
    (width>1e-6?'<p>Из чего складывается разброс массы</p>'+
      many22(list.filter(r=>r.span>1e-6),r=>'<div class="rank22"><span>'+esc(r.row.name)+'</span><i><i style="width:'+Math.min(100,100*r.span/width).toFixed(2)+'%"></i></i><b>'+f(r.span,4)+' кг</b></div>'):'')+
    (focus?link22('focus22','Уточнить '+first.row.name,'data-focus="1_'+focus+'"'):'');
  return details22(title,inner);
}
// Значения в файле XLSX числовые. Знаки равенства в названиях остаются текстом.
function tables22(v){
  const {j,t,d,trial,solution}=v,rows=t.out,base=rows[1],pan=hasPan22(j),files=[];
  function tab(name,widths,rows){files.push({name,widths,rows,heat22:true});}
  const num=x=>K.pct(x,0,999999999)?K.n(x):'—';
  const sumRows=[['Плавка',j.grade],['Номер',d.heat||'Не указан'],['Цель, кг',j.target],['Задание',desc22(j)],
    ['Навески',d.fact?'Фактические по отметке пользователя':'Расчётный вариант'],['Весы печи, кг',num(d.step)],['Весы ковша, кг',num(d.panStep)],
    ['Печь, кг',base.furnace],['Начальный остаток, кг',j.base||0],['Ковш, кг',base.ladle],
    ['Базовый сценарий',delta22(base)],['Стоимость загрузки, ₽',t.cost.unknown?'Указаны не все цены':t.cost.cost],
    ['Назначение','Оценка баланса. Требуются проверка технологии и контрольная проба.']]; 
  if(v.policy23&&v.undo){
    const delta=base.furnace+base.ladle-j.rows.reduce((s,_,i)=>s+K.n(v.undo['w'+i]),0);
    const shortage=Math.max(0,...rows.map(x=>-x.delta[0])),surplus=Math.max(0,...rows.map(x=>x.delta[1]));
    sumRows.push(['Вариант',labels23[v.policy23]],['Изменение загрузки, кг',delta],
      ['Недобор до, кг',shortage],['Избыток до, кг',surplus]);
    if(v.policy23!=='round')sumRows.push(['Критерий по массе',v.policy23==='economy'?'Нижняя граница базового сценария Б':'Нижняя граница всех трёх сценариев']);
  }
  panReport24(v,sumRows);
  if(j.quick)sumRows.push(['Ограничения','Только C, Mn и Si. Не проверены свойства ВЧ, структура, остаточный Mg, S и P. По пригрузу учтена только масса. Неизвестный выход в ковше даёт диапазон.']);
  for(const [cases,text] of grouped22(rows))sumRows.push(['Проверить · '+cases,text]);
  for(const id of risk22(j,rows)){
    const cases=titles22.filter((_,i)=>rows[i].state[id]!=='ok').join(', ');
    sumRows.push(['Состав · '+cases,M.names[id]+' ('+id+') может выйти за границы '+bounds21(j.limits[id],5)+' %.']);
  }
  tab('Плавка',[30,76],sumRows);
  tab('Навески',[39,14,18,18,18,18,17],[['Материал','Этап',v.policy23?'Было, кг':'План, кг',d.fact?'Факт, кг':'Сейчас, кг','Разница, кг','Запас, кг','Цена, ₽/кг'],
    ...j.rows.map((r,i)=>[r.name,r.pan?'Ковш':'Печь',num(v.policy23?v.undo['w'+i]:r.masses[0]),base.kg[i],base.kg[i]-num(v.policy23?v.undo['w'+i]:r.masses[0]),num(r.stock),num(d['price'+i])])]);
  const limits=[['Показатель','А от','А до','Б от','Б до','В от','В до']];
  function metric(name,fn){limits.push([name,...rows.flatMap(fn)]);}
  metric('В печи, кг',x=>x.bath);
  if(pan)metric('От добавок в ковше, кг',x=>x.gain);
  metric('Итог, кг',x=>x.end);metric('Отклонение от заказа, кг',x=>x.delta);metric('Общие потери, кг',x=>x.loss);
  if(!t.cost.unknown)metric('Загрузка на 1 т итога, ₽',x=>[1000*t.cost.cost/x.end[1],1000*t.cost.cost/x.end[0]]);
  for(const id of j.ids){
    if(pan)metric(id+' до обработки, %',x=>x.before[id]);
    metric(id+' итог, %',x=>x.after[id]);metric(id+' ориентир, %',()=>j.limits[id]);
  }
  for(const [i,r] of j.rows.entries())if(r.pan)metric(r.name+', кг/т',x=>x.doses[i]);
  tab('Сценарии',[35,17,17,17,17,17,17],limits);
  tab('Коэффициенты',[49,22,22,22],[['Параметр, %','А','Б','В'],...j.fields.map(r=>[r.label,...t.ps.map(p=>p[r.key]?num(p[r.key]):r.section==='Ковш'?'Неизвестно':'По выходу')])]);
  if(t.moves.length)tab('Влияние',[45,20,20,20,20],[['Сдвиг границ от Б, кг','А нижняя','А верхняя','В нижняя','В верхняя'],...t.moves.map(r=>[r.label,...r.diff.flatMap(x=>x?x.mass:['Зависит','От пары'])])]);
  tab('Сырьё',[40,20,17,17,19],[['Материал','Элемент','От, %','До, %','Анализ, %'],...j.rows.flatMap((r,i)=>Object.entries(r.chem).map(([id,z])=>[r.name,id,...z,num(d['a'+i+id])]))]);
  if(trial){
    const x=trial.x,pre=rows[+d.case];
    const lab=[['Проба '+(d.lab||'без номера'),'Факт','Печь '+titles22[+d.case]+' от','Печь '+titles22[+d.case]+' до','Итог от','Итог до'],
      ['Масса, кг',num(d.mass),...pre.bath,...x.end],...j.ids.map(id=>[id+', %',num(d['lab'+id]),...pre.before[id],...x.after[id]])];
    tab('Проба',[35,18,19,19,19,19],lab);
    for(const w of x.warnings)sumRows.push(['Проба',w]);
    if(solution){
      const {final,lots,quantities}=solution;
      sumRows.push(['Критерий доводки',(d.cost?'Минимум стоимости':'Минимум массы')+(solution.exact?'':' · оптимум не доказан')],['Весы доводки, кг',num(d.stepLab)],['Стоимость доводки, ₽',solution.total??'Не все цены заданы'],['После доводки',delta22(final)]);
      for(const w of final.warnings)sumRows.push(['Доводка',w]);
      tab('Доводка',[36,16,17,16,17,16,18],[['Партия','Расход, кг','Остаток до, кг','Цена, ₽/кг','Выход, %','Состав, %','Усвоено, %'],
        ...lots.flatMap((lot,i)=>j.ids.map((id,n)=>[lot.name,n?'':num(quantities[i]),n?'':num(d[lot.key+'stock']),n?'':num(d[lot.key+'price']),n?'':num(d[lot.key+'y']),id+' '+d[lot.key+id],num(d[lot.key+'r'+id])]))]);
      tab('Итог доводки',[36,20,20,20,20],[['После обработки','От','До','Цель от','Цель до'],['Масса в печи, кг',...final.bath],['Итог, кг',...final.end],...j.ids.map(id=>[id+', %',...final.after[id],...j.limits[id]])]);
    }else sumRows.push(['Доводка',risk22(j,[x]).length?'Отдельного подтверждённого расчёта нет.':'По проверенным элементам не требуется.']);
  }else if(d.mass||j.ids.some(id=>d['lab'+id]))sumRows.push(['Проба не учтена',v.labError]);
  return files;
}
function print22(){
  if(!$('desk22')||!desk22)return '';
  if(desk22.ladle24)return '<h1>Уточнение выхода добавок</h1><p>Примените данные или отмените выбор перед печатью.</p>';
  if(desk22.review23)return '<h1>Предпросмотр навесок</h1><p>Примените навески или отмените выбор перед печатью.</p>';
  if(!desk22.t)return '<h1>Проверьте данные плавки</h1>';
  const pages=tables22(desk22);
  const impact=pages.findIndex(t=>t.name==='Влияние');
  if(impact>0&&pages[impact].rows.length<=5)pages.splice(2,0,pages.splice(impact,1)[0]);
  const cells=(z,k)=>'<tr>'+many22(z,t=>'<'+k+'>'+esc(typeof t==='number'?f21(t,6):t)+'</'+k+'>')+'</tr>';
  return '<section class="print20 rep22"><div class="ph"><img src="assets/logo.png" alt="УралИндуктор"><b>Расчётный баланс</b></div><h1>'+esc(desk22.j.grade)+' · '+f(desk22.j.target,6)+' кг</h1>'+
    many22(pages,(tab,i)=>(i?'<h2>'+tab.name+'</h2>':'')+'<table class="'+(tab.widths.length>5?'wide22':'')+'"><thead>'+cells(tab.rows[0],'th')+'</thead><tbody>'+many22(tab.rows.slice(1),r=>cells(r,'td'))+'</tbody></table>')+'</section>';
}

function start21(){
  open20();
  if($('page20')&&$('workPanel').open&&$('brief20')&&!$('brief20').disabled)show21();
}
function show21(r,fromBalance=false){
  const s=sheet20;
  if(!r&&(!$('page20')||!s||!$('pending20').hidden||s.b.error||s.b.rejected))return;
  const j=r?M.jobDetail21(r):M.job21(s.b,s.all.o,d().cap);
  j.grade=(r?.grade||d().profile||'Плавка');j.confirmed=!r&&!!s.all.o.fixed;
  const origin=JSON.stringify(j),owner=r||d();
  let v=drafts21.get(owner);
  if(!v||v.origin!==origin){
    v={j,origin,weights:j.rows.map(a=>a.masses[0]),assays:{},preset:0,initial:j.fields.map(a=>a.vals.slice())};
    drafts21.set(owner,v);
  }
  v.fromBalance=fromBalance;fixedView21=v;
  const title=j.grade+' · Фиксированные навески';
  if(!$('workPanel').open)panel(title,layout21(v));
  else{errPanel('');set('workName',title);html('workBody',layout21(v));}
  $('workPanel').scrollTop=0;run21();
}
const signed21=(x,n=2)=>(x>=.5*10**-n?'+':'')+f21(x,n);
function diff21(z){
  if(Math.abs(z[1]-z[0])<1e-7||signed21(z[0])===signed21(z[1]))return signed21(z[0]);
  return signed21(z[0])+' … '+signed21(z[1]);
}
function calc21(v){
  const j=v.j;
  const arr=letters21.map((l,i)=>{
    const params=Object.fromEntries(j.fields.map(a=>[a.key,a.vals[i]]));
    try{return M.fixed21(j,v.weights,params,v.assays);}
    catch(e){
      const common=/^w\d|^a\d/.test(e.control||'');
      if(!common){e.message='Вариант '+l+'. '+e.message;if(e.control)e.control=i+'_'+e.control;}
      throw e;
    }
  });
  return arr;
}
function result21(v){
  const j=v.j,t=v.out,pan=j.rows.some(r=>r.pan);
  const cell=(s,cls='')=>'<span class="'+cls+'">'+esc(s)+'</span>';
  const row=(title,get,cls='',style=()=>'',small='')=>'<div class="fr21 '+cls+'"><span>'+esc(title)+(small?'<small>'+esc(small)+'</small>':'')+'</span>'+
    t.map((x,i)=>cell(get(x,i),style(x,i))).join('')+'</div>';
  const test=x=>x.delta[1]<-1e-5?'low':x.delta[0]>1e-5?'high':'';
  const massPart=row('В печи, кг',x=>bounds21(x.bath),pan?'':'hero21')+
    (pan?row('После обработки, кг',x=>bounds21(x.end),'hero21'):'')+
    row('К '+(j.trim?'итогу':'заказу')+', кг',x=>diff21(x.delta),'delta21',test,j.before?'до обработки':'');
  const chemistry=j.ids.map(id=>row(M.names[id]+' · '+id,x=>bounds21(x.after[id],3),'chemrow21',x=>x.state[id],bounds21(j.limits[id],4)+' %')).join('');
  const says=t.map((x,i)=>{
    const gap=x.delta,low=gap[1]<-1e-5,high=gap[0]>1e-5;
    const risk=j.ids.filter(id=>x.state[id]!=='ok');
    const msg=(low?'недобор от '+f21(-gap[1],-gap[1]<.01?5:2)+' кг':high?'превышение от '+f21(gap[0],gap[0]<.01?5:2)+' кг':gap[1]-gap[0]>1e-5?'цель в диапазоне':'масса совпадает')+(risk.length?', проверить '+risk.join(', '):'');
    return '<li><b>'+letters21[i]+'</b> '+esc(msg)+'</li>';
  }).join('');
  const alerts=[...new Set(t.flatMap(x=>x.warnings))].map(note=>{
    const cols=letters21.filter((l,i)=>t[i].warnings.includes(note));
    return (cols.length===3?'':cols.join(', ')+' · ')+note;
  });
  const note=j.quick?'Остаточный Mg, S, P и Cr не определены. Потери C и Mn в ковше и примеси пригруза не учтены.':pan?'В ковше учитывается поступление Si. Для остальных элементов учтено только разбавление.':'Учтены элементы из задания.';
  const wide=t.some(x=>x.end[1]-x.end[0]>.000001);
  const unknown=j.fields.some(a=>a.section==='Ковш'&&a.vals.some(x=>!x));
  v.note=note;v.alerts=alerts;
  return '<div class="res21">'+massPart+'</div>'+
    (wide?'<p class="why21">'+(unknown?'Выход зависит от состава сырья и неизвестных коэффициентов ковша. Верхняя граница не гарантирована.':'Разброс массы связан с диапазонами состава сырья.')+'</p>':'')+
    '<div class="fr21 hd21 hdChem21"><b>'+(pan?'После обработки, %':'Состав, %')+'<small>Ориентир</small></b>'+triple21((i,l)=>'<b>Вариант '+l+'</b>')+'</div>'+chemistry+
    '<ul class="flags21">'+says+'</ul><p class="why21">'+esc(note)+' '+(j.quick?'Сравнение для планирования. Марку подтверждают испытаниями.':'')+'</p>'+
    (alerts.length?'<p class="why21 warn21">'+esc(alerts.join(' '))+'</p>':'');
}
function explain21(v){
  const j=v.j,t=v.out;
  const line=(title,fn,n=3)=>'<div class="fr21 stat21"><span>'+esc(title)+'</span>'+t.map(x=>'<span>'+esc(bounds21(fn(x),n))+'</span>').join('')+'</div>';
  const flow=head21('Масса, кг')+(j.base?line('Было в ванне',()=>[j.base,j.base]):'')+line('Загрузка печи',x=>[x.furnace,x.furnace])+line('Расплав',x=>x.bath)+
    (j.rows.some(r=>r.pan)?line('Добавлено в ковш',x=>[x.ladle,x.ladle])+line('Перешло в металл',x=>x.gain):'')+
    line('Все потери',x=>x.loss)+line('Итог',x=>x.end);
  return flow+head21('В печи, %')+j.ids.map(id=>line(M.names[id],x=>x.before[id],4)).join('')+
    (j.rows.some(r=>r.pan)?head21('В ковше, кг/т')+j.rows.map((r,i)=>r.pan?line(r.name,x=>x.doses[i]):'').join('')+'<p>Расход на тонну рассчитан по получившейся ванне. Массы добавок в килограммах остаются прежними.</p>':'');
}
function run21(){
  const v=fixedView21;if(!$('page21')||!v)return;
  const j=v.j;
  $('page21').querySelectorAll('[aria-invalid]').forEach(x=>x.removeAttribute('aria-invalid'));
  $('page21').querySelectorAll('.formError21').forEach(x=>x.remove());
  v.out=null;
  set('source21',v.preset<0?'Ваши массы · общие для трёх вариантов':j.quick?'Из подбора · '+(v.preset?'больше':'меньше')+' шихты · один набор для всех вариантов':'Из расчёта · одинаково для всех вариантов');
  try{
    v.out=calc21(v);
    document.dispatchEvent(new Event('charge:calculated'));
    const x=v.out[0],tot='В печь '+f(x.furnace,3)+' кг'+(x.ladle>0?'  ·  в ковш '+f(x.ladle,3)+' кг':'');
    set('fixedInfo21',tot);set('total21',f(x.furnace+x.ladle,3)+' кг');
    html('answer21',result21(v));html('math21',explain21(v));
  }catch(e){
    v.out=null;
    set('fixedInfo21','Проверьте исходные данные');set('total21','');
    const el=e.control&&$('page21').querySelector('[data-f21="'+e.control+'"]');
    if(el){
      el.setAttribute('aria-invalid','true');
      if(el.closest('details')){
        const help=document.createElement('p');help.className='formError21';help.textContent=e.message;
        el.parentElement.after(help);
      }
    }
    const note='<div class="error21" role="alert">'+esc(e.message)+(el?' '+fixBtn21('error21','К полю','quiet'):'')+'</div>';
    html('answer21',note);html('math21','');
    if(!e.message)throw e;
  }
  $('download21').disabled=$('paper21').disabled=!v.out;
}
$('workPanel').addEventListener('input',e=>{
  const el=e.target,key=el.dataset.f21,v=fixedView21;
  if(!key||!el.closest('#page21')||!v)return;
  const val=el.value.trim();
  if(key[0]==='w'){v.weights[+key.slice(1)]=val;v.preset=-1;}
  else if(key[0]==='a')v.assays[key]=val;
  else{const [index,k]=key.split('_');v.j.fields.find(q=>q.key===k).vals[+index]=val;}
  run21();
});
function reveal21(el){
  if(!el)return;
  const d=el.closest('details');if(d)d.open=true;
  el.focus({preventScroll:true});el.scrollIntoView({block:'center'});
}
function do21(btn){
  const k=btn.dataset.ui;
  if(k==='fixed21'){show21();return true;}
  if(k==='direct21'){start21();return true;}
  if(k==='fixedJob21'){if(result)show21(result,btn.id==='fixedOverview21');return true;}
  const v=fixedView21;
  if(!v||!$('page21')||!btn.closest('#page21'))return false;
  if(k==='back21'){if(v.j.quick)refresh20();else if(v.fromBalance)overview();else dismiss();return true;}
  if(k==='mass21'){reveal21($('weights21').querySelector('input'));return true;}
  if(k==='error21'){reveal21($('page21').querySelector('[aria-invalid=true]'));return true;}
  if(k==='light21'||k==='heavy21'){
    v.preset=+(k==='heavy21');v.weights=v.j.rows.map(r=>r.masses[v.preset]);
    v.weights.forEach((x,i)=>$('page21').querySelector('[data-f21="w'+i+'"]').value=x);run21();return true;
  }
  if(k==='mirror21'||k==='restore21'){
    v.j.fields.forEach((a,i)=>{
      a.vals=k==='restore21'?v.initial[i].slice():Array(3).fill(a.vals[0]);
      a.vals.forEach((q,col)=>$('page21').querySelector('[data-f21="'+col+'_'+a.key+'"]').value=q);
    });
    run21();$('workPanel').scrollTop=0;return true;
  }
  if(k==='print21'&&v.out){window.print();return true;}
  if(k==='save21'&&v.out){
    const txt=report21(v).join('\r\n');
    save(new Blob(['\uFEFF'+txt],{type:'text/plain;charset=utf-8'}),'Фиксированные навески — сравнение вариантов.txt');return true;
  }
  return false;
}
function report21(v){
  const j=v.j,t=v.out;
  const line=(label,fn)=>label+'  |  '+t.map((x,i)=>fn(x,i)).join('  |  ');
  const weights=pan=>j.rows.map((a,i)=>!!a.pan===pan?a.name+' — '+v.weights[i]+' кг':'').filter(Boolean).join(' · ');
  const lines=['Фиксированные навески · '+j.grade,goal21(j)+' · '+captions21(j),
    'Один набор навесок', 'В печь · '+f(t[0].furnace,6)+' кг · '+weights(false)];
  if(weights(true))lines.push('В ковш · '+f(t[0].ladle,6)+' кг · '+weights(true));
  const edits=j.rows.flatMap((a,i)=>Object.keys(a.chem).map(id=>v.assays['a'+i+id]?a.name+' '+id+' '+v.assays['a'+i+id]+' %':'')).filter(Boolean);
  if(edits.length)lines.push('Уточнённый состав · '+edits.join(' · '));
  lines.push('Условия, %  |  А  |  Б  |  В',
    ...j.fields.map(a=>line(a.label,(_,i)=>a.vals[i]||(a.section==='Ковш'?'неизвестно':'по выходу'))),
    'Результат, кг  |  А  |  Б  |  В',line('В печи',x=>bounds21(x.bath,3)),line('Потери всего',x=>bounds21(x.loss,3)),
    line('Итог',x=>bounds21(x.end,3)),line('Отклонение',x=>diff21(x.delta)),
    (weights(true)?'После обработки, %':'Состав, %')+'  |  А  |  Б  |  В',
    ...j.ids.map(id=>line(M.names[id]+' ('+bounds21(j.limits[id],4)+')',x=>bounds21(x.after[id],3)+' · '+notes20[x.state[id]].toLowerCase())),
    ...v.alerts,v.note,'Значения округлены. Диапазоны отражают неопределённость исходных данных. Для планирования. Проверить анализ, вместимость и свойства.');
  return lines;
}
function print21(){
  if(!$('page21')||!fixedView21)return '';
  if(!fixedView21.out)return '<h1>Проверьте навески и коэффициенты</h1>';
  const lines=report21(fixedView21);
  let out='<section class="print20 fixedPrint21"><div class="ph"><img src="assets/logo.png" alt="УралИндуктор"><b>Сравнение вариантов</b></div><h1>'+esc(lines.shift())+'</h1>';
  let table=false;
  for(const line of lines){
    const col=line.split('  |  '),header=col.length===4&&col[1]==='А'&&col[2]==='Б'&&col[3]==='В';
    if(table&&(header||col.length!==4)){out+='</tbody></table>';table=false;}
    if(header){
      out+='<table><thead><tr>'+col.map((s,i)=>'<th>'+esc(i?'Вариант '+s:s)+'</th>').join('')+'</tr></thead><tbody>';table=true;
    }else if(table){
      out+='<tr>'+col.map((s,i)=>'<td>'+esc(s).replace(' · ','<br>')+'</td>').join('')+'</tr>';
    }else out+=line==='Один набор навесок'?'<h2>'+line+'</h2>':'<p>'+esc(line)+'</p>';
  }
  return out+'</section>';
}

function act20(btn){
  const k=btn.dataset.ui;
  if(k==='info16'&&btn.id==='reference16'&&can20(d()))config20(d()).explicit=true;
  if(!['open20','return20','wall20','calc20','resetStock20','resetRates20','alt20','swap20','back20','jump20','brief20','print20','other20'].includes(k))return false;
  const v=d(),a=config20(v);
  if(k==='open20'){open20();return true;}
  if(k==='return20'){
    const change={recycle:btn.dataset.val==='yes',alts:false,undo:[],explicit:true};
    if($('page20'))apply20(change);else Object.assign(a,change);
    if($('first20'))html('first20',htmlMain20(v));
    saved18.delete(v);return true;
  }
  if(!$('page20'))return true;
  if(k==='calc20')apply20({alts:false,undo:[]});
  if(k==='resetStock20')apply20({caps:{},excluded:[],alts:false,undo:[]});
  if(k==='resetRates20')apply20({mg:'auto',ino:'ba',mgRate:'',inRate:'',coverRate:'',siMg:'',siIn:'',carbon:'',fsi:'',alts:false,undo:[]});
  if(k==='wall20'){a.wall=btn.dataset.size;a.alts=false;refresh20();}
  if(k==='alt20'){a.alts=!a.alts;refresh20(a.alts?'replace20':'ledger20');}
  if(k==='jump20')jump20(btn.dataset.dest);
  if(k==='swap20'){
    const code=btn.dataset.drop;
    if(!sheet20.b.use?.some(x=>x.family===code))return true;
    a.undo.push([...a.excluded]);a.excluded.push(code);a.alts=false;refresh20();
  }
  if(k==='back20'&&a.undo.length){apply20({excluded:a.undo.at(-1),undo:a.undo.slice(0,-1),alts:false});}
  if(k==='print20'){window.print();return true;}
  if(k==='brief20'&&!btn.disabled&&sheet20.b.use&&!sheet20.b.rejected&&$('pending20').hidden){
    const name=v.profile+' '+massValue(K.n(massGoal(v)))+' — '+(a.recycle?'подбор шихты':'без возврата')+' — '+label20[sheet20.b.key].toLowerCase()+'.txt';
    save(new Blob(['\uFEFF'+summary20(sheet20)],{type:'text/plain;charset=utf-8'}),name);
  }
  if(k==='other20'){saved18.delete(v);report16();}
  return true;
}
function htmlMain20(v){const z=document.createElement('div');z.innerHTML=main20(v);return z.firstElementChild?.innerHTML||'';}



function print20(){
  if(!$('page20')||!sheet20)return '';
  if(!$('pending20').hidden||!$('brief20')||$('brief20').disabled)return '<h1>Подбор не завершён</h1><p>Проверьте условия и выполните пересчёт.</p>';
  const list=summary20(sheet20).split('\r\n');
  return '<section class="print20"><div class="ph"><img src="assets/logo.png" alt="УралИндуктор"><b>Справочная оценка ВЧ</b></div><h1>'+esc(list.shift())+'</h1>'+
    list.map(t=>t?(t.startsWith('В печь ·')||t.startsWith('В ковш ·')||t.startsWith('После обработки /')?'<h2>'+esc(t)+'</h2>':'<p>'+esc(t)+'</p>'):'').join('')+'</section>';
}
function locked20(v){const p=pref20.get(v);return can20(v)&&p?.explicit&&!p.recycle;}


function handleFlow(b){
  if(act20(b))return true;
  if(act18(b)||act17(b)||act16(b)||act15(b)||act14(b)||act13(b))return true;
  switch(b.dataset.ui){
    case 'ironPlan':treatOpen('plan');break;
    case 'ironFact':treatOpen('fact');break;
    case 'ironSheet':showSheet();break;
    case 'ironText':save(new Blob(['\uFEFF'+unifiedText],{type:'text/plain;charset=utf-8'}),'Лист плавильщика '+d().profile+'.txt');break;
    case 'ironPrint':printSheet();break;
    case 'focusFlow':focusFlow(b.dataset.field);break;
    case 'libSave':libraryEdit(b.dataset.kindLib);break;
    case 'libDelete':libraryEdit(b.dataset.kindLib,true);break;
    case 'readProbe':applyProbe();break;
    case 'takeScale':$('tr-scale').value=ironSource().step;invalidateForm();break;
    case 'storeScales':saveScales();break;
    case 'applyOrder':orderCommit();break;
    case 'detachOrder':detachOrder(d());checkedTreatment=null;dirty.plan=true;dismiss();redraw();break;
    default:return false;
  }
  return true;
}


function loadCoachExample(){
  const v=M.init('plan',true);
  Object.assign(v,{policy:'guide',step:'0,1',tol:'',target:'900',cap:'1200',goal:'margin'});
  G.apply(v,'35Л','',false);
  ['metal-35','ФМн90А','ФС65','metal-45'].forEach((code,i)=>{
    F.replace(v,i,{code,from:''});
    Object.assign(v.rows[i],{stock:['1000','6','6','450'][i],price:''});
  });
  coachExample=W.lot(v,3);v.rows.pop();
  for(const h of Object.values(v.inactive))h.chem.pop();
  book.plan=v;
}
const coachKey=()=>JSON.stringify([d(),book.cards,book.lots,book.lining[book.active]]);
const addedKey=()=>JSON.stringify([{...d(),pick:undefined,treat:undefined},book.cards,book.lots,book.lining[book.active]]);
function ungraded(v){
  return v.rows.findIndex(r=>r.feed&&!r.feed.from&&F.catalog.get(r.feed.code)?.group==='kind'&&K.n(r.stock)>0&&r.chem.some(a=>!a.value.trim()));
}
function coachAction(b){
  if(basketAction(b))return true;
  const k=b.dataset.ui;
  if(k==='goCoach'){$('coach').scrollIntoView({block:'center'});}
  else if(k==='wallOk'){
    wallChecked=wallKey(d());refresh();
  }else if(k==='wallEdit'){
    if(quick)navigate(1);if($('wallMm'))$('wallMm').focus();else $('variant').focus();
  }else if(k==='fromShelf'){
    if(!d().profile&&!d().els.some(e=>e.lo||e.hi)){focus('gradePick');toast('Сначала выберите марку.');return true;}
    if(!(K.n(d().target)>0)){focus('target');return true;}
    if(problem&&['cap','step','tol','base','target','steelCase','heatBurn','refFamily'].includes(problem)){focus(problem);return true;}
    if(problem==='variant'&&!needWall(d())){focus('variant');return true;}
    if(needWall(d())){$('coach').scrollIntoView({block:'center'});return true;}
    shelfKey=coachKey();drawCoach();$('coach').scrollIntoView({block:'center'});
  }else if(k==='addStock'){
    if(!coachSession||coachKey()!==coachSession.key||!coachSession.done){refresh();return true;}
    const old=coachSession.found[+b.dataset.sug];
    const next=old&&W.trySet(book,d(),old.items);
    if(!next||next.liquid!==old.liquid){refresh();toast('Данные изменились. Ещё раз проверьте подбор.');return true;}
    const before=clone(d());book.plan=next.w;
    lastAddition={before,key:addedKey(),names:next.items.map(l=>l.name).join(', ')};
    dirty.plan=true;redraw();$('coach').scrollIntoView({block:'center'});
  }else if(k==='removeStock'){
    if(!lastAddition||lastAddition.key!==addedKey())return true;
    book.plan=lastAddition.before;lastAddition=null;dirty.plan=true;redraw();$('coach').scrollIntoView({block:'center'});
  }else if(k==='stockCandidate'){
    catalog();filterKind='all';$('findFeed').value=F.catalog.get(b.dataset.code).name;filterCards();
  }else if(k==='fromGrade'){
    const id='from-'+b.dataset.lot;focus(id);try{$(id).showPicker?.()}catch{}
  }else if(k==='manualAssay'){
    const i=+b.dataset.lot,j=d().rows[i].chem.findIndex(a=>!a.value.trim());if(j>=0)focus('v-'+i+'-'+j);
  }else if(k==='fastList'){fastList();}
  else if(k==='useList'){useList();}
  else return false;
  return true;
}
function coachHead(v){
  return '<div class="coachHead"><b>Помощник металлурга</b><span>'+esc([v.demo?'Учебный расчёт':'',v.profile,K.n(massGoal(v))>0?massValue(K.n(massGoal(v)))+(isIron(v)&&plan()?' '+sideLabel(v):''):''].filter(Boolean).join(' · '))+'</span></div>';
}
function issueDescription(a){
  if(!a)return '';
  const low=a.side==='low';
  const edge=low?Math.ceil((a.limit-1e-11)*1e6)/1e6:Math.floor((a.limit+1e-11)*1e6)/1e6;
  return '<h3>Исходная шихта · '+esc(M.names[a.id].toLowerCase())+(low?' может быть ниже нормы':' может быть выше нормы')+'</h3>'+
    '<p>Нужно '+(low?'не меньше ':'не больше ')+'<b>'+f(edge,6)+' % '+a.id+'</b>. '+
    (low?'Лучшая нижняя оценка с этими партиями — около ':'Лучшая верхняя оценка с этими партиями — около ')+
    '<b>'+f(a.best,6)+' %</b>. '+(K.n(d().step)>0?'Смена шага весов не поможет. ':'')+'Сверьте анализы партий.</p>';
}
function noKnown(v,i){
  const r=v.rows[i],fields=r.chem.flatMap((a,j)=>!a.value.trim()?[v.els[j].id]:[]);
  return '<h3>'+esc(r.feed.code)+' — вид лома</h3><p>Обозначение не задаёт химсостав. Не хватает данных по '+fields.join(', ')+'. Если вся партия одной известной марки, выберите её. Для смеси нужен анализ партии.</p>'+inlineLot(v,i,true)+
    '<div class="coachButtons">'+navButton('fromGrade','Выбрать исходную марку','primary','data-lot="'+i+'"')+
    navButton('assay','Загрузить анализ','','data-lot="'+i+'"')+navButton('manualAssay','Ввести вручную','quiet','data-lot="'+i+'"')+'</div>';
}
function tightest(r){
  const arr=[];
  for(const e of r.analysis){
    if(e.hasLo)arr.push({id:e.id,gap:e.from-e.lo,side:'нижней',value:e.lo});
    if(e.hasHi)arr.push({id:e.id,gap:e.hi-e.to,side:'верхней',value:e.hi});
  }
  arr.sort((a,b)=>a.gap-b.gap);
  const a=arr[0];
  return a?'Ближе всего к '+a.side+' границе '+a.id+' ('+f(a.value,6)+' %). Разница '+(a.gap<1e-8?'практически нулевая':a.gap<0.000001?'меньше 0,000001 процентного пункта':f(a.gap,6)+' п. п.')+'.':'';
}
function suggestStock(s){
  if(coachSession!==s||!s.sets.length||coachKey()!==s.key)return;
  const batch=s.sets.shift();
  try{
    const a=W.trySet(book,d(),batch);
    if(a&&(!a.near||Math.abs(a.delta)<=(K.n(d().tol)||0)+(K.n(d().step)||0)+1e-8)&&!s.found.some(x=>x.items.length===a.items.length&&a.items.every(q=>x.items.includes(q))))s.found.push(a);
  }catch{s.skipped++;}
  if(s.sets.length&&performance.now()-s.t0<2400){
    setTimeout(()=>suggestStock(s),12);return;
  }
  s.partial=s.partial||!!s.sets.length;
  s.done=true;s.found.sort((a,b)=>Number(!!a.near)-Number(!!b.near)||Math.abs(a.delta)-Math.abs(b.delta)||a.added.length-b.added.length);
  if(coachSession===s&&coachKey()===s.key)drawCoach();
}
function stockSuggestion(v){
  if(selectedRows(v).length)return basketView(v);
  const key=coachKey(),conflicts=failed?.conflicts||[];
  if(coachSession?.key!==key){
    const s=coachSession={key,...W.searchSets(book,v,conflicts),skipped:0,found:[],t0:0};
    if(s.sets.length)setTimeout(()=>{if(coachSession===s){s.t0=performance.now();suggestStock(s);}},160);
    else s.done=true;
  }
  const s=coachSession;
  if(!s.done)return '<p role="status">Проверяю партии склада с учётом состава и запаса…</p>';
  let line='';
  if(s.swap)return basketView(v)+navButton('backStored','К предложению склада','quiet');
  if(s.found.length){
    line=s.found.slice(0,3).map((a,i)=>{
      const desc=a.items.map((l,j)=>'<div class="needLineItem"><div><b>'+esc(l.name)+'</b><small>Со склада · '+esc(l.stock)+' кг</small></div><strong>'+massSmall(a.added[j].x)+'</strong>'+(selectedRows(v).length?swapBtn(l,j,'swapStored','data-sug="'+i+'"'):'')+'</div>').join('');
      const bar='<div class="recipeCard">'+desc+'<div class="needTotal"><span>Расплав</span><strong>'+massValue(a.liquid)+' ('+deltaText(a.delta)+')</strong></div>'+finalMetric(a.after)+forecast(a.analysis)+
        '<div class="needActions">'+navButton('addStock','Добавить в расчёт',i?'':'primary','data-sug="'+i+'"')+'</div></div>';
      return i?'<details><summary>Ещё вариант · '+massValue(a.liquid)+'</summary>'+bar+'</details>':bar;
    }).join('')+'<p class="coachNote">'+(s.found[0].near?'Изменение массы нужно подтвердить отдельно. ':'')+'Складской остаток не списывается.</p>';
  }else{
    line=!s.room?'<p>В расчёте уже 12 партий.</p>':selectedRows(v).length?basketView(v):'<p>Среди проверенных партий склада подходящего набора нет. Укажите доступное сырьё.</p>'+navButton('pick','Открыть каталог','quiet');
  }
  if(s.skipped||s.incomplete||s.partial)line+='<small>'+(s.partial?'Проверена часть сочетаний. ':'')+(s.skipped||s.incomplete?'Пропущены партии или варианты без необходимых данных.':'')+'</small>';
  return line;
}
function drawCoach(){
  const v=d(),box=$('coach'),first=quick&&stage===1,here=first?$('quickOrder'):$('result');
  if(here.previousElementSibling!==box)here.before(box);
  const i=ungraded(v),k=coachKey(),g=G.info(v);
  if(basket&&basket.key!==k)basket=null;
  if(lastAddition&&lastAddition.key!==addedKey())lastAddition=null;
  if(coachSession&&coachSession.key!==k)coachSession=null;
  let body='',more=false;
  const visible=!quick||stage<=2;
  if(shelfKey&&shelfKey!==k)shelfKey='';
  if(visible&&needWall(v)){
    if(v.wallMm)body='<h3>Сверьте толщину стенки</h3><p>'+badWall(v)+'</p>'+navButton('wallEdit','Указать толщину','quiet');
    else body='<h3>Подтвердите толщину стенки отливки</h3><p>Для '+esc(v.profile)+' от неё зависят пределы углерода и кремния. Сверьте с чертежом.</p><div class="coachButtons">'+navButton('wallOk','Подтвердить · '+G.catalog.get(v.profile).conditions[v.variant].toLowerCase(),'primary')+navButton('wallEdit','Изменить','quiet')+'</div>';
  }else if(visible&&needRates()){
    body=missingView(v);
  }else if(visible&&plan()&&shelfKey===k){
    body='<h3>Подбор по остаткам склада</h3>'+stockSuggestion(v);
  }else if(visible&&lastAddition){
    const removed=lastAddition.removed?.length?'Убрано из расчёта · '+esc(lastAddition.removed.join(', ')):'';
    body='<div class="coachOption"><b>'+removed+(removed&&lastAddition.names?'<br>':'')+(lastAddition.names?'В расчёт добавлено · '+esc(lastAddition.names):'')+'</b>'+navButton('removeStock',removed?'Отменить замену':'Отменить добавление','quiet')+'</div>'+(result?'<p>'+esc(tightest(result))+'</p>':'');
  }else if(visible&&i>=0&&(!problem||/^(v-|k-|r-|burn)/.test(problem))){
    body=noKnown(v,i);
  }else if(visible&&plan()&&failed&&!v.pick&&['Состав недостижим','Недостаточно сырья'].includes(failed.reason)){
    const issue=failed.conflicts?.[0];
    body=issueDescription(issue)||'<h3>'+esc(failed.reason)+'</h3><p>'+esc(failed.issues[0])+'</p>';
    if(issue&&first)body+=failed.conflicts.map(q=>assayLinks(v,q)).join('');
    if(failed.conflicts?.length>1)body+='<p>Также проверьте '+failed.conflicts.slice(1).map(x=>x.id).join(', ')+'.</p>';
    const offer=stockSuggestion(v);
    if(basket?.done&&basket.key===k){
      if(basket.suggest||basket.job?.extra.length&&basket.best)body='';
      else if(!issue&&basket.best&&failed.reason==='Недостаточно сырья'){
        const m=W.metrics(basket.best);
        body='<h3>Как получить '+massValue(K.n(v.target))+' расплава</h3>'+
          '<p>Из указанных партий можно взять <b>'+massSmall(m.initial)+'</b>.'+
          (m.more>0?' Дополнительно потребуется <b>'+massSmall(m.more)+'</b> шихты.':' Все материалы есть на складе.')+'</p>';
      }
    }
    if(failed.conflicts?.some(q=>q.id==='Si'&&q.side==='high'))body+=navButton('dilute15','Подобрать разбавление','primary');
    body+=offer;
  }else if(visible&&result){
    more=!plan();
    body='<p>'+esc(tightest(result))+' Разница указана в процентных пунктах. Проверьте анализы и коэффициенты перед применением.</p>'+
      (plan()&&quick&&v.goal!=='margin'&&result.margin!==null?navButton('compare','Проверить запас по составу','quiet'):'');
  }
  if(visible&&plan()&&result&&!needWall(v))body=nowOptions(v)+body;
  show('coach',!!body);
  const opened=box.classList.contains('light')&&box.querySelector('details')?.open;
  box.className=more?'light':'';
  if(more)body='<details'+(opened?' open':'')+'><summary>Помощник металлурга · проверить запас</summary>'+body+'</details>';
  else if(body)body=coachHead(v)+body;
  if(box.innerHTML!==body)html('coach',body);
}

function fastList(){
  const v=d();
  panel('Быстрый ввод шихты',
    '<div class="fastSetup">'+field('fastCap','Предел печи, кг',v.cap,'По паспорту')+field('fastStep','Шаг весов, кг',v.step,'Без округления')+'</div>'+
    '<label class="fastLines"><span>Материал и доступный запас, кг</span><textarea id="fastLines" rows="5" maxlength="3600" placeholder="Лом стали 20   500&#10;Лом стали 35   500&#10;ФМн90А   6&#10;ФС75   6" spellcheck="false"></textarea></label>'+
    '<p class="hint">Одна партия на строку. Введите название из каталога и запас через пробел или вставьте два столбца из Excel. Для ферросплавов указывайте класс, если он есть.</p>'+
    '<div id="fastCheck" aria-live="polite"></div>'+
    (['mass','margin'].includes(v.goal)&&v.els.some(e=>e.lo&&e.hi&&K.n(e.hi)>K.n(e.lo))?'<label class="fastGoal"><input id="fastGoal" type="checkbox" '+(v.goal==='margin'?'checked':'')+'> Подобрать с запасом по составу</label>':'')+
    '<div class="stockBar stick">'+navButton('useList','Добавить и рассчитать','primary','id="commitList" disabled')+navButton('close','Отмена','quiet')+'</div>');
  $('fastLines').focus({preventScroll:true});
}
function listRows(){
  const rows=$('fastLines').value.split(/\r?\n/).map(a=>a.trim()).filter(Boolean);
  if(rows.length+selectedRows(d()).length>M.limRows)throw Error('В расчёте может быть до 12 партий.');
  const codes=new Set();
  return rows.map((t,i)=>{
    const q=t.match(/^(.+?)(?:[\t ;]+)([0-9.,]+)\s*(?:кг)?$/iu);
    const err=s=>Error('Строка '+(i+1)+'. '+s);
    if(!q||!K.pct(q[2],0.000001,1000000))throw err('Укажите материал и положительный запас в килограммах.');
    const raw=exactName(q[1]);
    const found=Array.from(F.catalog.values()).filter(a=>[a.name,a.code,a.name.split(' · ')[0]].some(n=>exactName(n)===raw));
    if(found.length!==1)throw err(found.length?'Уточните марку, класс или толщину стенки.':'Не найдено «'+q[1]+'». Сверьте с каталогом сырья.');
    const a=found[0];
    if(codes.has(a.code)||d().rows.some(r=>r.feed?.code===a.code))throw err('Такая позиция уже есть. Для разных партий одной марки используйте каталог.');
    codes.add(a.code);
    return {name:a.name,feed:{code:a.code,from:''},kg:q[2],source:'feed',unknown:a.group==='kind'};
  });
}
function verifyList(){
  errPanel('');
  try{
    const rows=listRows();
    html('fastCheck',rows.map(x=>'<div><span>'+esc(x.name)+(x.unknown?' · нужен анализ или исходная марка':'')+'</span><b>'+esc(x.kg)+' кг</b></div>').join(''));
    button('commitList',!rows.length);
  }catch(e){set('fastCheck',e.message);button('commitList',true);}
}
function useList(){
  const rows=listRows();
  if(!rows.length)return;
  const v=clone(d()),cap=$('fastCap').value.trim(),step=$('fastStep').value.trim();
  if(cap&&!K.pct(cap,0.001,1000000))throw Error('Проверьте предел печи в килограммах.');
  if(step&&!K.pct(step,0.001,1000000))throw Error('Шаг весов должен быть не меньше 0,001 кг. Для расчёта без округления оставьте поле пустым.');
  Object.assign(v,{cap,step});
  if($('fastGoal'))v.goal=$('fastGoal').checked?'margin':'mass';
  attachRows(rows,v,true);
}
$('workPanel').addEventListener('input',e=>{
  if(e.target.id==='fastLines')verifyList();
  if(e.target.dataset.quantity!==undefined){
    const i=+e.target.dataset.quantity,t=e.target.value.trim(),check=$('tile-'+i);
    supplies[i].kg=t;
    if(t&&!check.checked){supplySelection.add(i);check.checked=true;}
    updateAttach();errPanel('');
  }
});
const exactName=s=>fold(s.replace(/(\d)[.,-](?=\d)/g,'$1#'));
let wallChecked='';
const wallKey=v=>v.profile+'|'+v.variant;
const needWall=v=>v.mode==='plan'&&G.info(v)?.group==='ductile'&&(v.wallMm?M.wallBand(v.profile,v.wallMm)!==v.variant:!v.demo&&wallChecked!==wallKey(v));


// Сравнение выполняется на копии задания, без изменения основной плавки.
let ecoCase31=null,timer31=null,auto31=null;
const saved31=new Map(),recent31=new Map();
const rng31=(q,n=6)=>M.range(q[0],q[1],n);
const amount31=new Intl.NumberFormat('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2});
const rub31=x=>amount31.format(x)+' ₽';
const chosen31=(j,t,i)=>t['on'+i]&&(!t['stock'+i].trim()||K.n(t['stock'+i])!==0);
const name31=j=>j.grade+' · '+f(j.target,6)+' кг';
const stage31=j=>j.rows.some(x=>x.pan)?j.before?'до обработки':'после обработки':'в печи';
const chemical31=(a,s)=>s[0]&&s[1]?rng31(a):s[0]?'≥ '+f(a[0],6):'≤ '+f(a[1],6);
function launch31(v){
 const ready=plan()&&!!(v.profile||v.grade||v.els.some(e=>e.lo||e.hi))&&K.pct(massGoal(v),.001,1e6);
 show('launch31',ready);
 clearTimeout(auto31);
 if(!ready)return;
 set('tease31','Без недобора, с запасом по составу');
 const lots=selectedRows(v).filter(r=>!r.stock||K.n(r.stock)!==0);
 if(!lots.length||lots.some(r=>!r.price)||needWall(v))return;
 auto31=setTimeout(()=>{
  if(!plan()||v!==d()||$('eco31').open||$('workPanel').open)return;
  try{
   const b=from31('main'),res=M.solve31(b.j,b.t);
   set('tease31',(res.exact?'Без недобора · ':'Вариант · ')+rub31(res.total)+' · '+rng31(res.liquid)+' кг');
  }catch(e){if(e.plus!=null)set('tease31','Проверить избыток от '+f(e.plus,6)+' кг');}
 },420);
}
function defaults31(src){
 const b=src.book,v=b.plan;
 if(v.rows.some(r=>!W.empty(r)))return;
 const info=G.info(v);
 const available=W.recipePool(b,{...v,goal:'mass'},[]).pool.filter(x=>!x.record);
 const standard=info?.group==='grey'?['metal-СЧ15','metal-СЧ20','metal-СЧ25','metal-СЧ30','metal-СЧ35','ФС65']:info?.group==='ductile'?['metal-'+v.profile+'-'+v.variant,'ФС65']:['metal-20','metal-35','metal-45','ФМн90А','ФС65'];
 const codes=standard.filter(k=>available.some(a=>a.code===k));
 if(!codes.length||v.guide.basis==='parts'||v.policy!=='guide'||G.catalog.get(v.profile)?.local26)throw Error('Выберите сырьё и укажите коэффициенты для этой марки в разделе «Сырьё».');
 v.rows=[];for(const a of Object.values(v.inactive))a.chem=[];
 codes.forEach((code,i)=>{v.rows.push(M.row(v.els.length));F.replace(v,i,{code,from:''});});
 src.catalog=true;
}
function make31(src,loaded=null){
 const j=M.prep31(src),blank=M.fields31(j),key=JSON.stringify(src);
 let t=saved31.get(key)||blank;
 if(loaded){
  const keys=Object.keys(blank);
  if(!loaded||typeof loaded!=='object'||Array.isArray(loaded)||Object.keys(loaded).length!==keys.length||keys.some(k=>!Object.hasOwn(loaded,k)||typeof loaded[k]!=='string'||loaded[k].length>25||!/^[-\d., ]*$/.test(loaded[k])))throw Error('Состав полей изменился. Откройте исходный файл подбора.');
  t=loaded;
 }
 return {src,j,key,t:clone(t),res:null};
}
function from31(kind){
 if(kind==='work'){
  const v=desk22;
  if(!v||locked22(v))throw Error('Подбор доступен до фиксации факта и ввода пробы.');
  if(v.d.how24)throw Error('Задан общий выход в ковше. Для подбора нужны параметры отдельных добавок. Сохраните фактические данные в рабочей плавке.');
  const caseData=make31(clone(v.src)),{j,t}=caseData;
  for(const [i,r] of j.rows.entries()){
   const n=v.j.rows.findIndex(u=>u.name===r.name);if(n<0)continue;
   t['price'+i]=v.d['price'+n]||'';
   for(const id of Object.keys(r.chem))t['a'+i+id]=v.d['a'+n+id]||'';
   const prev=v.j.rows[n];
   if(r.lossKey&&prev.lossKey)t['p'+r.lossKey]=v.d['1_'+prev.lossKey];
   for(const id of j.ids)if(r.rec?.[id]&&prev.rec?.[id])t['p'+r.rec[id]]=v.d['1_'+prev.rec[id]];
  }
  for(const k of j.fields)if((j.quick||k.section==='Ковш'||k.key==='burn')&&Object.hasOwn(v.d,'1_'+k.key))t['p'+k.key]=v.d['1_'+k.key];
  t.step=v.d.step;t.panStep=v.d.panStep;
  return caseData;
 }
 const v=d(),src={book:clone(book),quick:false};
 if(!plan())throw Error('Выберите этап «До плавки».');
 const quickFrom=kind==='quick';
 if(quickFrom&&(!$('pending20')?.hidden||!sheet20))throw Error('Сначала пересчитайте изменённый вариант.');
 if(!quickFrom&&needWall(v))throw Error('Для выбора пределов состава укажите толщину стенки или подтвердите диапазон по чертежу.');
 if(quickFrom||(!v.finish&&!selectedRows(v).length&&ductile(v)&&v.policy==='guide'&&v.process==='clean'&&!v.demo)){
  const o=quickFrom?sheet20.all.o:{...config20(v),goal:massGoal(v),side:basisOf(v),fixed:v.variant};
  src.options=pairs22(o,sourceKeys22);src.quick=true;src.wall=quickFrom?sheet20.b.key:v.variant;
  if(src.wall!==v.variant)G.apply(src.book.plan,v.profile,src.wall,v.more);
 }else{
  if(pending(v))throw Error('Для готового чугуна задайте модификаторы или откройте справочный подбор ВЧ. Для массы в печи выберите «До обработки».');
  defaults31(src);
 }
 return make31(src);
}
function field31(k,l,ph='',inactive=false){
 const val=ecoCase31.t[k];
 return '<label for="eco-'+k+'"><span>'+esc(l)+'</span><input id="eco-'+k+'" data-in31="'+k+'" inputmode="decimal" autocomplete="off" maxlength="20" value="'+esc(val)+'" placeholder="'+esc(ph)+'"'+(inactive?' disabled':'')+'></label>';
}
const btn31=(id,title,cls='')=>'<button type="button" data-opt31="'+id+'" class="'+cls+'">'+esc(title)+'</button>';
function rows31(a){
 const {j,t}=a,rows=j.rows;
 const group=pan=>rows.map((r,i)=>[r,i]).filter(([r])=>!!r.pan===pan).sort(([a],[b])=>Number(!!a.optional)-Number(!!b.optional)).map(([r,i])=>{
  const on=!!t['on'+i];
  const toggle=!r.pan&&!r.min?'<input type="checkbox" data-use31="'+i+'" id="use31-'+i+'" '+(on?'checked ':'')+'aria-label="'+esc('Использовать '+r.name)+'">':'';
  const rate=r.fixed!=null?'По заданию '+f(r.fixed,6)+' кг':r.rate?rng31(r.rate)+' кг/т до обработки':r.min?'Обязательно '+f(r.min,6)+' кг':r.kind==='si'?'В печь идёт одна марка ФС':r.optional?'Дополнительный материал':'';
  const stock=field31('stock'+i,'Доступно, кг','Без лимита',!on);
  return '<div class="row31'+(on?'':' off31')+'" id="ecoRow-'+i+'"><label class="use31">'+toggle+'<span>'+esc(r.name)+(rate?'<small>'+esc(rate)+'</small>':'')+'</span></label>'+stock+field31('price'+i,'Цена, ₽/кг','Цена',!on)+'</div>';
 }).join('');
 return '<section><h3>В печь</h3>'+group(false)+(rows.some(r=>r.pan)?'<h3>В ковш</h3>'+group(true):'')+
  '<p>Пустой запас означает расчёт по потребности. Нулевой запас исключает партию. Бесплатное сырьё укажите с ценой 0.</p>'+field31('charges','Прочие затраты на плавку, ₽','Без дополнительных затрат')+'</section>';
}
function controls31(a){
 const {j,t}=a,pan=j.rows.some(r=>r.pan);
 const step=field31('step','Шаг весов печи, кг','Без округления')+(pan&&!j.planned?field31('panStep','Шаг весов ковша, кг','Без округления'):'');
 const bands=j.ids.map(id=>'<div class="band31"><span><b>'+esc(id)+'</b> '+esc(M.names[id])+'<small>'+chemical31(j.limits[id],j.sides[id])+' %</small></span>'+field31('margin'+id,'Запас '+id+', п. п.','0')+'<b id="band31-'+id+'"></b></div>').join('');
 const tech=j.fields.filter(k=>k.section==='Ковш');
 const inputs=k=>field31('p'+k.key,k.label+', %',k.optional?'По балансу':'Укажите',!!j.planned&&k.section==='Ковш');
 const stages=tech.length?'<section><h3>Переход в ковше</h3><p>'+(j.planned?'Коэффициенты и навески обработки взяты из задания. Чтобы изменить их, вернитесь к модификаторам.':'Введите данные своего процесса. Пустые поля сохраняют весь возможный диапазон и могут исключить точный подбор. Выход относится ко всей добавке, усвоение — к кремнию.')+'</p><div class="fields31">'+tech.map(inputs).join('')+'</div></section>':'';
 const assays=j.rows.map((r,i)=>{
  const list=Object.entries(r.chem).filter(([id,q])=>q[0]!==q[1]);
  if(!list.length)return '';
  return '<h4>'+esc(r.name)+'</h4><div class="fields31">'+list.map(([id,q])=>field31('a'+i+id,id+', %',rng31(q),!!j.planned&&!!r.pan)).join('')+'</div>';
 }).join('');
 return '<section class="limits31"><h3>Масса и запас</h3><div class="fields31">'+step+field31('over','Допустимый избыток, кг','Авто')+'</div><p id="bound31"></p>'+
  '<details><summary>Вместимость и правила подбора</summary><div class="fields31">'+field31('cap','Печь, кг','Без ограничения')+(pan?field31('vessel','Ковш, кг','Без ограничения'):'')+'</div>'+
  '<p>Нижняя граница — масса заказа. Введите 0 для точной массы. Пустое поле избытка берёт верхнюю часть общего допуска, а при его отсутствии — половину шага весов печи. Если нет ни допуска, ни шага, нужна точная масса.</p></details>'+
  '<div class="band31 head31"><span>Элемент и пределы</span><span>Запас, п. п.</span><span>С запасом, %</span></div>'+bands+'<p>Запас в процентных пунктах сдвигает каждую заданную границу внутрь диапазона. Для одностороннего ограничения сдвигается только заданный предел.</p></section>'+
  rows31(a)+stages+'<details class="block31"><summary>Угар и усвоение в печи</summary><p>Параметры задания для одного расчётного режима. '+(j.quick?'Для кокса учтён усвоенный углерод. Потери Si у печного ферросилиция вычитаются из его массы.':'Для элемента без отдельного коэффициента усвоение принимается по выходу металла.')+'</p><div class="fields31">'+j.fields.filter(k=>k.section!=='Ковш').map(inputs).join('')+'</div></details>'+
  (assays?'<details class="block31"><summary>Анализы партий</summary><p>Для уточнения можно ввести содержание элемента в пределах исходного интервала. Серым показаны границы при пустом поле.</p>'+assays+'</details>':'');
}
function caveat31(j){
 const text=[];
 if(j.demo)text.push('Учебное задание.');
 if(j.assumed)text.push('Есть исходные материалы без учёта потерь.');
 if(j.group==='cast'&&(!j.ids.includes('S')||!j.ids.includes('P')))text.push('Сера и фосфор требуют отдельной проверки по условиям заказа.');
 if(j.quick)text.push('Справочная оценка по C, Mn и Si. Проверьте примеси, остаточный Mg, прочность и пригодность обработки по технологии цеха.');
 else if(j.iron)text.push('Проверьте свойства чугуна и фактический состав.'+(j.planned?' В ковшевых добавках по заданию учтён вклад кремния и массы.':''));
 text.push('Перед применением сверьте данные партий, фактический угар и пробу расплава.');
 return text.join(' ');
}
const stat31=(a,b,c='')=>'<div class="stat31 '+c+'"><span>'+esc(a)+'</span><strong>'+esc(b)+'</strong></div>';
function result31(j,z){
 const {liquid,x,after,target,kg,compare,rounded}=z;
 const weight=pan=>j.rows.map((r,i)=>r.pan==pan||(!r.pan&&!pan)?kg[i]>1e-10?'<tr><td>'+esc(r.name)+'</td><td>'+f(kg[i],rounded?6:9)+'</td><td>'+amount31.format(z.lines[i])+'</td></tr>':'':'').join('');
 const surplus=liquid.map(v=>Math.abs(v-target)<1e-9?0:(v-target)*1000);
 const actual=j.ids.map(id=>'<tr><td>'+esc(id)+'</td><td>'+rng31(z.spec[id])+'</td><td>'+rng31(x.after[id])+'</td></tr>').join('');
 const ticket=(pan,kg)=>'<tr class="part31"><th colspan="3">'+(pan?'В ковш':'В печь')+' · '+f(kg,rounded?6:9)+' кг</th></tr>'+weight(pan);
 return '<div class="total31"><div><span>'+(!z.exact?'Допустимый вариант · минимум не подтверждён':rounded?'Минимум затрат · без недобора':'Минимум до округления')+'</span><strong>'+rub31(z.total)+'</strong></div><div><span>'+(z.charges?'Затраты':'Сырьё')+' на кг</span><strong>'+(amount31.format(z.unit[0])===amount31.format(z.unit[1])?amount31.format(z.unit[0]):z.unit.map(n=>amount31.format(n)).join('–'))+' ₽</strong></div></div>'+
  '<div class="card31">'+stat31('Расплав '+stage31(j),rng31(liquid,9)+' кг','liquid31')+stat31('Сверх заказа',surplus[1]===0?'Точно по расчёту':rng31(surplus,6)+' г')+
  (compare?stat31('Доплата за запас по составу',rub31(compare.diff),'mint31')+stat31('Без запаса при тех же пределах массы',rub31(compare.other)):'')+
  (!rounded?'<p class="care31">До округления. Укажите шаг весов для каждого этапа перед взвешиванием.</p>':'')+
  '<table class="weights31"><thead><tr><th>Материал</th><th>Навеска, кг</th><th>Сумма, ₽</th></tr></thead><tbody>'+ticket(false,x.furnace)+(z.hasPan?ticket(true,x.ladle):'')+'</tbody></table>'+
  stat31('Сырьё',rub31(z.total-z.charges))+(z.charges?stat31('Прочие затраты',rub31(z.charges)):'')+
  '<h3>Состав '+(z.hasPan?'после обработки':'расплава')+', %</h3><table><thead><tr><th>Элемент</th><th>С запасом</th><th>Прогноз</th></tr></thead><tbody>'+actual+'</tbody></table>'+
  '<h3>Баланс массы</h3>'+(j.base?stat31('Остаток',f(j.base,6)+' кг'):'')+stat31('Загрузка в печь',f(x.furnace,9)+' кг')+(z.hasPan?stat31('До обработки',rng31(x.bath,9)+' кг')+stat31('Добавки в ковш',f(x.ladle,9)+' кг')+stat31('Перешло в расплав',rng31(x.gain,9)+' кг')+stat31('После обработки',rng31(x.end,9)+' кг'):'')+
  stat31('Потери',rng31(x.loss,9)+' кг')+'<p>Минимум ищется по стоимости всей плавки среди включённых материалов, при выбранных коэффициентах и пределах. Каждый интервал проверяется целиком.</p><p class="care31">'+esc(caveat31(j))+'</p>'+
  '<div class="buttons31">'+btn31('xlsx','Excel')+btn31('paper','Печать / PDF')+btn31('save','Сохранить расчёт')+'</div></div>';
}
function limits31(){
 const {j,t}=ecoCase31;
 for(const id of j.ids){
  const q=K.n(t['margin'+id]||0),b=j.limits[id],s=j.sides[id],a=[s[0]?b[0]+q:0,s[1]?b[1]-q:100];
  set('band31-'+id,a[0]<=a[1]?chemical31(a,s):'Проверьте');
 }
 const over=K.n(t.over||j.tol||String(Math.floor(K.n(t.step||0)*5e5)/1e6)),max=Math.min(j.target+over,K.n((j.rows.some(r=>r.pan)&&!j.before?t.vessel:t.cap)||1e6));
 set('bound31',max>=j.target&&over>=0?(over?'От '+f(j.target,6)+' до '+f(max,6)+' кг':'Точно '+f(j.target,6)+' кг')+(t.over?'':j.tol?' · по допуску':t.step?' · половина шага весов печи':''):'Сверьте массу и допустимый избыток.');
}
function calculate31(scroll=false){
 clearTimeout(timer31);
 const a=ecoCase31;if(!a||!$('eco31').open)return;
 const {j,t}=a;
 a.res=null;
 for(const el of $('body31').querySelectorAll('[aria-invalid]'))el.removeAttribute('aria-invalid');
 const missing=j.rows.filter((r,i)=>chosen31(j,t,i)&&!t['price'+i].trim());
 let body='';
 try{
  if(missing.length){
   const next=j.rows.indexOf(missing[0]);
   body='<div class="card31 pending31"><h3>Укажите цены партий</h3><p>Осталось заполнить '+missing.length+' из '+j.rows.filter((r,i)=>chosen31(j,t,i)).length+'. Для материалов, которых нет в наличии, снимите отметку или укажите нулевой запас.</p>'+btn31('price'+next,'К первой незаполненной цене')+'</div>';
  }else{
   a.res=M.solve31(j,t);
   body=result31(j,a.res);
   document.dispatchEvent(new Event('charge:calculated'));
  }
 }catch(e){
  if(e.field)$('eco-'+e.field)?.setAttribute('aria-invalid','true');
  a.plus=e.plus;
  body='<div class="error31"><h3>Проверьте ограничения</h3><p>'+esc(e.message)+'</p>'+(e.plus!=null?btn31('plus','Проверить избыток '+f(e.plus,6)+' кг'):'')+(e.field&&$('eco-'+e.field)?btn31('at-'+e.field,'К полю'):'')+'</div>';
 }
 html('answer31',body);
 set('barInfo31',a.res?rub31(a.res.total)+' · '+rng31(a.res.liquid,6)+' кг':missing.length?'Нужны цены':'Проверьте условия');
 if(scroll)$('answer31').scrollIntoView({block:'start'});
}
function current31(){
 const a=ecoCase31;
 if(!a)return;
 saved31.set(a.key,clone(a.t));
 if(saved31.size>12)saved31.delete(saved31.keys().next().value);
}
function history31(){
 const list=[...recent31.values()];
 show('history31',list.length>1);
 html('history31',list.map((a,i)=>'<button data-alt31="'+i+'" aria-pressed="'+(a===ecoCase31)+'">'+esc(name31(a.j))+'</button>').join(''));
}
function render31(a){
 clearTimeout(timer31);current31();ecoCase31=a;current31();
 const {j,src}=a;
 recent31.set(j.grade,a);if(recent31.size>6)recent31.delete(recent31.keys().next().value);
 const top=$('eco31');
 show('warn31',false);history31();
 set('name31',name31(j)+' '+stage31(j));
 set('sub31','Экономичная шихта · без недобора');
 const meta=[j.demo?'Учебная плавка':'',j.standard,j.wallMm?'Стенка '+j.wallMm+' мм':j.wall||j.variant,j.quick?(src.options.recycle?'С возвратом':'Без возврата'):'',j.quick?'Обработка «Сэндвич»':j.planned?'Обработка по заданию':'',j.heat.common?'Угар '+(j.quick?'основы':'загрузки')+' '+a.t.pburn+' %':'Угар по партиям'].filter(Boolean);
 html('body31','<p id="meta31">'+esc(meta.join(' · '))+'</p><div class="columns31"><div id="entries31">'+
  (src.catalog?'<p class="note31">Материалы выбраны из справочника. Оставьте только имеющиеся партии. Для своего списка выберите «Сырьё» в основном задании.</p>':'')+
  controls31(a)+'</div><div id="answer31" aria-live="polite"></div></div><div class="footer31"><b id="barInfo31"></b>'+btn31('top','К заданию','top31')+btn31('save','Сохранить расчёт','save31')+btn31('run','Подобрать без недобора','primary31')+'</div>');
 if(!top.open)top.showModal();top.scrollTop=0;
 limits31();calculate31();
}
function snapshot31(a){
 return {kind:'ural-economy',version:1,source:a.src,keys:a.j.rows.map(r=>r.name),values:a.t};
}
function ecoOpen31(obj){
 if(obj?.kind!=='ural-economy'||obj.version!==1||typeof obj.source?.quick!=='boolean')throw Error('Откройте файл экономичного подбора.');
 const a=make31(obj.source,obj.values);
 if(JSON.stringify(obj.keys)!==JSON.stringify(a.j.rows.map(r=>r.name)))throw Error('Состав материалов изменился. Проверьте исходный проект.');
 render31(a);
}
function warning31(message){
 show('warn31',true);set('warn31',message);$('eco31').scrollTop=0;
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-eco31]');
 if(!el)return;
 try{render31(from31(el.dataset.eco31));}
 catch(error){
  if($('workPanel').open)errPanel(error.message);
  else{toast(error.message);set('tease31',error.message);if(needWall(d()))$('wallMm')?.focus();}
 }
});
$('close31').onclick=()=>$('eco31').close();
$('eco31').addEventListener('close',()=>{clearTimeout(timer31);current31();if(d()&&plan())launch31(d());});
$('load31').onclick=()=>$('file31').click();
$('file31').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{if(file.size>2000000)throw Error('Размер проекта превышает 2 МБ.');ecoOpen31(JSON.parse((await file.text()).replace(/^\uFEFF/,'')));}
 catch(err){warning31(err instanceof SyntaxError?'Проверьте формат файла.':err.message);}
};
$('eco31').addEventListener('input',e=>{
 const el=e.target,k=el.dataset.in31,i=el.dataset.use31,a=ecoCase31;
 if(!a)return;
 show('warn31',false);
 if(i!=null){
  a.t['on'+i]=el.checked?'1':'';
  $('ecoRow-'+i).classList.toggle('off31',!el.checked);
  for(const key of ['price','stock'])$('eco-'+key+i).disabled=!el.checked;
 }else if(k)a.t[k]=el.value.trim();else return;
 if(k==='pburn')set('meta31',$('meta31').textContent.replace(/Угар (основы|загрузки) .*$/,'Угар $1 '+a.t.pburn+' %'));
 current31();clearTimeout(timer31);limits31();a.res=null;
 set('barInfo31','Пересчёт…');html('answer31','<div class="card31 pending31">Проверяю ограничения…</div>');
 timer31=setTimeout(()=>calculate31(),310);
});
$('eco31').addEventListener('click',e=>{
 const pick=e.target.closest('[data-alt31]');
 if(pick){render31([...recent31.values()][+pick.dataset.alt31]);return;}
 const op=e.target.closest('[data-opt31]')?.dataset.opt31,a=ecoCase31;
 if(!op||!a)return;
 if(op==='top'){$('eco31').scrollTop=0;return;}
 if(op==='run'){calculate31(true);return;}
 if(op==='plus'&&Number.isFinite(a.plus)){
  a.t.over=$('eco-over').value=K.dec(a.plus);limits31();current31();calculate31(true);return;
 }
 if(op.startsWith('price')||op.startsWith('at-')){
  const field=$('eco-'+op.replace(/^at-/,''));if(field){if(field.closest('details'))field.closest('details').open=true;field.focus();field.scrollIntoView({block:'center'});}return;
 }
 const title='Экономичная шихта '+a.j.grade.replace(/[\\/:*?"<>|]/g,' ')+' — '+f(a.j.target,6)+' кг';
 if(op==='save')save(new Blob([JSON.stringify(snapshot31(a))],{type:'application/json'}),title+'.json');
 if(op==='xlsx'&&a.res)save(window.meltWorkbook(tables31(a)),title+'.xlsx');
 if(op==='paper'&&a.res)window.print();
});

function tables31(a){
 const {j,t,res:z}=a,{x}=z,tab=(name,widths,rows)=>({name,widths,rows,heat22:true});
 const about=[
  ['Экономичная шихта',j.grade],['Заказ, кг',j.target],['Этап',stage31(j)],['Допустимый избыток, кг',z.upper],
  ['Верхняя граница, кг',z.top],['Расплав от, кг',z.liquid[0]],['Расплав до, кг',z.liquid[1]],
  ['Сырьё, ₽',z.total-z.charges],['Прочие затраты, ₽',z.charges],['Всего, ₽',z.total],
  ['На килограмм от, ₽',z.unit[0]],['На килограмм до, ₽',z.unit[1]],
  ['Минимум затрат',z.exact?'Подтверждён для включённых партий и условий расчёта':'Оптимальность не подтверждена'],
  ['Взвешивание',z.rounded?'Учтён шаг весов':'До округления. Уточните шаг весов.'],
  ['Шаг весов печи, кг',z.step||'Без округления'],
  ...(z.hasPan?[['Шаг весов ковша, кг',j.planned?'По заданию':z.panStep||'Без округления']]:[]),
  ...(z.compare?[['Без запаса по составу, ₽',z.compare.other],['Доплата за запас, ₽',z.compare.diff]]:[]),
  ['Основание',j.standard||'По заданию'],['Условия',j.wallMm?'Стенка '+j.wallMm+' мм · '+j.wall:j.wall||j.variant||'По заданию'],
  ['Вместимость печи, кг',t.cap?K.n(t.cap):'Не задана'],...(z.hasPan?[['Вместимость ковша, кг',t.vessel?K.n(t.vessel):'Не задана']]:[]),
  ['Проверка',caveat31(j)]];
 const weights=[['Материал','Этап','Доступно, кг','Минимум, кг','Навеска, кг','Цена, ₽/кг','Сумма, ₽'],
  ...j.rows.flatMap((r,i)=>z.active[i]?[[r.name,r.pan?'Ковш':'Печь',t['stock'+i]?z.active[i]:'По потребности',r.fixed??r.min??0,z.kg[i],z.cost[i],z.lines[i]]]:[])];
 const comp=[['Элемент','От, %','До, %','Запас, п. п.','С запасом от, %','С запасом до, %','Итог от, %','Итог до, %'],
  ...j.ids.map(id=>[id,...j.limits[id].map((v,k)=>j.sides[id][k]?v:'—'),z.margins[id],...z.spec[id].map((v,k)=>j.sides[id][k]?v:'—'),...x.after[id]])];
 const balance=[['Стадия','От, кг','До, кг'],['Остаток',j.base,j.base],['В печь',x.furnace,x.furnace],['В печи',...x.bath],
  ...(z.hasPan?[['В ковш',x.ladle,x.ladle],['Из добавок в металл',...x.gain],['После обработки',...x.end]]:[]),['Потери',...x.loss]];
 const inputs=[['Материал','Элемент','От, %','До, %','По анализу, %'],...j.rows.flatMap((r,i)=>!z.active[i]?[]:Object.entries(r.chem).map(([id,b])=>[r.name,id,...b,t['a'+i+id]?K.n(t['a'+i+id]):'Интервал']))];
 const process=[['Параметр','Значение'],['Расчёт','Одна загрузка и один набор коэффициентов. Интервал учитывается полностью.'],
  ...j.fields.map(def=>[def.label+', %',z.ps[def.key]?K.n(z.ps[def.key]):def.section==='Ковш'?'По балансу массы':'По выходу']),
  ...j.rows.flatMap((r,i)=>r.pan?[[r.name+' · норма, кг/т',r.rate?rng31(r.rate):'По заданию'],[r.name+' · расход, кг/т',rng31(x.doses[i])]]:[])];
 return [tab('Задание',[35,72],about),tab('Навески',[36,14,18,16,16,16,18],weights),tab('Состав',[15,13,13,15,17,17,18,18],comp),tab('Баланс',[34,23,23],balance),tab('Сырьё',[39,16,14,14,23],inputs),tab('Параметры',[52,64],process)];
}
function paper31(){
 const a=ecoCase31;if(!a?.res)return '<p>До печати выполните подбор.</p>';
 const groups=tables31(a);
 const block=n=>'<section class="'+(n===0?'summary31':'')+'"><h2>'+groups[n].name+'</h2><table>'+groups[n].rows.map((row,k)=>'<tr>'+row.map(cell=>'<'+(k?'td':'th')+'>'+esc(typeof cell==='number'?f(cell,9):cell)+'</'+(k?'td':'th')+'>').join('')+'</tr>').join('')+'</table></section>';
 return '<div class="paper31"><h1>УралИндуктор · '+esc(name31(a.j))+'</h1>'+block(0)+block(1)+'<div class="new31">'+block(2)+block(3)+block(5)+'</div>'+block(4)+'</div>';
}

show('tool',true);
book.trim.policy='open';
if(['#marshrut','#ocenka','#orientir','#podbor','#bez-vozvrata','#naveski','#plavka','#kompensatsiya','#kovsh'].includes(location.hash)){
  book.plan=M.init('plan',false);book.trim=M.init('trim',false);book.trim.policy=book.plan.policy='guide';
  G.apply(book.plan,'ВЧ50','thin',false);book.plan.basis='after';guided15.add(book.plan);
  if(['#ocenka','#orientir','#podbor','#bez-vozvrata','#naveski','#plavka','#kompensatsiya','#kovsh'].includes(location.hash))book.plan.target='1000';
}
else if(location.hash==='#chugun'){
  const v=M.init('plan',false);
  Object.assign(v,{demo:true,policy:'guide',step:'0,1',tol:'',target:'900',cap:'1200',goal:'mass',wallMm:'40'});
  G.apply(v,'ВЧ50','thin',false);
  v.rows=[M.row(v.els.length)];
  for(const h of Object.values(v.inactive))h.chem=h.chem.slice(0,1);
  F.replace(v,0,{code:'metal-ВЧ40-thin',from:''});v.rows[0].stock='450';book.plan=v;
}
else if(location.hash==='#nabor'){
  const v=M.init('plan',false);
  Object.assign(v,{demo:true,policy:'guide',step:'0,1',tol:'',target:'900',cap:'1200',goal:'mass'});
  G.apply(v,'35Л','',false);
  v.rows=[M.row(v.els.length)];
  for(const h of Object.values(v.inactive))h.chem=h.chem.slice(0,1);
  F.replace(v,0,{code:'metal-35',from:''});
  v.rows[0].stock='1000';book.plan=v;
}
else if(location.hash==='#pomoshchnik')loadCoachExample();
else if(location.hash==='#start'){book.plan=M.init('plan',false);book.trim=M.init('trim',false);book.trim.policy=book.plan.policy='guide';}
else if(location.hash==='#massa-20l')loadMassExample();
else if(location.hash==='#primer-shihty')referenceExample(false,true,true);
else if(location.hash==='#primer-iron')referenceExample(true,true,true);
else if(location.hash==='#sravnenie-20l')referenceExample(false,true,false);
else{book.plan=M.init('plan',false);book.trim=M.init('trim',false);book.trim.policy=book.plan.policy='guide';}
startWorkshop();
if(['#marshrut','#ocenka','#orientir','#podbor'].includes(location.hash))requestAnimationFrame(()=>{document.querySelector('.workTitle').scrollIntoView({block:'start'});if(['#ocenka','#orientir','#podbor'].includes(location.hash))report16();});
refreshResume22();
if(location.hash==='#kovsh')requestAnimationFrame(()=>{document.querySelector('.workTitle').scrollIntoView({block:'start'});start22();if(desk22?.t&&$('desk22'))showLadle24(desk22);});
if(location.hash==='#kompensatsiya')requestAnimationFrame(()=>{document.querySelector('.workTitle').scrollIntoView({block:'start'});start22();if(desk22?.t&&$('desk22'))proposal22(desk22,'protect');});
if(location.hash==='#plavka')requestAnimationFrame(()=>{document.querySelector('.workTitle').scrollIntoView({block:'start'});start22();});
if(location.hash==='#naveski')requestAnimationFrame(()=>{document.querySelector('.workTitle').scrollIntoView({block:'start'});start21();});
if(location.hash==='#bez-vozvrata')requestAnimationFrame(()=>{document.querySelector('.workTitle').scrollIntoView({block:'start'});open20();});
if(['#chugun','#nabor'].includes(location.hash))requestAnimationFrame(()=>$('coach').scrollIntoView({block:'start'}));
if(['#massa-20l','#pomoshchnik'].includes(location.hash))requestAnimationFrame(()=>$('steps').scrollIntoView({block:'start'}));
function pin(){
  const out=$('output');
  out.style.setProperty('--stuck',Math.min(12,innerHeight-out.offsetHeight-12)+'px');
}
if('ResizeObserver' in window)new ResizeObserver(pin).observe($('output'));
window.addEventListener('resize',pin);pin();
})();

