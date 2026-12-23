/* Поиск целей и отдельное рабочее место для сплавов на основе Al и Cu. */
(function(){
'use strict';
const G=window.MeltGrades,M=window.Melt;
const $=id=>document.getElementById(id), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(x,n=6)=>Number(x).toLocaleString('ru-RU',{maximumFractionDigits:n});
const value=x=>String(x??'').replace('.',',');
const elem=(id,rule)=>M.element(id,value(rule[0]),value(rule[1]));
const label=e=>e.id+' '+(e.lo&&e.hi?e.lo+'–'+e.hi:e.lo?'≥ '+e.lo:'≤ '+e.hi);
const colorGroups={alCast:'Алюминиевые литейные',al:'Алюминиевые деформируемые',brass:'Латуни',bronze:'Бронзы литейные',worked:'Бронзы деформируемые'};
const alloys=new Map();
function alloy(grade,family26,standard,checks,tip=''){
 const limits=Object.entries(checks).map(([id,r])=>elem(id,r));
 alloys.set(grade,{grade,family26,standard:'ГОСТ '+standard,limits,tip,title26:colorGroups[family26]});
}
const casting='Ориентир для отливки. Условия для чушки и предельные примеси сверяйте отдельно.';
alloy('АК12','alCast','1583-93',{Si:[10,13]},casting);
alloy('АК9','alCast','1583-93',{Si:[8,11],Mg:[.2,.4],Mn:[.2,.5]},casting);
alloy('АК13','alCast','1583-93',{Si:[11,13.5],Mg:[.1,.2],Mn:[.1,.5]},casting);
const product='Для деформируемой продукции. Уточните остальные ограничения по заказу.';
alloy('АМг2','al','4784-2019',{Mg:[1.8,2.6],Mn:[.1,.6]},product);
alloy('АМг3','al','4784-2019',{Mg:[3.2,3.8],Mn:[.3,.6],Si:[.5,.8]},product);
alloy('АМг5','al','4784-2019',{Mg:[4.8,5.8],Mn:[.3,.8],Ti:[.02,.1]},product+' Содержание бериллия проверьте отдельно.');
alloy('АМг6','al','4784-2019',{Mg:[5.8,6.8],Mn:[.5,.8],Ti:[.02,.1]},product+' Содержание бериллия проверьте отдельно.');
function brass(code,min,max){
 alloy(code,'brass','15527-2004',{Cu:[min,max]},'Латунь для обработки давлением. Цель задаётся по меди. Для цинка проверяйте баланс и фактический анализ.');
}
brass('Л63',62,65);brass('Л68',67,70);brass('Л70',69,71);brass('Л90',88,91);
const tin='Оловянная литейная бронза. Проверьте примеси и условия поставки.';
alloy('БрО5Ц5С5','bronze','613-79',{Sn:[4,6],Zn:[4,6],Pb:[4,6]},tin);
alloy('БрО8Ц4','bronze','613-79',{Sn:[7,9],Zn:[4,6]},tin);
alloy('БрО10Ф1','bronze','613-79',{Sn:[9,11],P:[.4,1.1]},tin);
alloy('БрО10С10','bronze','613-79',{Sn:[9,11],Pb:[8,11]},tin);
alloy('БрА5','worked','18175-78',{Al:[4,6]},product);
alloy('БрАЖ9-4','worked','18175-78',{Al:[8,10],Fe:[2,4]},product);
alloy('БрАМц9-2','worked','18175-78',{Al:[8,10],Mn:[1.5,2.5]},product);
const dialog=$('library26'),nf=$('nonferrous26'),finder=$('query26'),list=$('matches26');
let color=false,mode='plan',activeResult=null;
const opt=(id,title,selected)=>'<option value="'+esc(id)+'"'+(id===selected?' selected':'')+'>'+esc(title)+'</option>';
function options(map,groups,selected){
 return Object.entries(groups).map(([id,title])=>'<optgroup label="'+esc(title)+'">'+[...map.values()].filter(z=>z.family26===id).map(z=>opt(z.grade,z.grade+' · '+title.toLowerCase(),selected)).join('')+'</optgroup>').join('');
}
const aliases={A:'А',B:'В',C:'С',E:'Е',H:'Н',K:'К',M:'М',O:'О',P:'Р',T:'Т',X:'Х',Y:'У'};
const key=q=>q.toUpperCase().replace(/[ABCEHKMOPTXY]/g,c=>aliases[c]).replace(/[\s,.\-—–]/g,'');
function listGrades(){
 const needle=key(finder.value),group=$('family26').value,selected=color?data().grade:$('gradePick').value;
 const rows=[...(color?alloys:G.catalog).values()].filter(c=>(!group||c.family26===group)&&(!needle||key(c.grade).includes(needle)||key(c.title26).includes(needle)||key(c.standard).includes(needle)));
 const score=c=>key(c.grade)===needle?0:key(c.grade).startsWith(needle)?1:2;
 rows.sort((a,b)=>score(a)-score(b)||a.grade.localeCompare(b.grade,'ru',{numeric:true}));
 $('found26').textContent='Найдено '+rows.length+' из '+(color?alloys.size:G.catalog.size);
 list.innerHTML=rows.map(c=>{
  const cond=c.conditions?Object.keys(c.conditions)[0]:'',spec=color?c:G.resolve(c.grade,cond,false);
  const sub=c.group==='ductile'?' · до 50 мм для сравнения':c.group==='cast'?' · уточните S и P':'';
  const limits=spec.limits.map(label).join(' · ')+(c.ti5?' · Ti ≥ 5 × C':'');
  return '<button type="button" data-pick26="'+esc(c.grade)+'" class="tile26'+(c.grade===selected?' selected26':'')+'"><span class="pair26"><strong>'+esc(c.grade)+'</strong><small>'+esc(c.standard)+'</small></span><span class="sub26">'+esc(c.title26+sub)+'</span><span>'+esc(limits)+'</span></button>';
 }).join('')||'<p>Совпадений нет. Проверьте обозначение, попробуйте его часть или выберите другую группу.</p>';
 list.scrollTop=0;
}
function find(){
 $('section26').textContent=color?'Цветные сплавы':'Сталь и чугун';
 $('family26').innerHTML=opt('','Все группы','')+Object.entries(color?colorGroups:G.family26).map(([i,t])=>opt(i,t)).join('');
 finder.value='';finder.placeholder=color?'Например, АК12 или БрО5Ц5С5':'Например, 110Г13Л, 40Х или ВЧ50';
 listGrades();dialog.showModal();finder.focus();
}
$('search26').onclick=find;$('exit26').onclick=()=>dialog.close();
finder.oninput=listGrades;$('family26').onchange=listGrades;
finder.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();const first=list.querySelector('button');if(first&&(list.children.length===1||key(first.dataset.pick26)===key(finder.value)))first.click()}};
list.onclick=e=>{
 const b=e.target.closest('[data-pick26]');if(!b)return;
 const name=b.dataset.pick26;dialog.close();
 if(color){pick(name);$('nfGrade26').focus();return}
 const sel=$('gradePick');if(sel.value!==name){sel.value=name;sel.dispatchEvent(new Event('change',{bubbles:true}))}
 $('gradePick').scrollIntoView({block:'center'});
};
const btn=(id,text,cls='')=>'<button type="button" class="'+cls+'" data-act26="'+id+'">'+text+'</button>';
const field=(title,path,v,ph='',text=false)=>'<label>'+esc(title)+'<input data-path26="'+path+'" id="nf26-'+path.replaceAll('.','-')+'" value="'+esc(v)+'" placeholder="'+esc(ph)+'" inputmode="'+(text?'text':'decimal')+'" maxlength="'+(text?60:24)+'" autocomplete="off"></label>';
const warn=(t,cls='')=>'<div class="info26 '+cls+'">'+esc(t)+'</div>';
const line=(t,v)=>'<div class="line26"><span>'+esc(t)+'</span><b>'+esc(v)+'</b></div>';
const checkText='Проверены только перечисленные элементы. Остальной состав, примеси, технологию и свойства проверяйте отдельно.';
const summary=()=>'<div class="active26">'+targets().map(e=>'<span>'+esc(label(e))+' %</span>').join('')+'</div>';
/* Материалы и область применения. Границы массовых долей относятся к сырью,
   а не к готовым изделиям. Для неизвестного элемента ноль не подставляется. */
const dec=x=>value(+Number(x).toFixed(6));
const n=s=>Number(String(s).replace(',','.'));
const has=x=>String(x??'').trim().length>0;
const db=new Map();
function commodity(code,title,element,floor,doc,trace,base){
 db.set(code,{code,title,element,floor,doc,trace,base,major:'≥'+dec(floor)});
}
commodity('A7','Алюминий А7','Al',99.7,'ГОСТ 11069-2019',{Si:.15,Fe:.16,Cu:.01,Mn:.03,Mg:.02,Zn:.04,Ti:.01},'both');
commodity('Si','Кремний Кр00','Si',99,'ГОСТ 2169-2024',{Fe:.4,Al:.3},'al');
commodity('Si2202','Кремний 2202','Si',99.5,'Сорт 2202 · спецификация 2025',{Fe:.2,Al:.2},'al');
commodity('Cu','Медь М0к','Cu',99.97,'ГОСТ 859-2014',{Fe:.001,Zn:.001,Pb:.001,Sn:.001,P:.001,Sb:.001},'cu');
commodity('Zn','Цинк Ц0','Zn',99.975,'ГОСТ 3640-94',{Cu:.001,Fe:.005,Pb:.013,Sn:.001,Al:.005},'cu');
commodity('Mg','Магний Мг90','Mg',99.9,'ГОСТ 804-93',{Si:.009,Fe:.04,Cu:.004,Mn:.03},'al');
commodity('Mn','Марганец Мн998','Mn',99.8,'ГОСТ 6008-90',{},'both');
commodity('Sn','Олово О1','Sn',99.9,'ГОСТ 860-75',{},'cu');
commodity('Pb','Свинец С1','Pb',99.985,'ГОСТ 3778-98',{},'cu');
commodity('Fe','Железо Mairon SHP','Fe',99.99,'TOHO ZINC · типовой анализ',{},'cu');
Object.assign(db.get('Fe'),{major:'99,99',typical:true});
function master(code,title,element,major,doc,trace,base){
 db.set(code,{code,title,element,major,doc,trace,base,master:true});
}
master('AS','Лигатура AlSi50 (A)','Si','47–53','ГОСТ Р 53777-2010',{Mn:.05,Mg:.05,Cu:.05,Fe:.3,Ti:.05,Zn:.05},'al');
master('AT','Лигатура AlTi5','Ti','4,5–5,5','ГОСТ Р 53777-2010',{Si:.2,Mn:.05,Mg:.05,Cu:.05,Fe:.3,Zn:.05},'al');
master('MP','Фосфористая медь МФ9','P','8–9,5','ГОСТ 4515-93',{Fe:.15},'cu');
const isAl=c=>['alCast','al'].includes(c.family26);
const mainMetal=c=>isAl(c)?'Al':'Cu';
function suggest(c){
 if(c.family26==='brass')return ['Cu','Zn'];
 return [isAl(c)?'A7':'Cu',...c.limits.map(e=>({Ti:'AT',P:'MP',Al:'A7',Si:c.grade==='АК13'?'Si2202':'Si'})[e.id]||e.id)];
}
function fits(c,b){
 return !b||suggest(c).includes(b.code)||['AS','Si','Si2202'].includes(b.code)&&isAl(c)&&c.limits.some(e=>e.id==='Si');
}
function refContent(b,id){
 if(!b)return '';
 if(id===b.element)return b.major;
 if(Object.hasOwn(b.trace,id))return '≤'+dec(b.trace[id]);
 if(b.code==='MP'&&id==='Sn')return '≤0,5';
 // По минимальной чистоте ограничиваем возможный остаток сверху.
 return b.floor==null?'':'≤'+dec(100-b.floor);
}
function auditRules(c){
 const a=c.grade;
 if(a==='АК12')return {Fe:.7,Cu:.6,Zn:.3,Mg:.1,Mn:.5,Ti:.1};
 if(a==='АК9')return {Cu:1,Zn:.5,Ni:.3};
 if(a==='АК13')return {Cu:.1,Zn:.15,Ti:.2};
 if(c.family26==='al')return {Fe:a==='АМг6'?.4:.5,Cu:a==='АМг2'?.15:.1,Zn:a==='АМг2'?.15:.2};
 if(c.family26==='brass')return {Pb:a==='Л63'?.07:a==='Л70'?.05:.03,Fe:a==='Л63'?.2:a==='Л70'?.07:.1,Sb:a==='Л70'?.002:.005};
 if(c.family26==='bronze')return {Fe:a==='БрО5Ц5С5'?.4:a==='БрО8Ц4'?.3:.2,Al:a==='БрО5Ц5С5'?.05:.02,Si:a==='БрО5Ц5С5'?.05:.02};
 return {Sn:.1,Pb:a==='БрАЖ9-4'?.01:.03,Si:.1};
}
// Выход рассчитывается по балансу навески на массу сохранившегося компонента.
// Открытая индукционная тигельная печь с чистой шихтой. Только предварительная оценка.
function effective(id,position){
 let allowance;
 if(id==='Al')allowance=1+position*.5;
 else if(['Cu','Si','Mn','Sn','Fe'].includes(id))allowance=.5+position*.5;
 else if(id==='Zn')allowance=1+position*2;
 else if(id==='Mg')allowance=2+position;
 else if(id==='Pb')allowance=.5+position*1.5;
 else return '';
 return dec(10000/(100+allowance));
}
const variants27=[{title:'Малый угар',p:0},{title:'Средний угар',p:.5},{title:'Большой угар',p:1}];
const goals27={margin:'Запас до границ',mass:'Минимум сырья',cost:'Минимум затрат',recycle:'Максимум лома и возврата'};
const condition27='Открытая индукционная тигельная печь · чистая шихта';
const emptyLot=()=>({kind:'',code:'',name:'',stock:'',yield:'',price:'',chem:{},trace:{}});
const blank=(plan=true)=>({grade:'',mass:'',step:'',cap:'',goal:plan?'margin':'mass',lots:[emptyLot()],samples:{},edit:{},guide:plan,extra:{},tol:'',lock:null,charges:'',reserve:{},over30:'',ref28:'',strategy:'main',choice:1});
let saved={plan:blank(true),trim:blank(false)},stash={plan:{},trim:{}};
const data=()=>saved[mode],spec=()=>alloys.get(data().grade);
const other28=l=>l.kind==='scrap'||l.kind==='return';
const isOff28=l=>has(l.stock)&&number27.test(l.stock.trim())&&n(l.stock)===0;
const types28=c=>({scrap:isAl(c)?'Алюминиевый лом':c.family26==='brass'?'Латунный лом':'Бронзовый лом',return:'Собственный возврат'});
const recipes28={main:'По заданию',base:'Без лома и возврата',reuse:'Максимум лома и возврата',cheap:'Минимум затрат',safe:'С запасом по составу',pure:'Без лома · минимум затрат',cover:'Без недобора'};
function raw28(z,kind){
 const lot=emptyLot(),title=types28(alloys.get(z.grade))[kind];
 let i=1;lot.kind=kind;lot.name=title;
 while(z.lots.some(l=>l.name.toLowerCase()===lot.name.toLowerCase()))lot.name=title+' № '+(++i);
 return lot;
}
function targets(z=data()){
 return (alloys.get(z.grade)?.limits||[]).map(e=>({...e,...z.edit[e.id]})).concat(Object.entries(z.extra).map(([id,e])=>({id,...e})));
}
function makeLot(key,z){
 const l=emptyLot(),b=db.get(key);
 if(!b)return key.startsWith('@')?raw28(z,key.slice(1)):l;
 l.code=key;l.name=b.title;
 for(const e of targets(z))l.chem[e.id]=refContent(b,e.id);
 return l;
}
function assign(z){
 const c=alloys.get(z.grade);
 z.lots=c?suggest(c).map(k=>makeLot(k,z)):[emptyLot()];
}
function rate(z,l,id,pos){
 if(id&&has(l.chem['r'+id]))return l.chem['r'+id];
 const b=db.get(l.code);
 if(!id)return has(l.yield)?l.yield:z.guide&&b&&!b.master?effective(b.element,pos):'';
 if(!z.guide||!b)return '';
 if(b.master)return '';
 if(b.element===id)return rate(z,l,null,pos);
 if(!effective(id,pos))return '';
 // Для примеси в партии основного легирующего элемента соблюдаем совместный баланс.
 if(targets(z).some(e=>e.id===b.element))return rate(z,l,null,pos);
 return effective(id,pos);
}
function measured(z){return z.lots.some(l=>has(l.yield)||Object.keys(l.chem).some(k=>k.startsWith('r')&&has(l.chem[k])))}
function changed27(z,l){
 return !l.code||targets(z).some(e=>l.chem[e.id]!==refContent(db.get(l.code),e.id));
}
function sourceText(z){
 const edited=z.lots.some(l=>!isOff28(l)&&(changed27(z,l)||Object.values(l.trace).some(has)));
 return !z.guide?'Пользовательские коэффициенты':(measured(z)||edited?'Справочная оценка с правками':'Справочная оценка');
}

const number27=/^(?:\d{1,9}(?:[.,]\d{1,6})?|[.,]\d{1,6})$/;
function decimal27(v,title,min=0,max=100){
 const x=String(v??'').trim();
 if(!number27.test(x)||n(x)<min||n(x)>max)throw Error(title+' — введите число от '+dec(min)+' до '+dec(max)+', до шести знаков после запятой.');
 return n(x);
}
function span27(s){
 const t=String(s||'').trim(),v=t.replace(/^(≤|≥|<=|>=)\s*/,'').split(/\s*(?:–|—|-|\.\.)\s*/);
 if(!v.every(x=>number27.test(x)&&n(x)<=100)||v.length>2)return null;
 const lo=/^(≤|<=)/.test(t)?0:n(v[0]),hi=/^(≥|>=)/.test(t)?100:n(v.at(-1));
 return lo<=hi?[lo,hi]:null;
}
function issues27(z,plan,scenario=.5){
 const miss=[];
 const add=(path,title)=>miss.push({path,title});
 const c=alloys.get(z.grade);
 if(!c)add('grade','Выберите марку.');
 if(!has(z.mass))add('mass',plan?'Укажите массу готового расплава.':'Укажите массу расплава при отборе пробы.');
 if(!c)return miss;
 if(plan&&z.lock)for(const [i,x]of z.lock.weights.entries())if(!has(x))add('hold28-'+i,'Укажите навеску для «'+z.lots[i].name+'» или введите 0.');
 if(!plan&&!has(z.cap))add('cap','Укажите предельную массу после доводки.');
 const els=targets(z);
 if(!plan)for(const {id}of els)if(!has(z.samples[id]))add('samples.'+id,'Введите содержание '+id+' в пробе.');
 z.lots.forEach((l,i)=>{
   if(!plan&&unused27(l))return;
   if(z.lock&&number27.test(String(z.lock.weights[i]).trim())&&n(z.lock.weights[i])===0)return;
   const name=l.name||'Материал '+(i+1),k='lots.'+i+'.';
   if(has(l.stock)&&number27.test(l.stock.trim())&&n(l.stock)===0)return;
   if(!has(l.name))add(k+'name','Выберите материал или укажите название партии '+(i+1)+'.');
   if(!fits(c,db.get(l.code)))add('lot27-'+i,name+' не входит в набор для '+c.grade+'. Выберите подходящий материал.');
   if(!z.lock&&z.goal==='cost'&&!has(l.price))add(k+'price',name+' — укажите цену.');
   
   if(!has(rate(z,l,null,scenario)))add(k+'yield',name+' — нужен выход в металл.');
   els.forEach(({id})=>{
     if(!has(l.chem[id]))add(k+'chem.'+id,name+' — нужен анализ по '+id+'.');
     else if(!has(rate(z,l,id,scenario))&&span27(l.chem[id])?.[1]!==0)add(k+'chem.r'+id,name+' — укажите усвоение '+id+'.');
   });
 });
 return miss;
}
const unused27=l=>![l.code,l.name,l.stock,l.price,l.yield,...Object.values(l.chem)].some(has);
function model27(z,plan,pos){
 const missing=issues27(z,plan,pos);if(missing.length)throw Error(missing.map(e=>e.title).join(' '));
 const mass=decimal27(z.mass,'Масса расплава, кг',.001,1e6);
 const v=M.init(plan?'plan':'trim',false);
 Object.assign(v,{grade:z.grade,goal:z.goal,cap:z.cap,step:z.step,tol:plan?z.tol:'',els:targets(z).map(e=>M.element(e.id,e.lo,e.hi,plan?'':z.samples[e.id]||''))});
 v[plan?'target':'base']=z.mass;
 if(plan&&v.goal==='margin'&&!v.els.some(e=>has(e.lo)&&has(e.hi)&&n(e.hi)>n(e.lo)))v.goal='mass';
 const bound=plan?mass+(has(z.tol)?decimal27(z.tol,'Допуск по массе, кг',0,1e6):0):Math.max(0,decimal27(z.cap,'Вместимость, кг',.001,1e6)-mass);
 v.rows=z.lots.map((l,i)=>{
   if(!plan&&unused27(l))return M.row(v.els.length);
   if(z.lock&&number27.test(String(z.lock.weights[i]).trim())&&n(z.lock.weights[i])===0)return M.row(v.els.length,l.name||'Без навески','0');
   const r=M.row(v.els.length,l.name,l.stock,l.price);
   if(other28(l))r.role='return';
   if(has(l.stock)&&number27.test(l.stock.trim())&&n(l.stock)===0){if(!has(l.name))r.name='Исключённая партия '+(i+1);return r;}
   const inputs=v.els.map(e=>span27(l.chem[e.id])?.[0]||0);
   for(const id of Object.keys(auditRules(alloys.get(z.grade)))){
    if(has(l.trace[id])&&!v.els.some(e=>e.id===id)){
     const interval=span27(l.trace[id]);
     if(!interval)throw Error(l.name+' · '+id+' — уточните содержание примеси в пределах от 0 до 100 %.');
     inputs.push(interval[0]);
    }
   }
   if(inputs.reduce((a,b)=>a+b,0)>100+1e-9)throw Error(l.name+' — сумма нижних границ состава и примесей больше 100 %.');
   r.yield=rate(z,l,null,pos);
   const y=decimal27(r.yield,l.name+' · выход, %',.001,100);
   // Из массы расплава следует конечный предел навески. Это не остаток на складе.
   if(!has(l.stock))r.stock=z.lock?'1000000':String(Math.min(1e6,Math.max(1,Math.ceil(100*bound/y+1+(has(z.step)?n(z.step)*2:0)))));
   r.chem=v.els.map(({id})=>({value:l.chem[id],recovery:rate(z,l,id,pos)||'0'}));
   return r;
 });
 if(v.rows.every(r=>r.stock&&n(r.stock)===0))throw Error('Все материалы исключены нулевым запасом. Снимите ограничение или измените доступную массу.');
 return v;
}
const genitive28={C:'углерода',Si:'кремния',Mn:'марганца',S:'серы',P:'фосфора',Cr:'хрома',Ni:'никеля',Mo:'молибдена',Cu:'меди',V:'ванадия',Ti:'титана',Al:'алюминия',W:'вольфрама',Co:'кобальта',Sn:'олова',B:'бора',Mg:'магния',N:'азота',Nb:'ниобия',As:'мышьяка',Zn:'цинка',Fe:'железа',Pb:'свинца',Zr:'циркония',Sb:'сурьмы'};
function audit27(z,r){
 const c=alloys.get(z.grade),rules=auditRules(c),list=[];
 const extras=Object.keys(rules).filter(id=>!r.analysis.some(a=>a.id===id));
 // Верхняя оценка по всей входящей массе примеси без вычета потерь.
 for(const id of extras){
   let total=0,known=r.plan||has(z.samples[id]),largest=null,question=null;
   if(!r.plan&&known)total=r.base*decimal27(z.samples[id],'Проба '+id);
   for(const a of r.used.filter(a=>a.x>1e-8)){
      const l=z.lots[a.i],b=db.get(l.code);
      const val=has(l.trace[id])?l.trace[id]:changed27(z,l)?'':refContent(b,id);
      const range=span27(val);
      if(!range){known=false;question??=a;continue}
      const amount=a.x*range[1];total+=amount;
      if(!largest||amount>largest.amount)largest={a,amount};
   }
   const max=known?Math.min(100,total/r.liquid):null;
   const limit=rules[id],risk=max===null||max>limit+1e-9;
   let note='',path='';
   if(risk&&r.plan){
    const a=question||largest?.a;
    if(a)path='lots.'+a.i+'.trace.'+id;
    if(known&&a){
     const cap=(limit*r.liquid-total+largest.amount)/a.x;
     if(cap>=0)note=  'Проверьте содержание '+genitive28[id]+' в сертификате партии «'+a.name+'». При этих навесках и оценках остальных партий ориентир для проверки — до '+fmt(Math.floor(cap*1e6)/1e6)+' %.';
     else note='Сверьте '+id+' по нескольким партиям. Для одной партии уточнения недостаточно.';
    }else if(a)note='Нужен анализ '+id+' для партии «'+a.name+'».';
   }
   list.push({id,limit,max,risk,note,path});
 }
 return list;
}
function evaluate27(z,plan=true){
 const c=alloys.get(z.grade),trials=[];
 const first=issues27(z,plan);if(first.length)return {issues:first,trials};
 const models=variants27.map(o=>{try{return model27(z,plan,o.p)}catch(e){return {error:e.message}}});
 const distinct=JSON.stringify(models[0])!==JSON.stringify(models[2]);
 for(const j of distinct?[0,1,2]:[1]){
  const v=models[j],name=distinct?variants27[j].title:(measured(z)||!z.guide?'По вводу':'Расчёт');
  try{
    if(v.error)throw Error(v.error);
    const r=solve28(v,z);
    if(!r.ok){
     const detail=[r.reason,...(r.issues||[]),r.tip].filter(Boolean).join(' ');
     trials.push({j,name,error:detail||'Сверьте состав и ограничения по массе.',near:r.near,issues:r.issues});continue;
    }
    const extra=audit27(z,r);
    let rest=null;
    // Остаток по балансу не является анализом цинка или основы.
    const base=mainMetal(c);
    if(!r.analysis.some(e=>e.id===base)){
      rest={id:base,lo:0,hi:Math.max(0,100-r.analysis.reduce((s,e)=>s+e.from,0)),known:r.plan};
      for(const a of r.used.filter(x=>x.x>1e-8)){
        const b=db.get(z.lots[a.i].code);
        if(!b||targets(z).some(e=>z.lots[a.i].chem[e.id]!==refContent(b,e.id))){rest.known=false;break}
        if(b.element===base)rest.lo+=a.x*Math.max(0,b.floor-100*(1-a.y))/r.liquid;
      }
    }else if(c.family26==='brass'&&!r.analysis.some(e=>e.id==='Zn')){
      rest={id:'Zn',lo:0,hi:Math.max(0,100-r.analysis.reduce((s,e)=>s+e.from,0)),known:r.plan};
      for(const a of r.used.filter(x=>x.x>1e-8)){
        const l=z.lots[a.i],b=db.get(l.code);
        if(!b||changed27(z,l)){rest.known=false;break}
        if(b.element==='Zn')rest.lo+=a.x*Math.max(0,b.floor-100*(1-a.y))/r.liquid;
      }
    }
    if(rest&&z.lots.some(l=>Object.values(l.trace).some(has)||Object.keys(l.chem).some(k=>k.startsWith('r')&&has(l.chem[k]))))rest=null;
    if(rest&&(!rest.known||rest.lo<=0||rest.lo>rest.hi+1e-7))rest=null;
    trials.push({name,j,v,r,extra,rest});
  }catch(e){trials.push({name,j,error:e.message||'Проверьте исходные данные.'})}
 }
 return {trials,issues:[],distinct};
}

/* Для двух материалов при заданном шаге одно число делений определяет
   допустимый интервал второго из линейных ограничений состава. */
function pair28(v){
 const p=M.parse(v);
 if(!p.step||!p.plan||p.rows.length!==2||p.base!==0||p.selection?.ti5)return null;
 const {step,goal,els,cap,target,tol}=p;
 const stock=l=>Math.floor(Math.round(l.stock*1e6)/Math.round(step*1e6));
 const [a,b]=p.rows.slice().sort((x,y)=>stock(x)-stock(y));
 const maxA=stock(a),maxB=stock(b);
 if(maxA>150000)return null;
 if(goal==='recycle'&&a.role!=='return'&&b.role!=='return')throw Error('Добавьте лом или возврат с анализом и выходом в металл.');
 const rows=[];
 for(const [k,e]of els.entries()){
  const width=e.hasLo&&e.hasHi&&e.hi>e.lo?e.hi-e.lo:0;
  const coeff=(l,low)=>low?l.chem[k].lo*l.chem[k].rec-e.lo*l.y:e.hi*l.y-l.chem[k].hi*l.chem[k].rec;
  for(const low of [true,false])rows.push([coeff(a,low),coeff(b,low),width]);
 }
 const maxLiquid=cap??1e6,sy=step*b.y,sx=step*a.y;
 const tick=x=>BigInt(Math.round(x*1e6)),ta=tick(step)*BigInt(Math.round(a.y*1e8)),tb=tick(step)*BigInt(Math.round(b.y*1e8));
 const tt=tick(target)*100000000n,tl=tick(tol)*100000000n,tc=tick(maxLiquid)*100000000n;
 let best=null,under=null,over=null;
 const guard=(i,j)=>{
   let gap=Infinity;
   for(const [x,y,w] of rows)if(w)gap=Math.min(gap,(x*i+y*j)/(w*(a.y*i+b.y*j)));
   return Number.isFinite(gap)?gap:0;
 };
 function choose(i,j){
  if(i+j===0||j<0||j>maxB||!Number.isInteger(j))return;
  const net=sx*i+sy*j;
  if(net>maxLiquid+1e-8||net<.001-1e-9)return;
  for(const [x,y] of rows)if(x*i+y*j< -1e-9*(a.y*i+b.y*j))return;
  const delta=net-target;
  if(delta< -tol-1e-8&&under&&net<under.liquid-1e-9)return;
  if(delta>tol+1e-8&&over&&net>over.liquid+1e-9)return;
  const mass=ta*BigInt(i)+tb*BigInt(j),dt=mass-tt;
  if(mass>tc||mass<100000000000n)return;
  const liquid=Number(mass)/1e14;
  if(dt< -tl||dt>tl){
   const option={liquid,delta:Number(dt)/1e14,gross:(i+j)*step,cost:(!i||a.price!==null)&&(!j||b.price!==null)?step*(i*(a.price||0)+j*(b.price||0)):null};
   if(dt<0n&&(!under||option.delta>under.delta||option.delta===under.delta&&goal==='cost'&&option.cost<under.cost))under=option;
   if(dt>0n&&(!over||option.delta<over.delta||option.delta===over.delta&&goal==='cost'&&option.cost<over.cost))over=option;
   return;
  }
  const gap=guard(i,j),cost=(a.price??0)*i+(b.price??0)*j;
  const first=goal==='margin'?-gap:goal==='cost'?cost:goal==='recycle'?-((a.role==='return'?i:0)+(b.role==='return'?j:0)):i+j;
  const score=[first,goal==='recycle'&&a.price!==null&&b.price!==null?cost:0,Math.abs(delta),-gap,i+j];
  if(best){
    const index=score.findIndex((value,k)=>Math.abs(value-best.score[k])>1e-11);
    if(index<0||score[index]>best.score[index])return;
  }
  best={i,j,score,gap};
 }
 for(let i=0;i<=maxA;i++){
   let lo=i?0:1,hi=Math.min(maxB,Math.floor((maxLiquid-sx*i)/sy+1e-7));
   for(const [x,y] of rows){
     if(y>0)lo=Math.max(lo,Math.ceil(-x*i/y-1e-8));
     else if(y<0)hi=Math.min(hi,Math.floor(-x*i/y+1e-8));
     else if(x<0&&i>0){hi=-1;break}
   }
   if(hi<lo)continue;
   const q=(target-sx*i)/sy,clamp=j=>Math.min(hi,Math.max(lo,j));
   const before=clamp(Math.floor(q)),after=clamp(Math.ceil(q));
   choose(i,before);if(after!==before)choose(i,after);
   let L=Math.max(lo,Math.ceil(q-tol/sy-1e-7)),H=Math.min(hi,Math.floor(q+tol/sy+1e-7));
   if(L>H)continue;
   if(L>lo&&L-1!==before)choose(i,L-1);
   if(H<hi&&H+1!==after)choose(i,H+1);
   if(L!==before&&L!==after)choose(i,L);
   if(H!==L&&H!==before&&H!==after)choose(i,H);
   if(goal==='margin'&&H-L>1){
    // В одномерном сечении минимум относительных запасов сначала растёт, затем убывает.
    while(L<H){const mid=Math.floor((H+L)/2);if(guard(i,mid)<guard(i,mid+1))L=mid+1;else H=mid}
    choose(i,L);
   }
 }
 if(best){
  const weights=v.rows.map(()=>0);weights[a.i]=Math.round(best.i*step*1e6)/1e6;weights[b.i]=Math.round(best.j*step*1e6)/1e6;
  const r=balance28(p,weights);
  if(flags28(r).length)throw Error('Не удалось подтвердить баланс при заданном шаге. Проверьте исходные данные.');
  r.margin=goal==='margin'?best.gap*100:null;
  if(under||over)r.near={options:[under,over].filter(Boolean).sort((x,y)=>Math.abs(x.delta)-Math.abs(y.delta)),certain:true};
  return r;
 }
 const options=[under,over].filter(Boolean).sort((a,b)=>Math.abs(a.delta)-Math.abs(b.delta));
 if(!options.length)return null;
 return {ok:false,reason:'Шаг '+fmt(step)+' кг не позволяет получить заданную массу в указанных пределах.',issues:[],near:{options,certain:true}};
}

/* Масса одного деления выражена в целых единицах. При фиксированных
   первых навесках оставшиеся две линейны по одному целому параметру. */
const gridMemo29=new Map();
const yieldTicks29=a=>Math.round(a.y*1e8);
function solveGrid29(v){
 const p=M.parse(v);
 if(!p.plan||p.base||!p.step||p.rows.length<3||p.rows.length>4)return null;
 const {step,target,tol,cap,els,rows}=p;
 const micro=x=>BigInt(Math.round(x*1e6)),S=micro(step),unit=100000000n,T=micro(target)*unit,L=micro(tol)*unit;
 const limit=micro(cap??1e6)*unit;
 const q=Number(T/S),frac=Number(T%S)/Number(S),low=Number((T-L+S-1n)/S),high=Number((T+L)/S);
 const maxNet=Number(limit/S),minNet=Number((100000000000n+S-1n)/S);
 if(!Number.isSafeInteger(q)||!Number.isSafeInteger(high)||high>2e14)return null;
 const count=x=>Number(micro(x.stock)/S);
 const cards=rows.map((l,pos)=>({l,pos,y:yieldTicks29(l),max:count(l)}));
 function gcd(a,b){while(b){const r=a%b;a=b;b=r}return a}
 let sel;
 for(const c of cards)for(const d of cards.length===4?cards:[null]){
  if(c===d)continue;
  const g=d?gcd(c.y,d.y):c.y;
  const [a,b]=cards.filter(x=>x!==c&&x!==d).sort((x,y)=>x.max-y.max);
  if(b.max>140000||a.max>60000||c.max>1e8||(d&&d.max>1e8))continue;
  const u=c.y/g,vv=d?d.y/g:1;
  if(vv>50000||u>10000000)continue;
  const expense=(a.max+1)*(b.max+1)*(high-low+2)/g+vv*0.05+b.max/80;
  if(!sel||expense<sel.expense)sel={a,b,c,d,g,u,vv,expense};
 }
 if(!sel||sel.expense>400000)return null;
 const {a,b,c,d,g,u,vv}=sel,order=[a,b,c,...(d?[d]:[])];
 if(order.some(o=>!Number.isSafeInteger(o.y*o.max))||sum28(order,o=>o.y*o.max)>8e15)return null;
 const key=JSON.stringify([rows,els,target,step,tol,cap]);
 let out=gridMemo29.get(key);
 if(!out){
  const cond=[];
  els.forEach((e,j)=>{
   const width=e.hasLo&&e.hasHi&&e.hi>e.lo?e.hi-e.lo:0;
   for(const lower of [true,false]){
    const co=order.map(x=>{const l=x.l,z=l.chem[j];return lower?z.lo*z.rec-e.lo*l.y:e.hi*l.y-z.hi*z.rec});
    if(!d)co.push(0);
    cond.push([...co,width,co[2]*vv-co[3]*u]);
   }
  });
  const bset=Array.from({length:b.max+1},(_,i)=>({i,r:(i*b.y)%g})).sort((x,y)=>x.r-y.r);
  const residues=new Int32Array(vv);
  for(let k=0;k<vv;k++)residues[(k*u)%vv]=k;
  const orderPrice=order.map(x=>x.l.price??0),stockCost=order.every(x=>x.l.price!==null);
  const biggest=Math.min(maxNet,sum28(order,x=>x.max*x.y));
  const sec=order.map(x=>x.l.role==='return'?1:0);
  const inner=(i,j,f,net)=>{
   const x=residues[f%vv],z=d?(f-u*x)/vv:0;
   let mn=d?Math.max(0,Math.ceil((z-d.max)/u)):0;
   let mx=d?Math.min(Math.floor((c.max-x)/vv),Math.floor(z/u)):0;
   if(!d&&f>c.max||mn>mx)return;
   const cc=d?x:f;
   const actual=net/1e8,eps=actual*1e-11;
   for(const [ca,cb,xc,xd,,slope]of cond){
    const start=i*ca+j*cb+cc*xc+z*xd;
    if(slope>0)mn=Math.max(mn,Math.ceil((-eps-start)/slope));
    else if(slope<0)mx=Math.min(mx,Math.floor((-eps-start)/slope));
    else if(start< -eps)return;
    if(mn>mx)return;
   }
   const bucket=net<low?'under':net>high?'over':'in';
   if(bucket!=='in'){
    if(eg[bucket]!==null&&eg[bucket]!==net){
      if(bucket==='under'?net<eg[bucket]:net>eg[bucket])return;
      eg[bucket+'Best']={};
    }
    eg[bucket]=net;
   }
   if(bucket==='in')eg.count+=mx-mn+1;
   function gap(k){
    let margin=Infinity;
    for(const [ca,cb,xc,xd,w,slope]of cond)if(w)margin=Math.min(margin,(i*ca+j*cb+cc*xc+z*xd+k*slope)/(w*actual));
    return margin===Infinity?0:margin;
   }
   function test(k){
    const counts=d?[i,j,cc+vv*k,z-u*k]:[i,j,cc];
    let raw=0,cost=0,returns=0;
    for(let h=0;h<counts.length;h++){raw+=counts[h];cost+=counts[h]*orderPrice[h];returns+=counts[h]*sec[h]}
    const margin=gap(k),dist=Math.abs(net-q-frac);
    const board=eg[bucket+'Best'];
    for(const goal of ['margin','mass','cost','recycle']){
     const scores=[goal==='margin'?-margin:goal==='mass'?raw:goal==='cost'?cost:-returns,goal==='recycle'&&stockCost?cost:0,dist,-margin,raw];
     const former=board[goal];
     if(former){
      let k=0;while(k<5&&Math.abs(former.scores[k]-scores[k])<=1e-10)k++;
      if(k===5||former.scores[k]<scores[k])continue;
     }
     board[goal]={scores,net,counts,margin,cost,raw};
    }
   }
   test(mn);
   if(mx>mn)test(mx);
   if(mx-mn>1){
    let lo=mn,hi=mx;
    while(lo<hi){const mid=Math.floor((lo+hi)/2);if(gap(mid)<gap(mid+1))lo=mid+1;else hi=mid}
    if(lo>mn&&lo<mx)test(lo);
   }
  };
  let eg,work=0;
  // Ищем по остаткам массы второй навески. Охватываем всё окно допуска
  // и оба ближайших уровня, только после полного прохода отмечаем результат.
  let radius=Math.max(1,Math.ceil(g/Math.max(b.max+1,2)));
  let prev=null;
  const compact=order.reduce((v,o)=>v*(o.max+1),1)<=240000;
  if(compact){
   eg={inBest:{},underBest:{},overBest:{},under:null,over:null,count:0};
   const levels=new Set();
   for(let x=0;x<=c.max;x++)for(let y=0;y<=(d?.max||0);y++)levels.add(x*u+y*vv);
   for(let i=0;i<=a.max;i++)for(let j=0;j<=b.max;j++){
    const base=i*a.y+j*b.y;
    for(const f of levels){
     const net=base+g*f;
     if(net>=minNet&&net<=biggest)inner(i,j,f,net);
    }
   }
   prev=eg;
  }
  for(let pass=0;!compact&&pass<9;pass++,radius*=5){
   let left=Math.max(minNet,Math.min(low,q)-radius),right=Math.min(biggest,high+1+radius);
   if(left>right||right-left>g*8||((right-left+1)/g)*(a.max+1)*(b.max+1)>460000)break;
   eg={inBest:{},underBest:{},overBest:{},under:null,over:null,count:0};
   let complete=true;
   scan:for(let i=0;i<=a.max&&i*a.y<=right;i++){
    const base=i*a.y;
    const start=Math.floor((left-base)/g),end=Math.floor((right-base)/g);
    for(let level=start;level<=end;level++){
     const l=Math.max(0,left-base-level*g),h=Math.min(g-1,right-base-level*g);
     let x=0,z=bset.length;
     while(x<z){const m=(x+z)>>1;if(bset[m].r<l)x=m+1;else z=m}
     for(;x<bset.length&&bset[x].r<=h;x++){
      if(++work>750000){complete=false;break scan}
      const j=bset[x].i,net=base+level*g+bset[x].r,f=level-Math.floor(j*b.y/g);
      if(f<0||f>c.max*u+(d?d.max*vv:0))continue;
      inner(i,j,f,net);
     }
    }
   }
   if(!complete)break;
   prev=eg;
   if((eg.under!==null||left===minNet)&&(eg.over!==null||right===biggest)||eg.count&&pass>=1)break;
  }
  if(!prev)return null;
  out=prev;if(gridMemo29.size>=48)gridMemo29.delete(gridMemo29.keys().next().value);
  gridMemo29.set(key,out);
 }
 function materialize(row){
   const weights=v.rows.map(()=>0);
   order.forEach((o,i)=>weights[o.l.i]=Math.round(row.counts[i]*step*1e6)/1e6);
   const gross=Math.round(row.raw*step*1e6)/1e6;
   const delta=Number(BigInt(row.net)*S-T)/1e14;
   return {weights,liquid:target+delta,delta,gross,cost:order.every((o,i)=>!row.counts[i]||o.l.price!==null)?row.cost*step:null};
 }
 const sol=out.inBest[p.goal];
 const options=[out.underBest[p.goal],out.overBest[p.goal]].filter(Boolean).map(materialize).sort((x,y)=>Math.abs(x.delta)-Math.abs(y.delta));
 const near={options,certain:true,proved29:true};
 if(!sol)return {ok:false,reason:'При этом шаге и заданных ограничениях нет сочетания навесок в допуске.',near,issues:[]};
 const set=materialize(sol),r=balance28(p,set.weights);
 if(flags28(r).length||Math.abs(r.liquid-set.liquid)>1e-7)throw Error('Баланс навесок не подтвердился. Проверьте шаг весов.');
 r.margin=p.goal==='margin'?sol.margin*100:null;r.count29=out.count;r.near=near;
 return r;
}

/* Единое округление для экрана и листа. Невязка в делениях устраняется по наибольшим остаткам. */
function distribute28(r,fine=false){
 const kept=r.used.filter(a=>a.x>1e-10);
 const d=fine||r.step||r.fixed?6:kept.some(a=>a.x<.001)?6:3,scale=10**d;
 const arr=kept.map(a=>({a,u:Math.floor(a.x*scale),rem:a.x*scale%1}));
 let diff=Math.round(r.gross*scale)-arr.reduce((s,x)=>s+x.u,0);
 for(const row of [...arr].sort((a,b)=>b.rem-a.rem||a.a.i-b.a.i))if(diff>0){row.u++;diff--}
 if(diff!==0)throw Error('Проверьте точность навесок.');
 // При пограничном составе проверяем именно показанные массы. Сохраняем общий итог.
 const passes=()=>{
  const liquid=r.base+sum28(arr,x=>x.u*x.a.y/scale);
  if(r.bound30&&(liquid<r.requested-1e-10||liquid>r.bound30.upper+1e-10))return false;
  if(liquid<=0||arr.some(x=>x.u===0||x.u/scale>x.a.stock+1e-9)||(r.cap!=null&&liquid>r.cap+1e-7))return false;
  return r.els.every((e,j)=>{
    const val=k=>(r.base*e.initial+sum28(arr,({a,u})=>u/scale*a.chem[j][k]*a.chem[j].rec))/liquid;
    return !offChem28({...e,from:val('lo'),to:val('hi')});
  });
 };
 let roundAlert=false;
 if(!r.step&&!r.fixed&&arr.length&&!passes()){
   roundAlert=true;
   swap: for(const from of arr.filter(x=>x.u>x.a.x*scale)){
     for(const to of arr.filter(x=>x.u<x.a.x*scale)){
       from.u--;to.u++;if(passes()){roundAlert=false;break swap}
       from.u++;to.u--;
     }
   }
   if(roundAlert&&!fine)return distribute28(r,true);
 }
 const rows=arr.map(({a,u})=>({...a,shown:u/scale}));
 return {d,rows,roundAlert,total:Math.round(r.gross*scale)/scale,under:rows.some(l=>!l.shown||l.shown>l.stock+1e-8)};
}
const sum28=(rows,get)=>rows.reduce((s,a)=>s+get(a),0);
const offChem28=e=>e.out30||e.from<e.lo-1e-8||e.to>e.hi+1e-8;
function balance28(p,weights){
 const used=p.rows.map(l=>({...l,x:weights[l.i],net:l.y*weights[l.i],cost:l.price===null?null:l.price*weights[l.i]}));
 const gross=sum28(used,l=>l.x),liquid=p.base+sum28(used,l=>l.net);
 if(!Number.isFinite(liquid)||liquid<1e-9)throw Error('Нужна хотя бы одна положительная навеска.');
 if(liquid>1000000+1e-7)throw Error('Масса расплава превышает предел расчёта 1 000 000 кг.');
 const analysis=p.els.map((e,j)=>{
  const bound=k=>(p.base*e.initial+sum28(used,l=>l.x*l.chem[j][k]*l.chem[j].rec))/liquid;
  return {...e,from:bound('lo'),to:bound('hi')};
 });
 const cost=used.every(l=>l.x===0||l.price!==null)?sum28(used,l=>l.cost??0):null;
 return {...p,used,gross,liquid,loss:gross-(liquid-p.base),analysis,cost,ok:true,exact:true};
}
function flags28(r){
 const issues=[];
 if(r.bound30){
  if(r.bound30.short)issues.push('Недобор '+massDiff30(r.bound30.delta));
  if(r.bound30.excess&&!r.bound30.short)issues.push('Превышен предел массы без недобора');
 }else if(r.plan&&Math.abs(r.liquid-r.requested)>r.allowed+1e-7)issues.push((r.liquid<r.requested?'Недобор ':'Избыток ')+fmt(Math.abs(r.liquid-r.requested),6)+' кг');
 if(r.cap!=null&&r.liquid>r.cap+1e-7)issues.push('Вместимость превышена на '+fmt(r.liquid-r.cap,6)+' кг');
 for(const e of r.analysis.filter(offChem28))issues.push(e.id+' за пределами задания');
 return issues;
}
function solve28(v,z){
 let r;
 const charges=has(z.charges)&&v.mode==='plan'?decimal27(z.charges,'Прочие затраты, ₽',0,999999999):0;
 if(!z.lock&&z.bound30)r=cheapest30(v,z);
 else if(!z.lock)r=(has(z.step)&&v.mode==='plan'?(pair28(v)??solveGrid29(v)):null)??M.calculate(v,false,true);
 else{
  // Объём проверяется по фактическому прогнозу. Масса заказа не ограничивает прогноз.
  const p=M.parse({...v,goal:'mass',cap:''});
  p.cap=has(z.cap)?decimal27(z.cap,'Вместимость, кг',.001,1e6):null;
  const weights=z.lock.weights.map((raw,i)=>{
   const l=z.lots[i],x=decimal27(raw,l.name+' · навеска, кг',0,1e6);
   if(has(l.stock)&&x>decimal27(l.stock,l.name+' · запас',0,1e6)+1e-8)throw Error(l.name+' — навеска больше доступного запаса.');
   if(p.step&&Math.round(x*1e6)%Math.round(p.step*1e6)!==0)throw Error(l.name+' — навеска должна быть кратна шагу '+fmt(p.step)+' кг.');
   return x;
  });
  r=balance28(p,weights);r.fixed=true;
 }
 if(!r.ok)return r;
 if(z.bound30)verify30(r,z);
 // В том числе при 100 % выхода малые ошибки вычитания не становятся потерями.
 r.loss=sum28(r.used,l=>l.x*(1-l.y));
 r.display28=distribute28(r);
 r.flags=flags28(r);
 r.secondary=sum28(r.used,l=>other28(z.lots[l.i])?l.x:0);
 r.charges=charges;
 r.unit=r.plan&&r.cost!=null?(r.cost+charges)/r.liquid:null;
 return r;
}
function run28(source,plan,key='main'){
 const z=structuredClone(source);
 if(z.lock||!plan)key='main';
 if(key==='cover'||z.lock?.cover30)setup30(z);
 else if(key==='safe'||z.lock?.reserve29)guard29(z);
 if(key==='base'||key==='pure'){
  for(const l of z.lots)if(other28(l))l.stock='0';
  z.goal=key==='pure'?'cost':'margin';
 }
 if(key==='reuse')z.goal='recycle';
 if(key==='cheap')z.goal='cost';
 if(z.lock)z.goal='mass';
 const result=evaluate27(z,plan);
 if(key==='reuse')for(const t of result.trials)if(t.r&&t.r.secondary<1e-9){
   t.error='Лом и возврат не вошли в состав шихты. Проверьте запас, выход и анализ.';delete t.r;
 }
 return {...result,z,key};
}
const trial28=(view,j)=>view?.trials?.find(t=>t.j===j)??(view?.trials?.length===1?view.trials[0]:null);
function choice28(view,j){
 return trial28(view,j)?.j??view.trials.find(t=>t.r)?.j??1;
}
function compareSets28(z,j,main){
 const results=[];
 const use=z.lots.some(l=>other28(l)&&!isOff28(l));
 for(const key of ['base','reuse','cheap','pure','safe','cover']){
   let reason='';
   if(key==='reuse'&&!use)reason='Добавьте лом или возврат с анализом.';
   if((key==='cover'||key==='cheap')&&z.lots.some(l=>!isOff28(l)&&!has(l.price)))reason='Нужны цены доступных партий.';
   if(key==='pure'&&z.lots.some(l=>!other28(l)&&!isOff28(l)&&!has(l.price)))reason='Для сравнения укажите цены первичных материалов.';
   if(['base','pure'].includes(key)&&z.lots.every(l=>isOff28(l)||other28(l)))reason='Нет доступных первичных материалов.';
   if(reason){results.push({key,reason});continue}
   try{
     let group=main?.key===key?main:main&&main.key==='main'&&((key==='base'&&!use&&z.goal==='margin')||(key==='cheap'&&z.goal==='cost')||(key==='reuse'&&z.goal==='recycle'))?main:null;
     if(!group&&key==='safe'&&!guardInput29(z)&&main?.key==='main'&&z.goal==='margin')group=main;
     if(!group&&key==='pure'&&!use)group=results.find(x=>x.key==='cheap')?.group;
     if(!group)group=run28(z,true,key);
     const trial=trial28(group,j);
     results.push({key,group,trial,reason:group.issues[0]?.title||trial?.error||''});
   }catch(e){results.push({key,reason:e.message})}
 }
 return results;
}

const guardInput29=z=>targets(z).some(e=>has(z.reserve?.[e.id])&&String(z.reserve[e.id]).trim()!=='0');
function guard29(z){
 let set=false;
 for(const e of targets(z)){
  const v=z.reserve?.[e.id];if(!has(v))continue;
  const gap=decimal27(v,e.id+' · запас, процентных пунктов');
  if(!gap)continue;
  const lower=has(e.lo),upper=has(e.hi);
  if(!lower&&!upper)throw Error('Сначала укажите предел для '+e.id+'.');
  const l=lower?decimal27(e.lo,e.id+' · минимум')+gap:0;
  const h=upper?decimal27(e.hi,e.id+' · максимум')-gap:100;
  if(l>h+1e-10)throw Error('Запас по '+e.id+' слишком велик. Уменьшите его с учётом исходных границ.');
  (Object.hasOwn(z.extra,e.id)?z.extra:z.edit)[e.id]={lo:lower?dec(l):'',hi:upper?dec(h):''};
  set=true;
 }
 z.goal=set&&z.lots.every(l=>isOff28(l)||has(l.price))?'cost':'margin';
 return z;
}
function comparable29(sets,j){
 const row=k=>trial28(sets?.find(a=>a.key===k)?.group,j)?.r;
 const base=row('base'),pure=row('pure'),safe=row('safe'),reuse=row('reuse'),cheap=row('cheap');
 function diff(r,b){
  if(r?.unit==null||b?.unit==null||!r.exact||!b.exact)return null;
  return {unit:r.unit-b.unit,rub:r.cost+r.charges-b.cost-b.charges,equal:Math.abs(r.liquid-b.liquid)<1e-7};
 }
 return {base,pure,safe,reuse,cheap,raw:diff(pure,cheap),purpose:diff(base,pure),premium:diff(safe,cheap),secondary:diff(reuse,cheap)};
}
// Проверяем цену одной партии при неизменном количестве. В сравнении
// с первичным сырьём учитываем массу расплава и одинаковые статьи затрат.
function limits29(z,j,sets){
 const {pure}=comparable29(sets,j);
 if(pure?.unit==null||!pure.exact)return [];
 const rows=[];
 z.lots.forEach((l,i)=>{
   if(!other28(l)||isOff28(l)||!has(l.price))return;
   const key='limit29-'+j+'-'+i;
   if(!Object.hasOwn(sets,key)){
     try{
      const copy=structuredClone(z);
      for(const [ix,m]of copy.lots.entries())if(ix!==i&&other28(m))m.stock='0';
      copy.goal='recycle';
      const v=model27(copy,true,variants27[j].p);
      const r=solve28(v,copy);
      const item=r.used?.find(x=>x.i===i);
      if(!r.ok||!r.exact||!item||item.x<1e-8||r.unit==null)throw Error();
      const limit=(pure.unit*r.liquid-r.charges-sum28(r.used,a=>a.i===i?0:a.x*a.price))/item.x;
      if(!Number.isFinite(limit))throw Error();
      sets[key]={name:l.name,qty:item.x,price:item.price,limit,liquid:r.liquid};
     }catch{sets[key]=null}
   }
   if(sets[key])rows.push(sets[key]);
 });
 return rows;
}
function costOptions29(z,t){
 const r=t.r,near=t.near||r?.near;
 if(!plan27()||z.lock||z.bound30||!has(z.step)||!number27.test(z.step.trim())||!n(z.step)||!r&&!near)return '';
 const requested=n(z.mass),step=n(z.step),current=has(z.tol)?n(z.tol):0;
 const effect=has(z.charges)?n(z.charges):0;
 const change=(unit)=>unit!=null&&r?.unit!=null?Math.abs(unit-r.unit)<.005?' · та же цена':(unit<r.unit?' · дешевле на ':' · дороже на ')+unit28(Math.abs(unit-r.unit)):'';
 const nextTol=d=>Math.max(.000001,Math.ceil(Math.abs(d)*1e6-1e-10)/1e6);
 const sameTol=near?.options?.length===2&&nextTol(near.options[0].delta)===nextTol(near.options[1].delta)?nextTol(near.options[0].delta):0;
 const shared=sameTol&&sameTol>current&&sameTol<requested?action28('tol:'+sameTol,'Подобрать в пределах ±'+(sameTol===.000001?'1 мг':fmt(sameTol)+' кг')):'';
 const choice=(near?.options||[]).map(o=>{
    const increase=o.delta>0;
    const diff=Math.abs(o.delta);
    const tol=nextTol(diff);
    const price=o.cost!=null&&Number.isFinite(effect)?unit28((o.cost+effect)/o.liquid)+change((o.cost+effect)/o.liquid):'';
    const distance=diff<1e-6?'меньше 1 мг':diff<.001?fmt(diff*1e6,3)+' мг':fmt(diff,6)+' кг';
    const amount=diff<1e-6?(increase?'Чуть выше ':'Чуть ниже ')+kg27(requested):fmt(o.liquid,6)+' кг';
    return '<div class="offer29"><b>'+esc(amount)+'</b><span>'+esc(price)+'</span>'+
      '<small>'+esc(diff<1e-6?'Отклонение '+distance:(increase?'Выше цели':'Ниже цели')+' · '+distance)+'</small>'+
      (!sameTol&&tol<requested&&tol>current?action28('tol:'+tol,'Подобрать в пределах ±'+fmt(tol)+' кг'):'')+'</div>';
 }).join('');
 const count=r?.count29;
 const title=r?'Шаг весов и стоимость':near?.certain?'Ближайшие доступные массы':'Проверка шага весов';
 const exact=near?.proved29&&(!r||count!=null);
 const half=Math.ceil(step*5e5)/1e6;
 const showHalf=(exact||!r)&&half>current&&half<requested&&z.lots.filter(l=>!isOff28(l)).length>2;
 let halfDisplay='';
 if(showHalf){
   let advance;
   try{
    const v=structuredClone(z);v.tol=dec(half);
    const prop=view27['next29-'+t.j]??=solve28(model27(v,true,variants27[t.j].p),v);
    if(prop.ok)advance=prop;
   }catch{}
   if(advance)view27['note29-'+t.j]=[half,advance];
   const txt=advance?kgView28(advance.liquid,6)+(advance.unit!=null?' · '+unit28(advance.unit)+change(advance.unit):'')+(advance.exact?'':' · найденный вариант'):'Повторить поиск';
   halfDisplay='<div class="half29"><b>Если разрешить ±'+fmt(half)+' кг</b><p>'+esc(txt)+'</p>'+action28('tol:'+half,'Применить этот допуск')+'</div>';
 }
 const explanation=exact?(r?'Допустимых сочетаний навесок при выбранном угаре — '+count+'.':'В заданных пределах сочетаний нет.'):'';
 const all=view27.trials.filter(x=>x.error).map(o=>o.near?.options?.[0]);
 const worst=all.every(Boolean)?Math.ceil(Math.max(0,...all.map(o=>Math.abs(o.delta)))*1000-1e-10)/1000:0;
 const together=!r&&all.length>1&&worst>current&&worst<requested?action28('tol:'+worst,'Для всех вариантов · ±'+fmt(worst)+' кг'):'';
 if(!choice&&!showHalf&&!exact&&!t.error)return '';
 const pair=near?.options;
 const spread=!r&&pair?.length===2&&pair.every(o=>o.cost!=null)&&Number.isFinite(effect)?hints27('Разница между соседними вариантами — '+unit28(Math.abs((pair[0].cost+effect)/pair[0].liquid-(pair[1].cost+effect)/pair[1].liquid))+'.'):'';
 const info=choice?'<div class="choices29">'+choice+'</div>'+shared+spread+hints27('После выбора допуска программа заново подберёт шихту. Масса и затраты могут измениться.'):'';
 const note=near?.options?.some(o=>Math.abs(o.delta)<.000001)?hints27('Доли миллиграмма возникают из-за коэффициентов модели. Точность весов задаёт выбранный шаг.'):'';
 const actions=action28('tolJump29','Указать свой допуск');
 return '<div class="block26 search29"><h3>'+title+'</h3>'+hints27('Шаг '+fmt(step)+' кг · '+(current?'допуск ±'+fmt(current)+' кг':'точная масса'))+
 (explanation?'<p>'+esc(explanation)+'</p>':'')+together+halfDisplay+(r&&info?fold27('near29','Соседние массы',info+note):info+note)+
 actions+'</div>';
}

/* Без недобора. Заказ — жёсткая нижняя граница. Параметры предложения
   рассчитываются на копии задания. Текущая шихта и общий допуск сохраняются. */
function ceiling30(z){
 if(has(z.over30))return {plus:decimal27(z.over30,'Допустимый избыток, кг',0,1e6),reason:'own'};
 if(has(z.tol))return {plus:decimal27(z.tol,'Допуск, кг',0,1e6),reason:'tol'};
 if(!has(z.step))return {plus:0,reason:'zero'};
 const step=decimal27(z.step,'Шаг весов, кг',.001,1e6);
 const half=Math.floor(Math.round(step*1e6)/2)/1e6;
 if(!has(z.mass)||half>=n(z.mass))return {plus:0,reason:'zero'};
 return {plus:half,reason:'half'};
}
function setup30(z){
 const order=decimal27(z.mass,'Масса заказа, кг',.001,1e6);
 const cap=has(z.cap)?decimal27(z.cap,'Вместимость, кг',.001,1e6):1e6;
 const {plus,reason}=ceiling30(z);
 if(!z.lock&&cap<order)throw Error('Без недобора заказ превышает вместимость. Проверьте массу заказа и предел печи.');
 if(plus>=order)throw Error('Допустимый избыток должен быть меньше массы заказа.');
 const missing=z.lots.filter(l=>!isOff28(l)&&!has(l.price));
 if(!z.lock&&missing.length)throw Error('Для подбора без недобора укажите цену каждой доступной партии. Нет цены у '+missing.map(x=>'«'+x.name+'»').join(', ')+'.');
 guard29(z);
 z.bound30={order,plus,reason,upper:Math.min(cap,Math.round((order+plus)*1e6)/1e6)};
 z.goal='cost';z.tol=dec(plus);
}
// При нечётном числе миллиграммов округляем центр вверх и ставим
// отдельную верхнюю границу. Нижняя остаётся ровно в массе заказа.
function cheapest30(v,z){
 const b=z.bound30,lo=Math.round(b.order*1e6),hi=Math.round(b.upper*1e6);
 const half=Math.ceil((hi-lo)/2);
 const s={...v,goal:'cost',target:dec((lo+half)/1e6),tol:dec(half/1e6),cap:dec(hi/1e6)};
 const r=(has(z.step)?pair28(s)??solveGrid29(s):null)??M.calculate(s,false,false);
 if(!r.ok){
  const soft=String(r.reason).includes('остановлен')||r.exact===false;
  return {ok:false,reason:soft?'Поиск без недобора не завершён. Уточните запасы и шаг весов.':'Вариант без недобора не найден. Сверьте состав, запасы, шаг весов и допустимый избыток.',issues:[]};
 }
 Object.assign(r,{requested:b.order,target:b.order,allowed:b.plus,tol:b.plus,cap:has(z.cap)?n(z.cap):null,minMass:b.order,maxMass:b.upper});
 delete r.near;
 return r;
}
function verify30(r,z){
 const b=z.bound30;
 r.bound30={...b};
 const tick=x=>BigInt(Math.round(x*1e6));
 if(r.step||r.fixed){
  // Целые единицы исключают принятие недобора из-за округления экрана.
  const mass=r.used.reduce((v,l)=>v+tick(l.x)*BigInt(Math.round(l.y*1e8)),0n);
  const target=tick(b.order)*100000000n,upper=tick(b.upper)*100000000n;
  r.bound30.short=mass<target;
  r.bound30.excess=mass>upper;
  r.bound30.delta=Number(mass-target)/1e14;
  r.liquid=Number(mass)/1e14;
  for(const [j,e]of r.analysis.entries()){
   const sum=side=>r.used.reduce((v,l)=>v+tick(l.x)*tick(l.chem[j][side])*BigInt(Math.round(l.chem[j].rec*1e8)),0n);
   const l=sum('lo'),h=sum('hi');
   if(l<tick(e.lo)*mass||h>tick(e.hi)*mass)e.out30=true;
  }
 }else{
  const d=r.liquid-b.order;
  r.bound30.short=d< -1e-9;r.bound30.excess=r.liquid>b.upper+1e-9;
  r.bound30.delta=Math.abs(d)<1e-9?0:d;
 }
 if(!r.fixed&&(r.bound30.short||r.bound30.excess||r.analysis.some(e=>e.out30||offChem28(e)))){
  throw Error('Повторная проверка отклонила навески. Уточните шаг весов, запас по составу и предел массы.');
 }
}
function massDiff30(value){
 const x=Math.abs(value);
 return x===0?'0 г':x<1e-6?'менее 1 мг':x<.001?fmt(x*1e6,3)+' мг':x<1?fmt(x*1000,3)+' г':fmt(x,6)+' кг';
}
function band30(z){
 return targets(z).filter(e=>has(z.reserve?.[e.id])&&n(z.reserve[e.id])>0).map(e=>e.id+' '+fmt(n(z.reserve[e.id]))+' п. п.').join(', ');
}

const ctrl27=(k,label,on)=>'<button type="button" data-act26="'+k+'" aria-pressed="'+on+'">'+esc(label)+'</button>';
const select27=(title,id,options)=>'<label>'+esc(title)+'<select id="'+id+'">'+options+'</select></label>';
const fold27=(id,title,body,open=false)=>'<details class="section27" id="'+id+'"'+(open?' open':'')+'><summary>'+esc(title)+'</summary>'+body+'</details>';
const hints27=(text)=>'<p class="muted26">'+esc(text)+'</p>';
const fmt27=(x,precision=3)=>x>0&&x<.5*Math.pow(10,-precision)?'<'+fmt(Math.pow(10,-precision),precision):fmt(x,precision);
const kg27=x=>fmt27(x)+' кг';
const auto27=x=>x?'Авто '+fmt(n(x),3):'По вводу';
let view27=null,idx27=1,pro27=false,notice27='',serial27=0;
const pathId=k=>k==='grade'?'nfGrade26':'nf26-'+k.replaceAll('.','-');
const plan27=()=>mode==='plan';
const coreLabel=(id)=>M.names[id]+' · '+id;
function pick(v){
 const z=data();if(v===z.grade)return;
 const previous=z.grade;
 if(previous)stash[mode][previous]=z;
 const restored=Object.hasOwn(stash[mode],v);
 const next=restored?stash[mode][v]:blank(plan27());
 if(restored)delete stash[mode][v];
 if(!restored){
  next.grade=v;
  if(plan27()){next.mass=z.mass;next.step=z.step;next.cap=z.cap;next.tol=z.tol;next.over30=z.over30;next.guide=z.guide;if(v)assign(next)}
  else if(!previous){next.mass=z.mass;next.cap=z.cap;next.step=z.step}
 }
 saved[mode]=next;
 notice27=restored?'Восстановлены данные для '+v+'. Сверьте массу и партии.':previous?'Ввод для '+previous+' сохранён до закрытия страницы. Вернитесь к марке, чтобы его увидеть.':'';
 render();
}
function lots27(l,i){
 const z=data(),c=spec(),b=db.get(l.code),p='lots.'+i+'.',s=l.code?b.doc:'По документам партии';
 const selected=l.kind?'@'+l.kind:l.code;
 const options=opt('','Своя партия',selected)+(plan27()?Object.entries(types28(c)).map(([key,label])=>opt('@'+key,label,selected)).join(''):'')+[...db.values()].filter(d=>fits(c,d)).map(d=>opt(d.code,d.title,l.code)).join('');
 const auto=(id)=>{const a=rate(z,l,id,0),h=rate(z,l,id,1),m=rate(z,l,id,.5);return m?(a===h?'По выходу':auto27(m)):'По вводу'};
 const row=(e)=>'<div class="value26"><span>'+coreLabel(e.id)+'</span>'+field('В сырье, %',p+'chem.'+e.id,l.chem[e.id],'Анализ')+field('Усвоение, %',p+'chem.r'+e.id,l.chem['r'+e.id],auto(e.id))+'</div>';
 const upper=auditRules(c),checks=Object.keys(upper).filter(id=>!targets().some(e=>e.id===id));
 return '<div class="mix26" id="mix27-'+i+'"><div class="sub26"><h3>'+(plan27()?'Материал ':'Присадка ')+(i+1)+'</h3>'+(!z.lock&&z.lots.length>1?btn('del'+i,'Удалить','danger26'):'')+'</div>'+
 '<div class="fields26">'+select27('Из справочника','lot27-'+i,options).replace('<select ',z.lock?'<select disabled ':'<select ')+field('Партия или материал',p+'name',l.name,'По сертификату',true).replace('<input ',z.lock?'<input readonly ':'<input ')+'</div>'+
 lotGuide28(l,s,b)+
 '<div class="fields26">'+field('Доступно, кг',p+'stock',l.stock,'Без ограничения')+field('Цена, ₽/кг',p+'price',l.price,z.goal==='cost'?'Обязательно':'По желанию')+
 field('Выход в металл, %',p+'yield',l.yield,auto(null))+
 '<label>Угар от загрузки, %<input id="burn27-'+i+'" data-burn27="'+i+'" autocomplete="off" inputmode="decimal" maxlength="24" placeholder="'+esc(rate(z,l,null,.5)?auto27(dec(100-n(rate(z,l,null,.5)))):'По данным плавки')+'" value="'+esc(has(l.yield)&&number27.test(l.yield)?dec(100-n(l.yield)):'')+'"></label></div>'+
 targets().map(row).join('')+
 '<div class="buttons26">'+btn('equal'+i,'Усвоение равно выходу','small26')+btn('reset'+i,'Снять поправки','small26')+'</div>'+
 hints27('Поля «Авто» показывают средний вариант с округлением. Введённые значения действуют во всех вариантах. Приравнивайте усвоение к выходу только при одинаковых потерях в процентах.')+
 (checks.length?fold27('trace27-'+i,'Уточнить примеси по анализу',hints27('Массовые доли в сырье. После правки основного анализа уточните примеси сами. Пустое поле для неизменённого сырья оставляет справочную оценку.')+'<div class="fields26">'+checks.map(id=>field(coreLabel(id)+', %',p+'trace.'+id,l.trace[id],changed27(z,l)?'По вводу':refContent(b,id)||'Нет данных')).join('')+'</div>'):'')+
 '</div>';
}
function settings27(c,z,plan){
 const ids=targets().map(e=>e.id),canAdd=Object.keys(M.names).filter(id=>!ids.includes(id));
 const control=targets().map(e=>{
   const added=Object.hasOwn(z.extra,e.id),p=(added?'extra.':'edit.')+e.id+'.';
   return '<div class="value26"><span>'+esc(coreLabel(e.id))+(added?btn('rm:'+e.id,'Убрать','danger26'):'')+'</span>'+field('От, %',p+'lo',e.lo)+field('До, %',p+'hi',e.hi)+'</div>';
 }).join('');
 const plus=ids.length<14?'<div class="fields26">'+select27('Ещё один элемент','addEl27',canAdd.map(id=>opt(id,coreLabel(id),'')).join(''))+btn('extra','Учитывать в подборе')+'</div>':'';
 const proc=plan?select27('Данные о потерях','proc27',opt('guide','Чистая шихта · индукционная печь',z.guide?'guide':'own')+opt('own','Свой процесс · ручной ввод',z.guide?'guide':'own')):'';
 const settings='<div class="fields26">'+proc+(z.lock?'':select27('Критерий подбора','goal26',Object.entries(goals27).filter(([k])=>plan||!['margin','recycle'].includes(k)).map(([k,t])=>opt(k,k==='mass'&&!plan?'Минимум присадок':t,z.goal)).join('')))+
 field('Номер плавки','ref28',z.ref28,'Необязательно',true)+field('Шаг весов, кг','step',z.step,'Без округления')+(plan?field('Вместимость, кг','cap',z.cap,'По желанию')+field('Общий допуск, ± кг','tol',z.tol,'Точная масса'):'')+'</div>'+
 hints27(plan?'При заданном шаге доступная масса может отличаться от заказа. Для поиска в пределах допуска введите допустимое отклонение.':'Шаг весов относится к навескам присадок.')+
 (plan?hints27('Для другого процесса выберите ручной ввод. При изменении способа расчёта проверьте поправки по каждой партии.'):'');
 const inputs=hints27(c.tip)+control+plus+btn('restore','Вернуть пределы марки','small26')+
 hints27('Добавленный элемент входит в обязательные ограничения. Задайте анализ по каждой партии и, при доводке, содержание в пробе.');
 const raw=(plan?'':trimChoice28(z))+hints27('Можно ввести интервал 47–53 или предел ≤0,15. Пустой запас не ограничивает подбор, ноль исключает партию. Указывайте ноль в анализе только при подтверждённом отсутствии элемента.')+
 z.lots.map(lots27).join('')+'<div class="buttons26">'+(!z.lock&&z.lots.length<12?btn('add',plan?'+ Материал':'+ Присадка'):'')+(plan&&!z.lock?btn('suggest','Подобрать сырьё заново','small26'):'')+'</div>';
 return '<div class="block26 opts27">'+(plan?supply28(z):'')+fold27('mode27','Печь, весы и критерий подбора',settings,pro27)+fold27('raw27',plan?'Сырьё, угар и усвоение':'Присадки и усвоение',raw,pro27||!plan)+fold27('rules27','Изменить требования к составу',inputs)+
 '<div class="buttons26">'+btn('run2',z.lock?'Проверить навески':plan?'Пересчитать шихту':'Пересчитать доводку','small26')+'</div></div>';
}
function render(openIds=[]){
 const z=data(),c=spec(),plan=plan27();
 serial27++;activeResult=null;view27=null;
 nf.innerHTML='<div class="ht26"><h2>Цветные сплавы</h2><div class="tabs26">'+ctrl27('plan','До плавки',plan)+ctrl27('trim','Доводка по пробе',!plan)+'</div></div>'+
 '<div class="tools26"><span class="muted26">'+esc(plan&&z.guide?(z.lots.some(other28)?'Чистое сырьё по справочнику, лом и возврат по вводу':condition27):plan?'Ваши данные по каждой партии':'Доводка по фактическому анализу расплава')+'</span><div class="buttons26">'+btn('export','Сохранить','small26')+btn('import','Открыть','small26')+btn('clear','Очистить этап','small26')+'</div><input type="file" id="nfLoad26" hidden accept=".json"></div>'+
 '<div class="nfgrid26"><div class="inputs26"><div class="block26 main27"><div class="ht26"><h3>'+(plan?'Задание на плавку':'Проба расплава')+'</h3>'+
 (c?btn('pro',pro27?'Свернуть параметры':'Параметры','small26'):'')+'</div>'+
 '<div class="fields26">'+select27('Марка сплава','nfGrade26',opt('','Выберите марку',z.grade)+options(alloys,colorGroups,z.grade))+field(plan?'Нужно расплава, кг':'Масса всего расплава, кг','mass',z.mass,plan?'После потерь':'При отборе пробы')+
 (!plan?field('Вместимость, кг','cap',z.cap,'Обязательно')+targets().map(e=>field('В пробе · '+e.id+', %','samples.'+e.id,z.samples[e.id],'По анализу')).join(''):'')+'</div>'+
 (c?'<div class="muted26">'+esc(c.standard)+' · '+esc(c.title26)+'</div><div id="limits26">'+summary()+'</div>'+
 (plan?'<div class="auto27"><span>Сырьё</span><b id="mixNames27">'+esc(z.lots.map(l=>l.name||'Своя партия').join(' + '))+'</b>'+btn('editLots','Изменить','small26')+'</div>':''):'')+
 (c&&!plan?lab28():'')+(c&&plan?hold28(z):'')+'<div class="buttons26">'+btn('run',z.lock?'Проверить навески':plan?(z.strategy!=='main'?'Рассчитать · '+recipes28[z.strategy]:z.lots.some(other28)?'Подобрать шихту':z.guide?'Рассчитать по справочным данным':'Подобрать шихту'):'Рассчитать доводку','primary26')+(c&&plan&&!z.lock?action28('manual28','Свои навески')+action28('editCover30','Масса и запас'):'')+'</div>'+(c&&plan?quick28(z):'')+
 hints27(plan?assistant28(z):'Укажите массу всей ванны и анализ пробы. Если состав уже в пределах задания, присадки можно не заполнять.')+
 (notice27?hints27(notice27):'')+'</div>'+(c?settings27(c,z,plan)+(plan?bar29(z):''):'')+'</div><div class="sticky26" id="nfAnswer26" aria-live="polite" tabindex="-1"></div></div>';
 for(const k of openIds)if($(k)?.tagName==='DETAILS')$(k).open=true;
 $('nfLoad26').onchange=importFile;bind29(z);
 if($(pathId('ref28')))$(pathId('ref28')).maxLength=24;
 if(z.lock)for(const node of nf.querySelectorAll('select[id^="lot27-"]'))node.disabled=true;
 hint();
}
function hint(){
 view27=null;activeResult=null;
 const c=spec(),z=data(),plan=plan27(),miss=issues27(z,plan);
 const summary=c?(plan?(has(z.mass)?esc(z.mass)+' кг':'Введите массу'):'По анализу'):'Выберите марку';
 const tip=z.lock?'Фиксация включена. Проверьте массу и коэффициенты.':!c?'Найдите сплав по обозначению или номеру ГОСТ.':plan?'В подборе '+esc(targets().map(e=>e.id).join(', '))+'. '+(z.strategy!=='main'?'Выбрано «'+recipes28[z.strategy]+'».':z.goal==='margin'?'Цель — запас до границ состава.':goals27[z.goal]+'.'):'Проверьте состав пробы и доступные присадки.';
 $('nfAnswer26').innerHTML='<div class="aside26"><small>Помощник металлурга'+(c?' · '+esc(c.grade):'')+'</small><div class="number26">'+summary+'</div><p>'+tip+'</p></div>'+
 (miss.length&&c?missing27(miss):'<div class="block26"><h3>'+(plan?'Что покажет расчёт':'Следующий шаг')+'</h3>'+
 (z.lock?hints27(assistant28(z)):plan?'<p>Массу загрузки, потери, навески и ожидаемый состав.</p>'+hints27(z.guide?'При разных коэффициентах сравните три варианта угара. Без складских остатков расчёт покажет потребность в сырье.':'Проверьте введённые коэффициенты и запасы.'):hints27('Калькулятор проверит, требуется ли доводка по выбранным элементам.'))+'</div>')+
 (c?hints27(c.tip):'');
}
function missing27(miss){
 return '<div class="block26 todo27"><h3>Что осталось заполнить</h3>'+(data().lots.some(other28)&&!data().lock?btn('base28','Пока без лома и возврата','small26'):'')+miss.slice(0,14).map(q=>'<button type="button" class="jump27" data-jump27="'+esc(q.path)+'">'+esc(q.title)+'<span>→</span></button>').join('')+
 (miss.length>14?hints27('Ещё полей для проверки — '+(miss.length-14)): '')+(miss.some(m=>m.path.startsWith('lots.'))?hints27('Для лигатур, нестандартных материалов и неподтверждённых переходов введите собственные данные. Пустое значение не заменяется нулём.'):'')+'</div>';
}

function overInput30(z){
 return '<div class="setup30"><strong>Минимум затрат без недобора</strong>'+
  '<div class="fields26">'+field('Допустимый избыток, кг','over30',z.over30,'Авто')+'</div>'+
  hints27('Нижняя граница — масса заказа. Укажите 0 для точного совпадения. Если поле пустое, используем верхний предел общего допуска. Если допуск не задан, предлагаем половину шага весов. Без шага и допуска ищем точную массу.')+
  btn('cover30','Подобрать без недобора','primary26')+'</div>';
}
function limitText30(b){
 if(b.upper<b.order)return 'Вместимость меньше заказа';
 if(b.upper===b.order)return 'Ровно '+kgView28(b.order,6);
 return 'От '+kgView28(b.order,6)+' до '+kgView28(b.upper,6);
}
function boundHint30(b){
 if(b.upper<b.order+b.plus-1e-9)return 'Верхнюю границу ограничивает вместимость печи.';
 if(b.reason==='half')return 'Для сравнения взята половина шага весов. Проверьте допустимый избыток.';
 if(b.reason==='tol'&&b.plus>0)return 'Учтена только верхняя часть общего допуска.';
 return '';
}
function detail30(source,r){
 const txt=band30(source),bounds=r.analysis.filter(e=>has(source.reserve?.[e.id])&&n(source.reserve[e.id])>0).map(e=>e.id+' '+tag27(e)+' %');
 return txt?'Запас '+txt+' · Цель '+bounds.join(', '):'Отступы не заданы. Действуют исходные границы состава.';
}
function coverSummary30(view,j){
 const option=view.sets?.find(o=>o.key==='cover'),t=trial28(option?.group,j);
 return {r:t?.r,reason:t?.error||option?.reason||''};
}
function premium30(source,view,j,r){
 if(!r?.exact||r.fixed||!band30(source))return null;
 if(!view.base30){
  try{const s=structuredClone(source);s.reserve={};view.base30=run28(s,true,'cover')}catch{return null}
 }
 const base=trial28(view.base30,j)?.r;
 if(!base?.exact||base.cost==null||r.cost==null||base.bound30.upper!==r.bound30.upper||base.requested!==r.requested)return null;
 const gap=r.cost-base.cost;
 if(gap<-.005)return null;
 return {gap:Math.max(0,gap),total:base.cost+base.charges};
}
function proposal30(source,view,t){
 if(!plan27()||source.lock||!view.sets)return '';
 const selected=view.key==='cover';
 const {r,reason}=coverSummary30(view,t.j);
 if(!source.lots.some(l=>!isOff28(l)&&has(l.price))&&!selected)return '';
 const jump=action28('editCover30','Изменить запас и массу');
 if(!r){
   return '<div class="offer30 failed30"><b>Без недобора</b>'+hints27(reason||'Проверьте требования к массе и составу.')+
    (source.lots.some(l=>!isOff28(l)&&!has(l.price))?action28('prices28','Указать цены'):jump)+'</div>';
 }
 const b=r.bound30,delta=b.delta,amount=delta>0?'+'+massDiff30(delta):'Ровно по заказу';
 const badge=r.exact?'Минимум затрат':'Оптимальность не подтверждена';
 const cost=has(source.charges)?'За плавку':'За сырьё';
 const name=selected?'Без недобора · выбрано':'Без недобора';
 const head='<div class="title30"><strong>'+name+'</strong><span>'+badge+'</span></div>';
 const limit=limitText30(b)+' · '+(b.plus?'избыток до '+massDiff30(Math.max(0,b.upper-b.order)):'избыток 0 г');
 const about=detail30(source,r);
 const risk=!r.step?'Расчёт до округления. Для взвешивания укажите шаг весов.':'';
 const actual=r.analysis.filter((e,i)=>i===0||has(source.reserve?.[e.id])&&n(source.reserve[e.id])>0)
 .map(e=>e.id+' '+range27(e.from,e.to)+' %').join(' · ');
 const side=!selected&&t.r&&t.r.unit!=null?r.cost+r.charges-t.r.cost-t.r.charges:null;
 const comparison=side==null?'':Math.abs(side)<.005?'Затраты на плавку те же.':(side>0?'Дороже':'Дешевле')+' текущей шихты на '+rub28(Math.abs(side))+' за плавку.';
 const row=selected?'<p class="target30">'+esc(limit)+'</p>':'<div class="facts30"><div><small>Получится</small><b>'+esc(kgView28(r.liquid,6))+'</b><span>'+esc(amount)+'</span></div><div><small>'+cost+'</small><b>'+esc(rub28(r.cost+r.charges))+'</b><span>'+esc(unit28(r.unit))+'</span></div></div><p class="target30">'+esc(limit)+'</p>';
 const add=premium30(source,view,t.j,r);
 const price=add?'<p class="extra30"><span>'+esc('Без запаса '+rub28(add.total))+'</span><span>'+esc(add.gap<.005?'запас без доплаты':'доплата за запас '+rub28(add.gap))+'</span></p>':'';
 const note=[!selected?'Прогноз '+actual+'.':'',comparison,boundHint30(b),risk].filter(Boolean).join(' ');
 return '<div class="offer30'+(selected?' selected30':'')+'">'+head+row+'<p>'+esc(about)+'</p>'+
 price+(note?hints27(note):'')+'<div class="buttons26">'+(selected?'':btn('take:cover','Показать навески','primary26'))+jump+'</div></div>';
}
function extraRows30(head,r,chosen){
 if(!r.plan)return;
 if(r.bound30){
   const b=r.bound30;
   const plus=premium30(data(),view27,chosen,r);
   if(plus)head.push(['Без недобора и без отступов, ₽',plus.total],['Доплата за запас по составу, ₽',plus.gap]);
   head.push(['Условие по массе','Без недобора · '+limitText30(b)],['Отклонение от заказа, г',b.delta*1000]);
   if(boundHint30(b))head.push(['Предел массы',boundHint30(b)]);
   head.push(['Состав с запасом',detail30(data(),r)]);
   if(!r.fixed)head.push(['Минимум расходов на шихту',r.exact?'Подтверждён расчётом':'Оптимальность не подтверждена']);
 }else if(view27.sets){
   const p=coverSummary30(view27,chosen);
   if(p.r){
    const q=p.r;
    head.push(['Для сравнения · без недобора',limitText30(q.bound30)+' · '+detail30(data(),q)],
     ['Вариант без недобора, кг',q.liquid],[has(data().charges)?'Без недобора за плавку, ₽':'Без недобора за сырьё, ₽',q.cost+q.charges]);
    if(boundHint30(q.bound30))head.push(['Основание для сравнения',boundHint30(q.bound30)]);
   }
 }
}

const steps28=['','0,1','0,5','1','5'];
const action28=(id,label,hint='')=>'<button type="button" class="link28" data-act26="'+id+'">'+esc(label)+(hint?'<small>'+esc(hint)+'</small>':'')+'</button>';
const at28=(id,label)=>'<button type="button" class="link28" data-jump27="'+esc(id)+'">'+esc(label)+'</button>';
const readable28=k=>k?fmt(n(k))+' кг':'Без шага';
function quick28(z){
 const mark=steps28.map(x=>ctrl27('step:'+x,readable28(x),x?!!z.step&&n(z.step)===n(x):!z.step)).join('');
 return '<div class="step28"><div class="side28"><b>Шаг весов</b>'+at28('step','Другой шаг')+'</div><div class="chips28" aria-label="Шаг весов" role="group">'+mark+'</div><div id="stepHint28">'+stepHint28(z)+'</div></div>';
}
function stepHint28(z){
 if((z.strategy==='cover'||z.lock?.cover30)&&has(z.mass)){
  try{const plus=ceiling30(z).plus;return '<span>Без недобора · '+(plus?'до +'+esc(massDiff30(plus)):'точная масса')+'</span>'+(z.lock?'':action28('editCover30','Изменить пределы'))}catch{}
 }
 if(!has(z.step))return '';
 return '<span>Шаг '+esc(z.step)+' кг · '+(has(z.tol)?'допуск ±'+esc(z.tol)+' кг':'точная масса')+'</span>'+at28('tol','Изменить допуск');
}
function priceGrid28(z){
 return '<div class="price28">'+z.lots.map((l,i)=>'<div class="costrow28"><div><b id="namePrice28-'+i+'">'+esc(l.name||'Материал '+(i+1))+'</b><small>'+esc(l.kind?types28(spec())[l.kind]:l.code?'Справочник':'Свой материал')+'</small></div>'+['stock','price'].map(k=>'<label>'+(k==='stock'?'Запас, кг':'Цена, ₽/кг')+'<input id="'+k+'28-'+i+'" data-echo28="lots.'+i+'.'+k+'" inputmode="decimal" maxlength="24" placeholder="'+(k==='stock'?'Без лимита':'Цена')+'" value="'+esc(l[k])+'"></label>').join('')+'</div>').join('')+'</div>';
}
function supply28(z){
 const free=!z.lock&&z.lots.length<12;
 const scrap=types28(spec()).scrap.toLowerCase();
 return fold27('supply28','Лом, возврат и цены',
   (free?'<div class="buttons26">'+btn('scrap28','+ '+scrap)+btn('own28','+ свой возврат')+'</div>':'')+
   hints27(z.lock?'Снимите фиксацию для замены партий.':'Для вторичного сырья укажите состав и коэффициенты партии. Без этих данных можно рассчитать вариант без лома и возврата.')+
   workbench29(z)+field('Прочие затраты на плавку, ₽','charges',z.charges,'Энергия, труд и другие расходы')+
   hints27('Пустая цена означает, что цена неизвестна. Нулевой запас исключает партию. Затраты делятся на массу полученного расплава.')+
   (z.lock?'':reserve29(z)+'<div id="libNote29" role="status"></div>'+library29(z))+'<div class="buttons26">'+(z.lock?btn('run2','Пересчитать прогноз','small26'):btn('mix28','Сравнить шихту','primary26')+btn('base28','Без лома и возврата','small26'))+'</div>');
}
function hold28(z){
 if(!z.lock)return '';
 return '<div class="hold28"><div class="side28"><strong>Навески зафиксированы</strong>'+action28('unlock28','Вернуться к подбору')+'</div>'+
 z.lots.map((l,i)=>'<label><span>'+esc(l.name||'Материал '+(i+1))+' · кг</span><input inputmode="decimal" id="hold28-'+i+'" value="'+esc(z.lock.weights[i])+'" data-weight28="'+i+'" maxlength="24" placeholder="Масса"></label>').join('')+
 '<div class="side28"><span>Всего ввести</span><b id="total28">'+holdTotal28(z)+'</b></div>'+action28('editLots','Изменить угар и усвоение')+'</div>';
}
const holdTotal28=z=>z.lock.weights.every(x=>number27.test(x.trim()))?fmt(z.lock.weights.reduce((s,a)=>s+n(a),0))+' кг':'—';
function assistant28(z){
 if(z.lock)return 'Навески останутся неизменными. Сравните массу расплава и состав при разных потерях.';
 return z.guide?'Для предварительной оценки достаточно марки и массы, если есть все коэффициенты.':'Используются введённые вами коэффициенты.';
}
function lotGuide28(l,s,b){
 if(l.kind)return hints27('Состав и переход элементов зависят от партии. Введите анализ, выход или угар и усвоение. Значения чистого металла не подставляются.');
 return hints27(s+(b?.typical?' · Проверьте по сертификату.':'')+(b?.master?' · Для лигатуры задайте выход и усвоение вручную.':''));
}

function baseline28(z,group,index){
 if(!z.lock)return;
 const active=trial28(group,index);
 if(!active?.r)return;
 const factors=t=>z.lots.map((l,i)=>{
   const row=t.v.rows[i];
   if(!row||!has(row.yield))return {};
   const values={yield:row.yield};
   for(const [j,c]of row.chem.entries())values[t.r.analysis[j].id]=c.recovery;
   return values;
 });
 const rates=factors(active),prev=z.lock.initial;
 const sameFields=(a,b)=>Object.keys(a).sort().join('|')===Object.keys(b).sort().join('|');
 if(!prev||prev.some((m,i)=>!sameFields(m,rates[i]))){
   z.lock.initial=rates;return;
 }
 const copy=structuredClone(z);copy.guide=false;
 for(const [i,l]of copy.lots.entries()){
  const m=prev[i];if(!has(m.yield))continue;
  l.yield=m.yield;for(const id of Object.keys(m))if(id!=='yield')l.chem['r'+id]=m[id];
 }
 const check=evaluate27(copy,true).trials[0];
 for(const t of group.trials)if(t.r){
   const now=factors(t);
   const different=prev.some((m,i)=>Object.keys(m).some(k=>n(m[k])!==n(now[i][k])));
   if(different)t.before=check?.r||false;
 }
}
function before28(t){
 if(t.before===undefined)return '';
 if(!t.before)return warn('Исходные коэффициенты не согласуются с новым анализом. Сравнение с ними временно недоступно.','warn26');
 const r=t.r,b=t.before,delta=r.liquid-b.liquid;
 return '<div class="block26 before28"><h3>Что изменили коэффициенты</h3>'+
 line('Было → стало',massLabel28(b)+' → '+massLabel28(r))+
 line('Изменение массы',(delta>0?'+':'')+fmt(delta,6)+' кг')+r.analysis.map((e,i)=>line(e.id+', %',range27(b.analysis[i].from,b.analysis[i].to)+' → '+range27(e.from,e.to))).join('')+hints27('Сравнение с коэффициентами при фиксации. Навески и текущий анализ сырья в обоих расчётах одинаковы.')+'</div>';
}

/* Локальная вставка массовых процентов из текстовой выгрузки. */
function fromCharge28(z){
 const stock=saved.plan.grade===z.grade?saved.plan:stash.plan[z.grade];
 if(!stock)return [];
 return stock.lots.flatMap((l,i)=>!other28(l)&&!isOff28(l)&&has(l.name)&&!z.lots.some(q=>q.name===l.name)?[{l,i}]:[]);
}
function trimChoice28(z){
 const list=fromCharge28(z);
 if(!list.length||z.lots.length>=12&&!z.lots.some(unused27))return '';
 return '<div class="carry28"><b>Присадка из той же партии</b>'+hints27('Перенесите состав и цену. Сверьте оставшийся запас, введите выход и усвоение при доводке.')+'<div class="buttons26">'+
 list.map(({i,l})=>btn( 'carry28:'+i,'+ '+esc(l.name),'small26')).join('')+'</div></div>';
}
function carry28(i,z,open){
 const lot=fromCharge28(z).find(o=>o.i===i)?.l;
 if(!lot)return;
 const q={...emptyLot(),name:lot.name,code:lot.code,price:lot.price,trace:structuredClone(lot.trace)};
 for(const e of targets(z))q.chem[e.id]=lot.chem[e.id]||lot.trace[e.id]||'';
 let k=z.lots.findIndex(unused27);
 if(k<0)k=z.lots.length;if(k>=12)return;
 const txt=$('paste28')?.value||'';
 z.lots[k]=q;
 notice27='Добавлена партия «'+q.name+'». Уточните остаток и условия доводки.';
 render(open);if($('paste28'))$('paste28').value=txt;
 go27('lots.'+k+'.stock');
}
function lab28(){
 return fold27('pasteLab28','Вставить анализ пробы',
 hints27('Только массовые проценты. Вставьте строку обозначений и строку значений из таблицы либо пары вида Si = 11,2. Не используйте значения в ppm или мг/кг.')+
 '<label>Данные анализа, %<textarea id="paste28" rows="3" maxlength="3000" placeholder="Обозначения и результаты анализа"></textarea></label>'+
 '<div class="buttons26">'+btn('look28','Проверить значения','small26')+'</div><div id="review28" aria-live="polite"></div>');
}
function parseLab28(text,ids){
 if(!text.trim())throw Error('Вставьте химический анализ в массовых процентах.');
 const lines=text.trim().split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 let pairs=[];
 if(lines.length===2&&!/[=:]/.test(text)&&/^[A-Za-z% ;\t]+$/.test(lines[0])&&/[0-9]/.test(lines[1])){
   const cells=t=>t.split(/(?:\t|;)/.test(t)?/\t|;/:/\s+/).map(x=>x.trim());
   const top=cells(lines[0]),bottom=cells(lines[1]);
   if(top.length!==bottom.length)throw Error('Число значений и число обозначений не совпадают.');
   pairs=top.map((x,i)=>[x,bottom[i]]);
 }else for(const line of lines){
   for(const part of line.split(';').filter(q=>q.trim())){
    const x=part.trim().match(/^([a-zA-Z]{1,2})\s*(?::|=|\s)\s*(\d*(?:[.,]\d+)?\s*%?)$/);
    if(!x)throw Error('Укажите элемент и точное число в процентах. Интервалы и другие единицы не поддерживаются.');
    pairs.push([x[1],x[2]]);
   }
 }
 const values={},hidden=[];let sum=0;
 for(let [label,v]of pairs){
  label=label.replace(/%$/,'').trim();
  if(!/^[a-zA-Z]{1,2}$/.test(label))throw Error('Ожидается символ химического элемента латиницей.');
  const key=label[0].toUpperCase()+label.slice(1).toLowerCase();
  if(Object.hasOwn(values,key))throw Error('Повторяется элемент '+key+'. Оставьте один результат.');
  const value=decimal27(v.replace(/%$/,'').trim(),'Проба '+key);
  values[key]=dec(value);sum+=value;if(!ids.includes(key))hidden.push(key);
 }
 if(sum>100+1e-8)throw Error('Сумма массовых долей превышает 100 %. Сверьте единицы измерения.');
 const missing=ids.filter(k=>!Object.hasOwn(values,k));
 if(missing.length)throw Error('В анализе отсутствуют '+missing.join(', ')+'. Добавьте их в таблицу или заполните пробу вручную.');
 return {values,hidden};
}
function applyLab28(k,z){
 const review=$('review28'),txt=$('paste28');if(!review||!txt)return;
 const ids=targets(z).map(e=>e.id);
 try{
   const {values,hidden}=parseLab28(txt.value,ids);
   if(k==='look28'){
    review.innerHTML=ids.map(id=>line(coreLabel(id),values[id]+' %')).join('')+
      (hidden.length?warn('В задание не входят и не будут перенесены '+hidden.join(', ')+'. При необходимости добавьте их в требования.','warn26'):'')+
      hints27('Сверьте проценты. Будут заменены только перечисленные значения пробы.')+btn('applyLab28','Перенести в пробу','small26');return;
   }
   if(!review.querySelector('[data-act26="applyLab28"]'))return;
   for(const id of ids){z.samples[id]=values[id];$(pathId('samples.'+id)).value=values[id]}
   serial27++;hint();review.innerHTML=hints27('Анализ перенесён. Проверьте массу всей ванны при отборе пробы.');$('pasteLab28').open=false;
   go27(has(z.mass)?'samples.'+ids[0]:'mass');
 }catch(e){review.innerHTML=warn(e.message,'warn26')}
}

function workbench29(z){
 const ids=targets(z).map(e=>e.id),id=ids[0];
 if(!id)return priceGrid28(z);
 const cap='Запас, кг',labels=[cap,'₽/кг','Выход, %',id+', %','Усвоение, %'];
 const items=z.lots.map((l,i)=>{
  const sec=other28(l);
  function mirror(label,k,value,ph,text=false){
   const path='lots.'+i+'.'+k,tag='mir29-'+pathId(path);
   return '<label><span>'+esc(label)+'</span><input id="'+tag+'" aria-label="'+esc(label+' · партия '+(i+1))+'" data-mirror29="'+esc(path)+'" inputmode="'+(text?'text':'decimal')+'" maxlength="'+(text?60:24)+'" value="'+esc(value||'')+'" placeholder="'+esc(ph)+'"'+(text&&z.lock?' readonly':'')+'></label>';
  }
  const basic=(k,label,ph)=>'<label><span>'+label+'</span><input id="'+k+'28-'+i+'" data-echo28="lots.'+i+'.'+k+'" inputmode="decimal" maxlength="24" placeholder="'+ph+'" aria-label="'+(k==='price'?'Цена, ₽/кг':label)+' · партия '+(i+1)+'" value="'+esc(l[k])+'"></label>';
  const identity=sec?mirror('Название партии','name',l.name,'Партия',true):'<b id="namePrice28-'+i+'">'+esc(l.name||'Свой материал')+'</b>';
  return '<div class="row29'+(sec?' second29':'')+'"><div class="rowHead29"><span class="position29">'+(i+1)+'</span>'+identity+
    action28('full29:'+i,ids.length>1?'Все элементы':'Подробнее')+
    (sec&&!z.lock?action28('archive29:'+i,'Сохранить партию')+action28('del'+i,'Удалить'):'')+'</div>'+
   '<div class="fields29">'+basic('stock',labels[0],'Нет лимита')+basic('price',labels[1],'Цена')+
    mirror(labels[2],'yield',l.yield,auto27(rate(z,l,null,.5)))+
    mirror(labels[3],'chem.'+id,l.chem[id],'Анализ')+mirror(labels[4],'chem.r'+id,l.chem['r'+id],auto27(rate(z,l,id,.5)))+'</div></div>';
 }).join('');
 return '<div class="work29"><div class="fields29 header29">'+labels.map(l=>'<b>'+esc(l)+'</b>').join('')+'</div>'+items+'</div>'+
 hints27('Усвоение относится к '+id+' ('+M.names[id].toLowerCase()+'). '+(ids.length>1?'Для остальных элементов нажмите «Все элементы». ':'')+'Авто — среднее справочное значение. Для ручной правки угара откройте подробные параметры.');
}
function redirect29(input){
 const path=input.dataset.mirror29,raw=$(pathId(path));if(!raw||raw.readOnly)return;
 raw.value=input.value;
 raw.dispatchEvent(new Event('input',{bubbles:true}));
}
function mirror29(node,z,k){
 const ix=k?.startsWith('lots.')?+k.split('.')[1]:node.dataset.burn27;
 if(ix===undefined||!z.lots[ix])return;
 const l=z.lots[ix],id=targets(z)[0]?.id;
 for(const key of ['yield','name','chem.'+id,'chem.r'+id]){
  const fieldId=pathId('lots.'+ix+'.'+key),fast=$('mir29-'+fieldId),long=$(fieldId);
  if(fast&&long){
   if(fast.value!==long.value)fast.value=long.value;
   if(key==='yield'||key==='chem.r'+id)fast.placeholder=auto27(rate(z,l,key==='yield'?null:id,.5));
  }
 }
}
function reserve29(z){
 const fields=targets(z).map(e=>field(coreLabel(e.id)+' · п. п.','reserve.'+e.id,z.reserve[e.id]||'','Авто')).join('');
 return fold27('reserve29','Запас по составу и подбор без недобора',hints27('Задайте отступ в процентных пунктах от каждой указанной границы для вариантов «Без недобора» и «С запасом». Например, отступ 0,2 при 10–13 % даёт диапазон 10,2–12,8 %.')+'<div class="fields26">'+fields+'</div>'+overInput30(z)+hints27('Для сравнения можно разрешить отклонение массы в обе стороны. Если отступы не заданы, вариант «С запасом» ищет наибольший запас.')+
  '<div class="buttons26">'+btn('safe29','Рассчитать с запасом','small26')+action28('resetGuard29','Снять отступы')+'</div>');
}
function bar29(z){
 return '<div class="bar29" id="bar29" hidden><span>'+esc(z.grade)+'</span>'+btn('now29',z.lock?'Проверить массы':'Пересчитать','primary26')+
  (z.lock?'':btn('compare29','Сравнить варианты','small26'))+action28('top29','К заданию')+'</div>';
}
function bind29(z){
 const update=()=>{
  const b=$('bar29');if(!b)return;
  b.hidden=!['supply28','raw27','mode27','rules27'].some(k=>$(k)?.open);
 };
 for(const k of ['supply28','raw27','mode27','rules27'])$(k)?.addEventListener('toggle',update);
 update();
 if($('libFile29'))$('libFile29').onchange=importLibrary29;
}
function tools29(k,z,open){
 if(k==='editCover30'){go27('reserve.'+targets(z)[0].id);return true}
 if(k==='cover30'){launch28('cover');return true}
 if(k==='tolJump29'){go27('tol');return true}
 if(k==='top29'){go27('mass');return true}
 if(k==='safe29'){launch28('safe');return true}
 if(k==='resetGuard29'){z.reserve={};render(open);go27('reserve.'+targets(z)[0].id);return true}
 if(k==='guardJump29'){go27('reserve.'+targets(z)[0].id);return true}
 if(k==='now29'){launch28(z.strategy,false,z.choice,!!view27);return true}
 if(k==='compare29'){change28('mix28',z,open);return true}
 if(k.startsWith('full29:')){go27('lots.'+k.split(':')[1]+'.yield');return true}
 if(k.startsWith('archive29:')||k.startsWith('lib29:')){libraryAction29(k,z,open);return true}
 return false;
}

/* Каталог хранится локально по явному действию владельца. */
const vault29='uralinduktor.metals.feed.1';
let memory29=null,storage29=true;
function sanitize29(src){
 if(src?.format!=='scrap29'||!Array.isArray(src.items)||src.items.length>200)throw Error('Нужен файл справочника партий.');
 const result=[],names=new Set();
 for(const v of src.items){
  if(!alloys.has(v?.grade)||!['scrap','return'].includes(v?.lot?.kind))throw Error('Проверьте марку и вид сырья.');
  const l=v.lot;
  if(!l.name?.trim()||l.code!==''||l.chem==null||l.trace==null||!['price','stock','yield'].every(k=>typeof l[k]==='string'))throw Error('Не заполнены данные партии.');
  const t=read27({kind:'nf29',mode:'plan',stages:{plan:{...blank(),grade:v.grade,lots:[l]},trim:blank(false)}});
  const key=v.grade+'|'+l.name.trim().toLowerCase();
  if(names.has(key))throw Error('Названия партий в пределах одной марки должны отличаться.');names.add(key);
  const z=t.book.plan;z.mass='1000';const lot=z.lots[0];
  decimal27(lot.yield,'Выход',.001,100);
  for(const [k,lim] of [['price',999999999],['stock',1000000]])if(has(lot[k]))decimal27(lot[k],k==='price'?'Цена':'Запас',0,lim);
  for(const [id,val]of Object.entries(lot.chem))if(has(val)){
    if(id.startsWith('r'))decimal27(val,'Усвоение '+id.slice(1));
    else if(!span27(val))throw Error('Проверьте анализ по '+id+'.');
  }
  for(const val of Object.values(lot.trace))if(has(val)&&!span27(val))throw Error('Проверьте данные о примесях.');
  const stock=lot.stock;lot.stock='';M.parse(model27(z,true,.5));lot.stock=stock;
  result.push({grade:z.grade,lot:structuredClone(lot)});
 }
 return result;
}
function getLibrary29(){
 if(memory29!==null)return memory29;
 try{
  const value=localStorage.getItem(vault29);
  memory29=value?sanitize29(JSON.parse(value)):[];
 }catch{memory29=[];storage29=false}
 return memory29;
}
function putLibrary29(next){
 memory29=sanitize29({format:'scrap29',items:next});
 if(storage29)try{localStorage.setItem(vault29,JSON.stringify({format:'scrap29',items:memory29}))}catch{storage29=false}
}
function library29(z){
 const items=getLibrary29();
 const rows=items.map(({grade,lot},i)=>{
  const current=grade===z.grade;
  const id=alloys.get(grade).limits[0].id;
  return '<div class="libRow29"><b>'+esc(grade+' · '+lot.name)+'</b><small>'+esc(id+' '+lot.chem[id]+' % · выход '+lot.yield+' %'+(has(lot.price)?' · '+lot.price+' ₽/кг':''))+'</small><div>'+
  (current?action28('lib29:add:'+i,'Взять в шихту'):'')+action28('lib29:drop:'+i,'Удалить из справочника')+'</div></div>';
 }).join('');
 return fold27('vault29','Мои партии · '+items.length,hints27('Сохраните лом или возврат кнопкой в строке партии. Для загрузки выберите ту же марку сплава. При повторном использовании сверьте остаток, анализ и цену.')+
 (storage29?hints27('Справочник хранится в этом браузере для данного адреса. Для переноса сохраните отдельный файл.'):warn('Хранилище недоступно. Сохраните справочник в файл до закрытия страницы.','warn26'))+rows+
 '<div class="buttons26">'+(items.length?btn('lib29:save','Скачать справочник','small26'):'')+btn('lib29:open','Загрузить справочник','small26')+'</div><input type="file" id="libFile29" accept=".json" hidden>');
}
function libNote29(s,err=false){
 const n=$('libNote29');if(!n)return;
 n.innerHTML=err?warn(s,'warn26'):hints27(s);
 n.scrollIntoView({block:'nearest'});
}
function refreshLib29(msg){
 const n=$('vault29');if(!n)return;
 n.outerHTML=library29(data());$('vault29').open=true;
 $('libFile29').onchange=importLibrary29;libNote29(msg);
}
function libraryAction29(k,z,open){
 if(z.lock)return;
 const items=structuredClone(getLibrary29());
 const [kind,op,num]=k.split(':');
 try{
  if(kind==='archive29'){
   const lot=structuredClone(z.lots[+op]);
   if(!other28(lot))throw Error('Выберите лом или возврат.');
   lot.name=lot.name.trim();
   const ix=items.findIndex(m=>m.grade===z.grade&&m.lot.name.trim().toLowerCase()===lot.name.toLowerCase());
   const rec={grade:z.grade,lot};
   if(ix>=0){if(!confirm('Обновить анализ, цену и запас партии «'+lot.name+'»?'))return;items[ix]=rec}else items.push(rec);
   putLibrary29(items);refreshLib29('Сохранена партия «'+lot.name+'».'+(storage29?'':' Скачайте справочник.'));return;
  }
  if(op==='open'){$('libFile29').value='';$('libFile29').click();return}
  if(op==='save'){
   const obj={format:'scrap29',items};
   const link=document.createElement('a');
   link.href=URL.createObjectURL(new Blob([JSON.stringify(obj)],{type:'application/json'}));
   link.download='Справочник партий лома и возврата.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);return;
  }
  const rec=items[+num];if(!rec)return;
  if(op==='drop'){
    if(!confirm('Удалить «'+rec.lot.name+'» из справочника? Данные текущей плавки сохранятся.'))return;
    items.splice(+num,1);putLibrary29(items);refreshLib29('Партия удалена из справочника.');return;
  }
  if(op==='add'&&z.grade===rec.grade){
    let i=z.lots.findIndex(l=>l.name.trim().toLowerCase()===rec.lot.name.trim().toLowerCase());
    if(i!==-1){
     if(!other28(z.lots[i]))throw Error('Это имя занято первичным материалом. Сначала уточните название.');
     if(!confirm('Заменить текущие данные одноимённой партии? Дважды её запас не учтётся.'))return;
    }else i=z.lots.length;
    if(i>=12)throw Error('Можно использовать до 12 партий.');
    z.lots[i]=rec.lot;z.strategy='main';render(open);go27('stock28-'+i);
    libNote29('Партия в шихте. Сверьте запас и цену перед расчётом.');return;
  }
 }catch(err){libNote29(err.message||'Не удаётся сохранить партию. Проверьте анализ и коэффициенты.',true)}
}
async function importLibrary29(e){
 const snapshot=serial27;
 try{
   const file=e.target.files[0];if(!file)return;
   if(file.size>3000000)throw Error();
   const items=sanitize29(JSON.parse(await file.text()));
   if(serial27!==snapshot)return;
   if(!items.length)throw Error();
   if(getLibrary29().length&&!confirm('Заменить справочник содержимым файла? Текущая плавка сохранится.'))return;
   putLibrary29(items);refreshLib29('Загружено партий — '+items.length+'.');
 }catch{libNote29('Справочник не изменён. Проверьте формат файла, составы и коэффициенты.',true)}
}

function compare27(z,trials){
 const ok=trials.filter(t=>t.r);
 if(ok.length<2)return '';
 const show=(title,cell)=>'<div class="series27"><b>'+esc(title)+'</b>'+ok.map(t=>'<div><small>'+esc(t.name)+'</small><span>'+esc(cell(t))+'</span></div>').join('')+'</div>';
 const weight=(t,i)=>t.r.display28.rows.find(a=>a.i===i)?.shown||0;
 const feed=z.lots.map((l,i)=>ok.some(t=>weight(t,i)>1e-8)?show(l.name,t=>fmt(weight(t,i),t.r.display28.d)+' кг'):'').join('');
 const chem=ok[0].r.analysis.map((e,i)=>show(coreLabel(e.id),t=>range27(t.r.analysis[i].from,t.r.analysis[i].to)+' %')).join('');
 return fold27('compare27','Сравнить навески и состав',(z.lock?'':feed)+show('Масса расплава',t=>massLabel28(t.r))+chem+show('Проверка',t=>t.r.flags.join(' · ')||'В пределах задания')+hints27(z.lock?'Навески не меняются. Состав и масса рассчитаны с учётом разных потерь.':'Для каждого варианта навески рассчитаны отдельно. Интервалы состава учитывают границы анализа сырья.'),!!z.lock);
}

const general27='Оценка по выбранным элементам. Перед применением проверьте анализы партий, пробу расплава и условия обработки. Полное соответствие марке не подтверждено.';
const method27='Выход рассчитан по надбавке к требуемой массе сохранившегося элемента. При надбавке u в процентах выход в процентах равен 10 000 / (100 + u). Средний вариант использует середины справочных интервалов. Угар от загрузки равен 100 % минус выход.';
const detail27='Выход чистого материала оценён по основному компоненту. Для следовых количеств в легирующей добавке принят её выход. В основной партии учитывается переход выбранного элемента. При наличии данных предприятия уточните значения. Интервалы состава относятся к сырью. Сценарии не определяют все возможные сочетания потерь.';
const range27=(a,b)=>Math.abs(b-a)<1e-9?fmt(a):fmt(a)+'–'+fmt(b);
const tag27=(a)=>a.hasLo&&a.hasHi?range27(a.lo,a.hi):a.hasLo?'≥ '+fmt(a.lo):'≤ '+fmt(a.hi);
const title27=(z)=>sourceText(z)+(Object.keys(z.edit).length||Object.keys(z.extra).length?' · изменённые требования':'');
const caution27='Для АК12 железо проверяется по строгому ориентиру 0,7 %. Допустимое содержание зависит от способа литья. Для деталей в морской воде уточните ограничение по меди до 0,30 %.';
function summary27(t,z){
 const {r,rest,extra}=t;
 const lots=r.used.filter(x=>x.x>1e-8);
 const chem=r.analysis.map(a=>{
  const gap=a.hi-a.lo,show=a.hasLo&&a.hasHi&&gap>0;
  const p=x=>Math.max(0,Math.min(100,100*(x-a.lo)/gap));
  return '<div class="chem27 '+(offChem28(a)?'risk27':'')+'"><div class="line26"><span>'+esc(coreLabel(a.id))+'</span><b>'+esc(range27(a.from,a.to))+' %</b></div>'+
  (show?'<div class="track27"><i style="left:'+p(a.from)+'%;width:'+(p(a.to)-p(a.from))+'%"></i></div>':'')+
  '<small>Задание '+esc(tag27(a))+' %</small></div>';
 }).join('');
 const tests=extra.map(x=>'<div class="line26 '+(x.risk?'risk27':'')+'"><span>'+esc(coreLabel(x.id))+' ≤ '+fmt(x.limit)+' %</span><b>'+(x.max==null?'Нет анализа':(x.risk?'Проверить · ':'')+'≤ '+fmt(Math.ceil(x.max*1e6-1e-10)/1e6)+' %')+'</b></div>'+(x.note?hints27(x.note):'')+(x.path?'<button type="button" class="traceBtn27" data-jump27="'+esc(x.path)+'">Уточнить '+esc(x.id)+' в сырье →</button>':'')).join('');
 return '<div id="composition28" tabindex="-1" class="block26"><h3>Состав расплава</h3>'+chem+
 (rest?hints27('Оценка по балансу сырья для '+coreLabel(rest.id)+' — '+range27(rest.lo,rest.hi)+' %. Остальные примеси могут влиять на результат.'):'')+
 (extra.length?fold27('checks27','Проверка примесей · '+extra.length,tests+(z.grade==='АК12'?hints27(caution27):'')+hints27('Справа — верхняя оценка, если вся примесь перейдёт в металл. Проверка не меняет навески. Для ограничения при подборе добавьте элемент в требования.'),extra.some(x=>x.risk)):'')+
 fold27('rates27','Коэффициенты и расчёт',lots.map(l=>'<h4>'+esc(l.name)+'</h4>'+line('Выход в металл',fmt(100*l.y)+' %')+line('Угар от загрузки',fmt(100-100*l.y)+' %')+l.chem.map((ch,i)=>line('Усвоение '+r.analysis[i].id,fmt(100*ch.rec)+' %')).join('')).join('')+(z.guide?hints27(method27)+hints27(detail27):hints27('Коэффициенты заданы вручную.'))+hints27('Итоговое содержание — сумма сохранившихся масс элемента, делённая на массу расплава и умноженная на 100 %.'))+
 '<div class="buttons26">'+btn('xlsx','Excel')+btn('print','Печать')+(r.plan?btn('sample','К анализу пробы'):'')+'</div>'+hints27(general27)+'</div>';
}
function advice27(t,z,all){
 const {r,extra}=t,lines=[];
 if(r.bound30&&r.step&&!r.fixed)lines.push('Масса без недобора проверена для выбранного угара. Зафиксируйте навески и сравните выход при других потерях.');
 if(!r.exact)lines.push('Подбор допустим, оптимальность не подтверждена.');
 if(r.plan&&!r.fixed&&r.liquid!==r.requested&&Math.abs(r.liquid-r.requested)>1e-7)lines.push('Отклонение от заказа '+fmt(r.liquid-r.requested)+' кг.');
 if(r.margin!=null&&r.margin<2)lines.push('Близко к границе состава. Проверьте пробу и запас по элементам.');
 const risks=extra.filter(e=>e.risk);
 if(risks.length)lines.push(simple28(risks,z,r));
 if(z.lots.some(l=>l.code==='Fe'))lines.push('Для железа взят типовой анализ. Сверьте сертификат.');
 if(z.grade==='АМг5'||z.grade==='АМг6')lines.push('Содержание бериллия проверяйте отдельно.');
 if(all.some(a=>a.error))lines.push('Часть вариантов недоступна. Нажмите на них для пояснения.');
 if(!r.fixed&&all.length>1&&!all.some(a=>a.error)){
   const g=all.map(a=>a.r.gross),d=Math.max(...g)-Math.min(...g);
   if(d>1e-6)lines.push('Разница в загрузке между вариантами — '+kg27(d)+'. Для каждого варианта навески подобраны заново.');
 }
 if(r.fixed)lines.push('Навески одинаковы во всех вариантах. Сравнивайте массу расплава и состав.');
 if(!r.fixed&&!z.lots.some(l=>has(l.stock))&&r.plan)lines.push('Запасы не ограничены. Результат показывает потребность в сырье.');
 return lines;
}
function tabs27(z,all,chosen){
 const c=spec(),selected=all.find(a=>a.j===chosen&&!a.error)||all.find(a=>!a.error);
 if(!selected)return null;
 const r=selected.r;
 const head=[['Марка',z.grade],['Основание',c.standard],['Статус',title27(z)],['Этап',plan27()?'До плавки':'Доводка по пробе'],[plan27()?'Заказ, кг':'Расплав до доводки, кг',r.plan?r.requested:r.base],['Загрузка, кг',r.gross],['Потери, кг',r.loss],['Жидкий металл, кг',r.liquid],['Выбранный вариант',selected.name],['Критерий',r.fixed?'Фиксированные навески':goals27[r.goal]],['Шаг весов, кг',r.step||'Без округления'],[r.bound30?'Допустимый избыток, кг':'Допуск, ± кг',r.allowed],['Вместимость, кг',r.cap??'Не задана'],['Процесс',z.guide?(r.secondary?'Справочные значения для чистого сырья. Вторичное сырьё по вводу':condition27):'По вводу'],['Область применения',c.tip],['Ограничения',general27]];
 extraRows30(head,r,chosen);
 if(r.count29!=null)head.push(['Допустимых сочетаний при выбранном угаре',r.count29]);
 const alternative=view27['note29-'+chosen];
 if(alternative){
  const [gap,v]=alternative;
  head.push(['Возможный допуск ±'+fmt(gap)+' кг',kgView28(v.liquid,6)+(v.unit!=null?' · '+unit28(v.unit):'')+' · для сравнения, не применён']);
 }
 if(view27.sets&&!r.bound30){
   head.push(...finance29(view27.sets,chosen,data()));
   for(const x of limits29(data(),chosen,view27.sets))head.push(['Предельная цена · '+x.name,(x.limit<0?'Не окупается':unit28(x.limit))+' при '+kg27(x.qty)+' в отдельном расчёте этой партии с первичным сырьём']);
   for(const msg of insights29(view27.sets,chosen,data()))head.push(['Сопоставление',msg]);
 }
 if((view27.key==='safe'||r.bound30||z.lock?.reserve29)&&guardInput29(data()))for(const [k,v]of Object.entries(data().reserve))if(has(v))head.push(['Запас '+k+', процентных пунктов',n(v)]);
 if(z.ref28)head.push(['Номер плавки',z.ref28]);
 if(r.display28.roundAlert)head.push(['Округление','Уточните шаг весов. После округления возможен выход за пределы задания.']);
 if(r.plan)head.push(['Подбор',z.lock?'Фиксированные навески':recipes28[view27.key]],['Ограничения по массе и составу',r.flags.join(' / ')||'В заданных пределах по выбранным элементам'],['Вторичное сырьё, кг',r.secondary]);
 if(r.unit!=null){
   head.push(['Стоимость сырья, ₽',r.cost]);
   if(has(z.charges))head.push(['Прочие расходы, ₽',r.charges],['Всего, ₽',r.cost+r.charges]);
   head.push([has(z.charges)?'Себестоимость, ₽/кг':'Сырьё на 1 кг расплава, ₽',r.unit]);
 }else if(r.plan)head.push(['Расходы','Для расчёта нужны цены всех используемых партий.']);
 if(selected.before)head.push(['При исходных коэффициентах, кг',selected.before.liquid],['Разница, кг',r.liquid-selected.before.liquid]);
 if(z.grade==='АК12')head.push(['Дополнительные условия',caution27]);
 if(z.guide)head.push(['Метод',method27],['Допущения',detail27]);
 for(const s of advice27(selected,z,all))head.push(['Помощник',s]);
 for(const e of selected.extra)if(e.note)head.push(['Проверка '+e.id,e.note]);
 const weights=[['Вариант','Партия','Запас, кг','До округления, кг','Выход, %','В металл, кг','На листе, кг']],elements=[['Вариант','Элемент','От, %','До, %','Итог от, %','Итог до, %']],raw=[['Вариант','Партия','Элемент','В сырье, %','Усвоение, %']],controls=[['Вариант','Элемент','Предел, %','Верхняя оценка, %','Вывод']],options=[['Вариант','Загрузка, кг','Потери, кг','Расплав, кг','Сырьё, ₽','Проверка','Затраты, ₽/кг']];
 for(const t of all){
   const a=t.r;if(!a){options.push([t.name,'','','','',t.error,'']);continue}
   options.push([t.name,a.gross,a.loss,a.liquid,a.cost??'',status28(t)+(a.exact?'':' · Проверьте оптимальность'),a.unit??'']);
   for(const l of a.used){
     const lot=z.lots[l.i];
     weights.push([t.name,l.name,has(lot.stock)?l.stock:'Без лимита',l.x,l.y*100,l.net,a.display28.rows.find(row=>row.i===l.i)?.shown??0]);
     l.chem.forEach((q,i)=>raw.push([t.name,l.name,a.analysis[i].id,t.v.rows[l.i].chem[i].value,q.rec*100]));
   }
   for(const e of a.analysis)elements.push([t.name,e.id,e.hasLo?e.lo:'',e.hasHi?e.hi:'',e.from,e.to]);
   if(t.rest)elements.push([t.name,t.rest.id+' · оценка','','',t.rest.lo,t.rest.hi]);
   for(const e of t.extra)controls.push([t.name,e.id,e.limit,e.max??'Нет данных',e.risk?'Проверить':'В пределах оценки']);
 }
 for(const e of r.analysis)if(!r.plan)head.push(['Проба '+e.id+', %',e.initial]);
 for(const l of z.lots){
  if(isOff28(l))continue;
  if(l.kind)head.push([l.name,types28(c)[l.kind]+' · по вводу']);
  if(l.code)head.push([l.name,db.get(l.code).doc]);
  if(has(l.price)&&number27.test(l.price.trim()))head.push([l.name+' · ₽/кг',n(l.price)]);
  for(const key of Object.keys(auditRules(c)))if(has(l.trace[key]))head.push([l.name+' · '+key+', %',l.trace[key]]);
 }
 return [{name:'Задание',widths:[32,72],rows:head},{name:'Сценарии',widths:[18,16,15,17,18,32,16],rows:options,heat22:true},{name:'Навески',widths:[17,25,15,17,15,17,15],rows:weights,heat22:true},{name:'Состав',widths:[19,20,13,13,17,17],rows:elements},{name:'Исходные данные',widths:[19,26,14,18,19],rows:raw},{name:'Примеси',widths:[19,14,15,22,23],rows:controls,heat22:true}];
}

function recipeRows28(sets,j){
 const rows=[['Подбор','Угар','Загрузка, кг','Расплав, кг','Вторичное, кг','Сырьё, ₽','Затраты, ₽/кг','Результат']];
 for(const item of sets){
   const t=trial28(item.group,j),r=t?.r;
   rows.push([recipes28[item.key],t?.name||'',r?.gross??'',r?.liquid??'',r?.secondary??'',r?.cost??'',r?.unit??'',r?status28(t)+' · '+r.analysis.slice(0,2).map(e=>e.id+' '+range27(e.from,e.to)+' %').join(' · ')+(edge29(r).length?' · На границе '+edge29(r).join(', '):'')+(r.exact?'':' · Оптимальность не доказана'):t?.error||item.reason||'Заполните параметры']);
 }
 return {name:'Варианты шихты',widths:[22,16,16,16,16,17,16,32],rows,heat22:true};
}

const edge29=r=>r?.analysis.filter(e=>e.hasLo&&e.from-e.lo<1e-6||e.hasHi&&e.hi-e.to<1e-6).map(e=>e.id)||[];
const labels29={cheap:'Минимум затрат',safe:'С запасом',reuse:'Максимум лома',pure:'Без лома · минимум затрат',base:'Без лома · запас до границ'};
const delta29=x=>x?(x.unit<-.000005?'−':'')+unit28(Math.abs(x.unit))+(x.equal?' · '+(x.rub<-.005?'−':'')+rub28(Math.abs(x.rub)):''):'Нет сопоставимой пары';
function insights29(sets,j,z){
 if(!sets)return [];
 const {pure,cheap,safe,reuse,premium,raw}=comparable29(sets,j);
 const sentences=[],preferred=cheap||safe||reuse;
 if(!preferred)return [];
 const edge=edge29(cheap);
 if(cheap&&cheap.unit!=null&&cheap.exact){
  sentences.push('Минимум затрат — '+unit28(cheap.unit)+'. '+(cheap.secondary>.000001?'В шихте '+kg27(cheap.secondary)+' вторичного сырья.':'Лом и возврат не вошли в этот вариант.'));
  if(raw&&raw.unit>.005)sentences.push('При одинаковом критерии на вторичном сырье можно сэкономить '+unit28(raw.unit)+(raw.equal?' или '+rub28(raw.rub)+' за плавку.':'. Масса расплава у вариантов различается.'));
  if(!pure&&cheap.secondary>0)sentences.push('Расчёта из одних первичных материалов при том же критерии нет. Экономия относительно него не определена.');
 }
 if(edge.length){
   sentences.push('Минимальная стоимость достигается у границы по '+edge.join(', ')+'. '+(premium&&premium.unit>.005&&!edge29(safe).length?'Проверьте вариант с запасом. Доплата '+unit28(premium.unit)+'.':'Проверьте допуск и задайте запас по составу.'));
 }else if(!cheap&&safe)sentences.push('Для сравнения затрат нужны цены и допустимый подбор. Сверьте ограничения сырья.');
 if(guardInput29(z)&&safe)sentences.push('В варианте с запасом действуют заданные вами отступы от границ.');
 if(reuse&&cheap&&reuse.secondary>cheap.secondary+1e-6&&reuse.unit!=null&&cheap.unit!=null&&reuse.unit>cheap.unit+.005)
  sentences.push('Дополнительные '+kg27(reuse.secondary-cheap.secondary)+' лома и возврата увеличат затраты на '+unit28(reuse.unit-cheap.unit)+'.');
 if(!sentences.length)sentences.push('Сравните количество лома и запас по составу. Для сопоставления стоимости укажите цены.');
 return sentences;
}
function finance29(sets,j,z){
 const c=comparable29(sets,j);
 const lines=[];
 if(c.pure?.unit!=null)lines.push(['Без лома · минимум затрат',unit28(c.pure.unit)]);
 if(c.base?.unit!=null)lines.push(['Без лома · запас до границ',unit28(c.base.unit)]);
 if(c.raw)lines.push(['Экономия от лома и возврата',delta29(c.raw)]);
 if(c.purpose)lines.push(['Эффект смены критерия без лома',delta29(c.purpose)]);
 if(c.premium)lines.push(['Доплата за запас к минимуму',delta29(c.premium)]);
 if(c.secondary)lines.push(['Доплата за максимум лома',delta29(c.secondary)]);
 return lines;
}
function cards29(z,j,sets,view){
 const elem=key=>sets.find(a=>a.key===key);
 const trial=k=>trial28(elem(k)?.group,j);
 const selected=view.key==='main'?(z.goal==='margin'&&!guardInput29(z)?'safe':z.goal==='cost'?'cheap':z.goal==='recycle'?'reuse':''):view.key;
 const titles={...labels29};
 if(!z.lots.some(l=>l.kind==='scrap'&&!isOff28(l)))titles.reuse='Макс. возврата';
 else if(z.lots.some(l=>l.kind==='return'&&!isOff28(l)))titles.reuse='Лом и возврат';
 const orders=['cheap','safe','reuse'];
 const card=k=>{
  const t=trial(k),r=t?.r,used=k===selected;
  const state=!r?'Нет подбора':r.unit==null?'Без цены':unit28(r.unit);
  let mark='';
  if(r){
   const e=edge29(r);
   mark=(e.length?'<small class="nearLimit29">На границе допуска · '+esc(e.join(', '))+'</small>':'')+(!r.exact?'<small>Оптимальность не подтверждена</small>':'');
  }
  const action=r?'take:'+k:k==='cheap'&&z.lots.some(l=>!isOff28(l)&&!has(l.price))?'prices28':k==='safe'?'guardJump29':k==='reuse'?'prices28':'editParams';
  const head=r&&used?'Выбрано':r?'Навески':k==='cheap'?'Проверить':k==='reuse'?'К партиям':'Запас';
  return '<button class="pick29" type="button" data-act26="'+action+'" aria-pressed="'+used+'"><span>'+esc(titles[k])+'</span><b>'+esc(state)+'</b>'+
   (r?'<small>Лом и возврат<br>'+esc(kg27(r.secondary))+'</small><small>Загрузка<br>'+esc(kg27(r.gross))+'</small>'+
     '<small class="ranges29">'+r.analysis.slice(0,2).map(e=>esc(e.id+' '+range27(e.from,e.to)+' %')).join('<br>')+'</small>'+mark:'')+
   '<u>'+head+'</u></button>';
 };
 const issues=orders.map(k=>{
   const t=trial(k),r=t?.r;
   if(r)return '';
   return hints27(titles[k]+' — '+(t?.error||elem(k)?.reason||'уточните параметры.'));
 }).join('');
 const finance=finance29(sets,j,z),c=comparable29(sets,j);
 const limits=limits29(z,j,sets);
 const explain=limits.map(o=>{
  const better=o.limit>=o.price;
  return '<div class="bid29"><b>'+esc(o.name)+'</b>'+line('В расчёте',kg27(o.qty))+line('Ваша цена',unit28(o.price))+line('Предельная цена',o.limit<0?'Не окупается':unit28(o.limit))+
   hints27(o.limit<0?'Даже при нулевой цене затраты выше.':Math.abs(o.limit-o.price)<.005?'У точки равных затрат.':(better?'Ниже':'Выше')+' порога на '+unit28(Math.abs(o.limit-o.price))+'.')+'</div>';
 }).join('');
 const cost=finance.map(f=>line(...f)).join('');
 const opts=['base','pure'].filter(k=>trial(k)?.r).map(k=>action28('take:'+k,labels29[k])).join('');
 const other=orders.map(k=>trial(k)?.r).filter(Boolean);
 const same=other.length>1&&other.some((a,i)=>other.slice(i+1).some(b=>a.used.length===b.used.length&&a.used.every((x,n)=>x.i===b.used[n].i&&Math.abs(x.x-b.used[n].x)<1e-7)));
 const market=z.lots.some(l=>other28(l)&&!isOff28(l));
 const heading=guardInput29(z)?'Отступы в п. п. · '+targets(z).filter(e=>has(z.reserve[e.id])).map(e=>e.id+' '+z.reserve[e.id]).join(', '):'Запас — наибольший относительный отступ от границ';
 return '<div class="block26 altBox28 compare29">'+fold27('mixCompare28','Варианты шихты',
   hints27((trial28(view,j)?.name||'Выбранный угар')+' · '+heading)+
   hints27(has(z.charges)?'Цены за килограмм расплава включают указанные прочие затраты.':'Показана только стоимость сырья на килограмм расплава.')+'<div class="picks29">'+orders.map(card).join('')+'</div>'+issues+
   (same?hints27('Часть вариантов даёт одинаковые навески.'):'')+
   '<div class="links29">'+action28('guardJump29','Задать запас')+action28('prices28','Изменить цены и партии')+'</div>'+
   (cost?'<div class="cash29"><h3>Из чего складывается разница</h3>'+cost+hints27('Лом сравниваем с первичным сырьём при минимуме затрат в обоих случаях. Влияние выбора цели считаем отдельно. Разницу за плавку показываем при равной массе расплава.')+'</div>':'')+
   (opts?'<div class="links29">'+opts+'</div>':'')+
   (market?fold27('bids29','Предельная цена лома и возврата',explain+hints27('Оцениваем каждую партию отдельно при её максимальной допустимой массе с первичным сырьём. Порог — цена равных затрат на килограмм с подбором без лома по минимуму стоимости. Оставшиеся материалы и их цены в этом сравнении зафиксированы. Для другого количества пересчитайте порог.')+
   (limits.length<z.lots.filter(l=>other28(l)&&!isOff28(l)).length?hints27('Для части партий пока нет сопоставимой пары расчётов. Сверьте цены, запас, шаг и допуск. Пустое значение не означает нулевую цену.'):'')+
   (!c.pure?hints27('Сначала нужен допустимый вариант из первичного сырья.'):'') ,true):'')+
   (view.key!=='main'?action28('take:main','Вернуться к исходному критерию'):''),
   view.expand||view.key!=='main'||market||z.lots.some(l=>has(l.price)))+'</div>';
}

function simple28(risks,z,r){
 if(!r.plan)return 'Уточните примеси в пробе и присадках. Добавьте нужные элементы в требования.';
 if(risks.length===1){
  const item=risks[0],index=item.path?.split('.')[1],name=z.lots[index]?.name;
  if(name)return 'Проверьте содержание '+genitive28[item.id]+' ('+item.id+') в сертификате партии «'+name+'». '+(item.max==null?'Нет данных для оценки.':'По верхней оценке возможен выход за предел.');
 }
 const items=new Map();
 for(const item of risks){
   const i=item.path?.split('.')[1],name=z.lots[i]?.name||'сырьё';
   if(!items.has(name))items.set(name,[]);
   items.get(name).push(M.names[item.id].toLowerCase()+' ('+item.id+')');
 }
 return 'Проверьте в сертификате сырья следующие примеси. '+[...items.entries()].map(([k,a])=>'«'+k+'» — '+a.join(', ')+'.').join(' ')+' Превышение пока не подтверждено.';
}
const rub28=x=>fmt(x,2)+' ₽';
const unit28=x=>fmt(x,2)+' ₽/кг';
const kgView28=(x,d=3)=>fmt27(x,d)+' кг';
function massLabel28(r){
 if(r.bound30)return kgView28(r.liquid,6);
 const diff=r.liquid-r.requested;
 return kgView28(r.liquid,r.plan&&Math.abs(diff)>1e-7&&Math.abs(diff)<.001?6:3);
}
const smallGap28=r=>r.plan&&Math.abs(r.requested-r.liquid)<.001&&r.flags.length===1&&/^(Недобор|Избыток)/.test(r.flags[0]);
function status28(t){
 if(!t?.r)return 'Нет подбора';
 if(t.r.flags.length)return t.r.flags.join(' · ');
 if(t.extra.some(e=>e.risk))return 'Уточните примеси';
 return t.r.fixed?'В пределах задания':'Баланс найден';
}
function deviation29(r){
 if(r.bound30&&!r.fixed)return line('Сверх заказа',r.bound30.delta>0?massDiff30(r.bound30.delta):'Точная масса по расчёту');
 if(!r.plan||r.fixed||!r.step||!r.allowed)return '';
 const d=r.liquid-r.requested,dx=Math.abs(d);
 if(dx<1e-10)return line('По отношению к заказу','Точная масса по расчёту');
 const gap=dx<1e-6?'менее 1 мг':dx<.001?fmt(dx*1e6,3)+' мг':dx<1?fmt(dx*1000,3)+' г':kgView28(dx,6);
 return line((d<0?'Ниже':'Выше')+' заказа на',gap+' · в допуске');
}
function weights28(z,t){
 const {r}=t,D=r.display28;
 const money=r.cost==null?(r.plan?action28('prices28','Указать цены для расчёта стоимости'):''):
 line(r.plan?'Стоимость сырья':'Стоимость присадок',rub28(r.cost))+
 (r.plan&&has(z.charges)?line('Прочие затраты',rub28(r.charges))+line('Всего за плавку',rub28(r.cost+r.charges)):'')+
 (!r.step&&!r.fixed&&D.rows.some(a=>Math.abs(a.shown-a.x)>1e-9)?hints27('Стоимость рассчитана до округления навесок.'):'')+
 (r.plan?'<div class="unit28">'+line(has(z.charges)?'Себестоимость по введённым затратам':'Сырьё на 1 кг расплава',unit28(r.unit))+'</div>':'');
 const composition='<div class="readout28">'+r.analysis.slice(0,3).map(e=>'<span'+(offChem28(e)?' class="risky28"':'')+'>'+esc(e.id+' '+range27(e.from,e.to)+' %')+'</span>').join('')+
 (r.analysis.length>3||t.extra.some(e=>e.risk)?at28('composition28',r.analysis.length>3?'Весь состав и примеси':'Проверить примеси'):'')+'</div>';
 const actions=(r.plan?(r.fixed?btn('unlock28','Вернуться к подбору','small26'):btn('hold28','Зафиксировать навески','small26')):'')+btn('ticket28','Лист навесок','small26');
 return '<div class="block26 list28"><div class="side28"><h3>Навески</h3><small>'+(r.fixed?'Зафиксированы':r.step?'Шаг '+fmt(r.step)+' кг':'Расчётные')+'</small></div>'+
 (D.rows.length?D.rows.map(a=>line(a.name,kgView28(a.shown,D.d))).join(''):hints27('Доводка по выбранным элементам не требуется.'))+
 (r.plan?'':line('До доводки',kg27(r.base)))+
 '<div class="total28">'+line('Всего ввести',kgView28(D.total,D.d))+'</div>'+line('Потери',kg27(r.loss))+deviation29(r)+composition+
 (D.roundAlert?warn('После округления возможен выход за пределы задания. Уточните шаг весов и проверьте баланс по фактическим навескам.','warn26'):'')+
 (D.under?warn('На текущем экране не хватает точности для одной из навесок. Укажите подходящий шаг весов.','warn26'):'')+
 (!r.step&&!r.fixed&&D.d===6?hints27('Показана повышенная точность из-за малой массы или близости к границе. Укажите шаг весов.'):'')+
 (r.flags.length?(smallGap28(r)?hints27(r.flags[0]+'. Разница меньше грамма. Проверьте допуск по массе.'):warn(r.flags.join(' · '),'warn26')):'')+money+
 '<div class="buttons26">'+actions+'</div></div>';
}
function scenarios28(z,items,t){
 const nearOnly=items.every(a=>a.error)&&items.some(a=>a.near?.options?.length);
 const header=z.lock?'Расплав при тех же навесках':nearOnly?'Возможная масса расплава':'Загрузка при разном угаре';
 if(items.length<=1)return z.lock?'<div class="block26">'+hints27('Указан один набор коэффициентов. Для другого прогноза измените угар или усвоение, навески сохранятся.')+action28('editLots','К коэффициентам')+'</div>':'';
 return '<div class="scenarios27"><h3>'+header+'</h3><div class="grid27">'+items.map(a=>{
 const nearest=a.near?.options?.[0];
 const value=a.r?(z.lock?massLabel28(a.r):kgView28(a.r.gross)):nearest?(Math.abs(nearest.delta)<.000001?'Отклонение < 1 мг':fmt(nearest.liquid,6)+' кг'):'Уточнить';
 const sub=a.r?(z.lock?(Math.abs(a.r.liquid-a.r.requested)<.0000001?'По заказу':(a.r.liquid>a.r.requested?'+':'')+fmt(a.r.liquid-a.r.requested,6)+' кг'):'Потери '+kg27(a.r.loss)):nearest?'С допуском':'Нет подбора';
 return '<button type="button" data-act26="case'+a.j+'" aria-pressed="'+(a===t)+'" class="'+(a.r?.flags?.length&&!smallGap28(a.r)?'alert28':'')+'"><span>'+a.name+'</span><b>'+esc(value)+'</b><small>'+esc(sub)+'</small></button>';
 }).join('')+'</div>'+compare27(z,items)+'</div>';
}
function options28(z,view,j){
 if(!plan27()||z.lock)return '';
 const hasMix=z.lots.some(l=>other28(l)&&!isOff28(l));
 const ready=z.lots.some(l=>has(l.price));
 if(!hasMix&&!ready&&view.key==='main'&&!view.expand)return '<div class="block26 starter28">'+action28('mix28','Сравнить варианты шихты','Первичное сырьё, лом и затраты')+'</div>';
 const rows=view.sets??=compareSets28(z,j,view);
 return cards29(z,j,rows,view);
}
function show27(keep=false){
 const source=data(),box=$('nfAnswer26'),{issues,trials,z,key}=view27;
 const memo=keep?new Map([...box.querySelectorAll('details[id]')].map(e=>[e.id,e.open])):null;
 if(issues.length){activeResult=null;box.innerHTML=missing27(issues);return}
 const t=trial28(view27,idx27)||trials[0],r=t.r;
 const all=scenarios28(z,trials,t);
 const variant=key==='main'?'':recipes28[key]+' · ';
 const name=variant+(z.lock?.cover30?'Контроль без недобора · ':'')+(z.lock?'Фиксированные навески · ':'')+t.name;
 const options=options28(source,view27,t.j),scale=costOptions29(z,t),proposal=proposal30(source,view27,t);
 activeResult=t.error?null:tabs27(z,trials,t.j);
 if(activeResult&&view27.sets&&source.lots.some(l=>other28(l)||has(l.price)))activeResult.push(recipeRows28(view27.sets,t.j));
 const header=r?'<div class="aside26 hero28"><div class="side28"><b>'+esc(z.grade)+'</b><small>'+esc(name)+'</small></div><div class="number26">'+esc(massLabel28(r))+'</div><p>Расплав · '+esc(title27(z))+'</p></div>':'';
 if(!r){
   box.innerHTML=proposal+all+scale+(t.near?.options?.length||key==='cover'&&proposal?'':warn(t.error,'warn26'))+'<div class="buttons26">'+btn('editLots','Проверить сырьё')+btn('editParams','Проверить ограничения')+(z.lock?btn('unlock28','Вернуться к подбору'):'')+'</div>'+options;
 }else{
   const advice=[...(view27.sets&&key!=='cover'?insights29(view27.sets,t.j,source):[]),...advice27(t,z,trials)];
   const guide='<div class="explain27"><b>Помощник металлурга</b>'+advice.map(x=>'<p>'+esc(x)+'</p>').join('')+(advice.length?'':hints27('Состав в заданных пределах. Сверьте расчёт с пробой и условиями плавки.'))+(t.extra.some(e=>e.risk)?at28('checks27','Что проверить в сырье'):'')+'</div>';
   box.innerHTML=header+(key==='cover'?proposal:'')+weights28(z,t)+before28(t)+(key==='cover'?'':proposal)+scale+all+options+guide+summary27(t,z);
 }
 if(memo)for(const e of box.querySelectorAll('details[id]'))if(memo.has(e.id))e.open=memo.get(e.id);
}

let ticket28=false;
function printTicket28(){
 ticket28=true;
 try{makeTicket28();window.print()}catch(e){ticket28=false;document.body.classList.remove('ticket28','paper26');throw e}
}
function makeTicket28(){
 const t=active28();if(!t?.r)return;
 const z=view27.z,r=t.r,D=r.display28,out=$('print');
 const both=(l,b)=>'<div><span>'+esc(l)+'</span><strong>'+esc(b)+'</strong></div>';
 const labels=t.extra.filter(a=>a.risk).map(a=>a.id);
 const title=z.lock?'Фиксированные навески':r.plan?view27.key==='main'?goals27[r.goal]:recipes28[view27.key]:'Доводка по пробе';
 const health=r.flags.filter(s=>!s.endsWith(' за пределами задания'));
 const outside=r.analysis.filter(offChem28).map(s=>s.id);
 if(outside.length)health.push(outside.join(', ')+' за пределами задания');
 if(labels.length)health.push('Проверить примеси · '+labels.join(', '));
 if(D.roundAlert)health.push("После округления возможен выход за пределы задания. Уточните шаг весов.");
 if(D.under)health.push('Не хватает точности для показа навески. Уточните шаг и запас.');
 const chem=r.analysis.map(s=>'<div><b>'+esc(s.id)+'</b> '+esc(range27(s.from,s.to))+' % <span>('+esc(tag27(s))+' %)</span></div>').join('');
 const rows=D.rows.map((a,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(a.name)+'</td><td>'+esc(fmt(a.shown,D.d))+'</td><td> </td><td> </td></tr>').join('');
 out.innerHTML='<article class="slip28 '+(D.rows.length>7||r.analysis.length>9?'tight28'+(D.rows.length>=9&&D.rows.filter(a=>a.name.length>=40).length>5?' wide28':''):'')+'"><header><p>УралИндуктор · '+esc(new Date().toLocaleDateString('ru-RU'))+'</p><h1>Лист навесок · '+esc(z.grade)+'</h1><p>'+esc(title)+' · '+esc(t.name)+' · '+esc(title27(z))+'</p></header>'+
 '<div class="ident28">Плавка № '+esc(z.ref28||'________________')+'　　 Печь __________　　 Смена __________</div>'+
 '<div class="totals28">'+both(r.plan?'Заказ':'Расплав до',kg27(r.plan?r.requested:r.base))+both('Ввести',kgView28(D.total,D.d))+both('Потери',kg27(r.loss))+both('Прогноз',massLabel28(r))+'</div>'+
 '<table><thead><tr><th>№</th><th>Материал / партия</th><th>По расчёту, кг</th><th>Факт, кг</th><th>Отметка</th></tr></thead><tbody>'+
 (rows||'<tr><td colspan="5">Доводка по выбранным элементам не требуется.</td></tr>')+
 '<tr><td> </td><td><b>Всего</b></td><td><b>'+esc(fmt(D.total,D.d))+'</b></td><td> </td><td> </td></tr></tbody></table>'+
 '<p>Шаг весов · '+esc(r.step?kgView28(r.step,6):'не задан')+'　 '+(r.plan?(r.bound30?'Без недобора · '+esc(limitText30(r.bound30)):'Допуск · ±'+fmt(r.allowed)+' кг'):'')+'　 '+esc(spec().standard)+'</p>'+
 '<h2>Прогноз состава <small>в скобках указано задание</small></h2><div class="chemSlip28">'+chem+'</div>'+
 '<div class="noticeSlip28"><b>'+esc(health.length?health.join(' / '):'Проверены выбранные пределы состава')+'</b>'+
 '<p>Предварительный расчёт. '+(r.step||r.fixed?'':'Прогноз рассчитан до округления навесок. ')+'До работы сверьте навески, фактический состав сырья, вместимость и технологическую карту. Номера строк не задают порядок загрузки. Требуется согласование технолога.</p></div>'+
 '<div class="ident28">Технолог ___________________　　　 Плавильщик ___________________</div></article>';
 out.hidden=false;document.body.classList.add('paper26','ticket28');
}

function jumpResult28(){
 const d=$('nfAnswer26');d.focus({preventScroll:true});
 if(innerWidth<=850||d.getBoundingClientRect().top<0||d.getBoundingClientRect().top>innerHeight*.55)d.scrollIntoView({block:'start'});
}
function launch28(key='main',expand=false,preferred=data().choice,maintain=false){
 try{
   const z=data(),group=run28(z,plan27(),key);
   z.strategy=group.key;view27=group;group.expand=expand;
   const run=nf.querySelector('[data-act26="run"]');if(run&&plan27()&&!z.lock)run.textContent=group.key!=='main'?'Рассчитать · '+recipes28[group.key]:z.lots.some(other28)||!z.guide?'Подобрать шихту':'Рассчитать по справочным данным';
   sync28('tol',z);
   idx27=choice28(group,preferred);z.choice=idx27;
   baseline28(z,group,idx27);
   show27(maintain);
 if(activeResult)document.dispatchEvent(new Event('charge:calculated'));
   if(expand&&$('mixCompare28')){$('mixCompare28').open=true;($('nfAnswer26').querySelector('.offer30:not(.failed30)')||$('mixCompare28')).scrollIntoView({block:'start'})}
   else jumpResult28();
 }catch(err){report27(err.message||'Проверьте введённые данные.');jumpResult28()}
}
function active28(){
 return view27&&trial28(view27,idx27);
}
function keep28(z,open,manual=false){
 const t=active28();
 if(!manual&&!t?.r)return;
 if(!manual&&t.r.display28.under){report27('Уточните точность и доступные запасы.');return}
 const weights=z.lots.map((l,i)=>manual?(isOff28(l)?'0':''):dec(t.r.display28.rows.find(a=>a.i===i)?.shown||0));
 z.lock={weights,cover30:!manual&&view27?.key==='cover',reserve29:!manual&&view27?.key==='safe'&&guardInput29(z)};z.choice=manual?1:t.j;z.strategy='main';
 render(open);
 if(manual){go27('hold28-0');return}
 launch28('main',false,z.choice);
}
function change28(k,z,open){
 if(k==='hold28'||k==='manual28')return keep28(z,open,k==='manual28');
 if(k==='unlock28'){const ret=z.lock?.cover30?'cover':'main';z.lock=null;z.strategy=ret;render(open);launch28(ret);return}
 if(k==='prices28'){
   $('supply28').open=true;$('supply28').scrollIntoView({block:'start'});return;
 }
 if(k==='scrap28'||k==='own28'){
  if(z.lock||z.lots.length>=12)return;
  z.lots.push(raw28(z,k==='scrap28'?'scrap':'return'));
  z.strategy='main';render([...open,'supply28']);go27('stock28-'+(z.lots.length-1));return;
 }
 if(k==='base28')return launch28('base');
 if(k==='mix28'){
   if(view27?.trials?.length){view27.expand=true;show27(true);if($('mixCompare28')){$('mixCompare28').open=true;($('nfAnswer26').querySelector('.offer30:not(.failed30)')||$('mixCompare28')).scrollIntoView({block:'start'})}return}
   return launch28(issues27(z,true).length&&z.lots.some(other28)?'base':'main',true);
 }
 if(k.startsWith('take:'))return launch28(k.slice(5),false,idx27);
 if(k.startsWith('tol:')){z.tol=dec(+k.slice(4));const key=view27?.key||'main';render(open);launch28(key,false,idx27);return}
 if(k.startsWith('step:')){
   const now=!!view27&&!!view27.trials.length,previous=view27?.key||'main';
   z.step=k.slice(5);render(open);
   if(now)launch28(previous,false,idx27);return;
 }
 if(k==='ticket28'&&active28()?.r)printTicket28();
}
function update28(e){
 const el=e.target,z=data(),ix=el.dataset.weight28,echo=el.dataset.echo28;
 if(ix!==undefined&&z.lock){
   z.lock.weights[+ix]=el.value;delete z.lock.initial;$('total28').textContent=holdTotal28(z);
   serial27++;hint();return true;
 }
 if(echo){
   const [,i,k]=echo.split('.');
   z.lots[i][k]=el.value;$(pathId(echo)).value=el.value;serial27++;hint();return true;
 }
 return false;
}
function sync28(k,z){
 if(k==='step'||k==='tol'||k==='over30'){
  const p=$('stepHint28');if(p)p.innerHTML=stepHint28(z);
  for(const el of nf.querySelectorAll('[data-act26^="step:"]')){
   const a=el.dataset.act26.slice(5);
   el.setAttribute('aria-pressed',String(a?!!z.step&&n(z.step)===n(a):!z.step));
  }
 }
 if(!k?.startsWith('lots.'))return;
 const [,i,field]=k.split('.');
 if($(field+'28-'+i)&&['stock','price'].includes(field))$(field+'28-'+i).value=z.lots[i][field];
 if(field==='name'&&$('namePrice28-'+i))$('namePrice28-'+i).textContent=z.lots[i].name||'Своя партия';
}

function download(blob,ext){
 const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='Цветные сплавы'+(data().grade?' — '+data().grade:'')+'.'+ext;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
}
function prepare26(){
 if(color&&ticket28)return makeTicket28();
 if(!color)return;
 const out=$('print');
 out.innerHTML='<h1>Цветные сплавы · '+esc(data().grade)+'</h1>'+(activeResult||[{name:'Расчёт не выполнен',rows:[['Заполните поля и выполните расчёт перед печатью.']]}]).map(t=>'<h2>'+t.name+'</h2><table>'+t.rows.map((row,i)=>(i===0&&t.name!=='Задание'?'<thead>':'')+'<tr>'+row.map(x=>(typeof x==='number'?'<td class="num26">':'<td>')+esc(typeof x==='number'?fmt(x):x)+'</td>').join('')+'</tr>'+(i===0&&t.name!=='Задание'?'</thead>':'')).join('')+'</table>').join('');
 out.hidden=false;document.body.classList.add('paper26');
}
function printResult(){prepare26();window.print()}
window.addEventListener('beforeprint',prepare26);
window.addEventListener('afterprint',()=>{ticket28=false;document.body.classList.remove('ticket28');if(document.body.classList.contains('paper26')){document.body.classList.remove('paper26');$('print').innerHTML=''}});
const open27=()=>Array.from(nf.querySelectorAll('details[open]')).map(d=>d.id);
const hasData=z=>z.grade||z.mass||z.lots.some(l=>!unused27(l))||z.step||z.cap;
const report27=t=>{view27=null;activeResult=null;$('nfAnswer26').innerHTML=warn(t,'warn26')};
function go27(k){
 const el=$(k)||$(pathId(k));if(!el)return;
 for(let p=el;p&&p!==nf;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
 el.scrollIntoView({block:'center'});el.focus({preventScroll:true});
}
function read27(u){
 const legacy=u.kind==='nf26';
 if((!legacy&&!['nf27','nf28','nf29','nf30'].includes(u.kind))||!['plan','trim'].includes(u.mode))throw Error();
 const ids=Object.keys(M.names),chem=ids.concat(ids.map(x=>'r'+x));
 const dict=(v,keys)=>{if(!v||Array.isArray(v)||typeof v!=='object'||Object.keys(v).some(k=>!keys.includes(k)))throw Error()};
 const str=(v,len=24)=>{if(typeof v!=='string'||v.length>len||/[\x00-\x1f]/.test(v))throw Error()};
 function map(v,keys){dict(v,keys);Object.values(v).forEach(x=>str(x));return v}
 function check(z,key){
   dict(z,Object.keys(blank()));
   z={...blank(key==='plan'),...z};if(legacy)z.guide=false;
   for(const k of ['grade','mass','step','cap','goal','tol','over30','charges','ref28','strategy'])str(z[k]);
   if(!Object.hasOwn(recipes28,z.strategy)||![0,1,2].includes(z.choice))throw Error();
   if(z.grade&&!alloys.has(z.grade)||typeof z.guide!=='boolean'||!Object.hasOwn(goals27,z.goal)||key==='trim'&&(z.guide||z.goal==='margin')||!Array.isArray(z.lots)||z.lots.length<1||z.lots.length>12)throw Error();
   if(z.lock!==null){dict(z.lock,['weights','initial','reserve29','cover30']);if(z.lock.cover30!==undefined&&typeof z.lock.cover30!=='boolean')throw Error();if(z.lock.reserve29!==undefined&&typeof z.lock.reserve29!=='boolean')throw Error();if(!z.grade||key!=='plan'||!Array.isArray(z.lock.weights)||z.lock.weights.length!==z.lots.length)throw Error();z.lock.weights.forEach(x=>str(x));if(z.lock.initial!==undefined){if(!Array.isArray(z.lock.initial)||z.lock.initial.length!==z.lots.length)throw Error();z.lock.initial.forEach(m=>map(m,[...ids,'yield']))}}
   const targetIds=alloys.get(z.grade)?.limits.map(e=>e.id)||[];
   map(z.samples,ids);map(z.reserve,ids);dict(z.edit,targetIds);dict(z.extra,ids.filter(id=>!targetIds.includes(id)));
   if(targetIds.length+Object.keys(z.extra).length>14)throw Error();
   for(const v of [...Object.values(z.edit),...Object.values(z.extra)])map(v,['lo','hi']);
   for(const l of z.lots){
    dict(l,Object.keys(emptyLot()));if(legacy){l.code='';l.trace={}}
    if(!['nf28','nf29','nf30'].includes(u.kind))l.kind='';if(!['','scrap','return'].includes(l.kind)||l.kind&&(l.code||key!=='plan'))throw Error();
    for(const k of ['stock','yield','price','code'])str(l[k]);str(l.name,60);
    if(l.code&&!db.has(l.code))throw Error();
    map(l.chem,chem);map(l.trace,ids);
   }
   return z;
 }
 dict(u.stages,['plan','trim']);
 const book={plan:check(u.stages.plan,'plan'),trim:check(u.stages.trim,'trim')};
 const history={plan:{},trim:{}};
 if(u.stash&&!legacy){
   dict(u.stash,['plan','trim']);
   for(const k of ['plan','trim']){
    dict(u.stash[k],[...alloys.keys()]);
    for(const [name,v]of Object.entries(u.stash[k])){
      if(v.grade!==name||book[k].grade===name)throw Error();history[k][name]=check(v,k)
    }
   }
 }
 return {book,history,mode:u.mode};
}
async function importFile(e){
 const serial=serial27;
 try{
  const f=e.target.files[0];if(!f)return;
  if(f.size>3000000)throw Error();
  const v=read27(JSON.parse(await f.text()));
  if(serial!==serial27)return;
  if((hasData(saved.plan)||hasData(saved.trim)||Object.keys(stash.plan).length||Object.keys(stash.trim).length)&&!confirm('Заменить данные всех марок и обоих этапов содержимым проекта?'))return;
  saved=v.book;stash=v.history;mode=v.mode;notice27='Проект открыт. Проверьте данные и повторите расчёт.';render();
 }catch{report27('Проверьте файл. Нужен сохранённый проект цветных сплавов редакций 26–30.')}
}
function update27(e){
 if(e.target.dataset.mirror29)return redirect29(e.target);
 if(e.target.id==='paste28'){$('review28').innerHTML='';return}
 if(update28(e))return;
 const node=e.target,z=data();const k=node.dataset.path26;
 if(!k&&node.dataset.burn27===undefined)return;
 serial27++;
 if(!k){
  const i=+node.dataset.burn27,x=node.value.trim();
  const ok=!x||number27.test(x)&&n(x)>=0&&n(x)<=99.999;
  z.lots[i].yield=!ok?'!'+x:x?dec(100-n(x)):'';
  $(pathId('lots.'+i+'.yield')).value=ok?z.lots[i].yield:'';
  if(!ok){mirror29(node,z,k);report27('Угар должен быть от 0 до 99,999 %.');return}
 }else{
  const a=k.split('.'),last=a.pop();let obj=z;
  for(const id of a){if(!obj[id])obj[id]={};obj=obj[id]}
  obj[last]=node.value;sync28(k,z);
  if(k.startsWith('edit.')||k.startsWith('extra.'))$('limits26').innerHTML=summary();
  if(k.endsWith('.yield')){
   const y=node.value.trim(),i=+a[1];$('burn27-'+i).value=number27.test(y)&&n(y)<=100?dec(100-n(y)):'';

  }
  if(k.endsWith('.name'))$('mixNames27')&&($('mixNames27').textContent=z.lots.map(l=>l.name||'Своя партия').join(' + '));
 }
 mirror29(node,z,k);
 const slot=k?k.split('.')[1]:node.dataset.burn27;
 if(!k||k.startsWith('lots.')){
  const l=z.lots[slot],b=db.get(l.code);
  if(b){
   for(const {id} of targets()){
    const rec=$(pathId('lots.'+slot+'.chem.r'+id));
    if(rec&&!has(l.chem['r'+id]))rec.placeholder=has(l.yield)&&z.guide&&!b.master&&has(rate(z,l,id,.5))&&rate(z,l,id,0)===rate(z,l,id,1)?'По выходу':auto27(rate(z,l,id,.5));
   }
   for(const id of Object.keys(auditRules(spec()))){
    const x=$(pathId('lots.'+slot+'.trace.'+id));
    if(x)x.placeholder=changed27(z,l)?'По вводу':refContent(b,id)||'Нет данных';
   }
  }
 }
 hint();
}
nf.addEventListener('input',update27);
nf.addEventListener('change',e=>{
 const k=e.target.id,v=e.target.value,z=data(),open=open27();
 if(k==='nfGrade26')return pick(v);
 if(k==='goal26'){z.goal=v;z.strategy='main'}
 else if(k==='proc27')z.guide=v==='guide';
 else if(k.startsWith('lot27-')){
   const i=+k.slice(6),l=z.lots[i];
   if(!unused27(l)&&!confirm('Заменить эту партию и очистить её анализ, коэффициенты, цену и запас?')){e.target.value=l.kind?'@'+l.kind:l.code;return}
   z.lots[i]=makeLot(v,z);z.strategy='main';
 }else return;
 notice27='';render(open);
});
nf.addEventListener('click',e=>{
 const q=e.target.closest('[data-jump27]');if(q)return go27(q.dataset.jump27);
 const b=e.target.closest('[data-act26]');if(!b)return;
 const k=b.dataset.act26,z=data(),open=open27(),plan=plan27();
 const focusAnswer=()=>{const d=$('nfAnswer26');d.focus({preventScroll:true});if(innerWidth<=850||d.getBoundingClientRect().top<0||d.getBoundingClientRect().top>innerHeight*.55)d.scrollIntoView({block:'start'})};
 if(tools29(k,z,open))return;
 if(!plan&&k.startsWith('carry28:'))return carry28(+k.split(':')[1],z,open);
 if(k==='look28'||k==='applyLab28')return applyLab28(k,z);
 if(['run','run2'].includes(k)){
   launch28(z.strategy,false,z.choice,!!view27);return;
 }
 if(k.startsWith('case')&&view27){idx27=+k.slice(-1);z.choice=idx27;show27(true);const el=nf.querySelector('[data-act26="'+k+'"]');if(el)el.focus({preventScroll:true});return}
 if(['hold28','manual28','unlock28','prices28','scrap28','own28','base28','mix28','ticket28'].includes(k)||/^(step|take|tol):/.test(k))return change28(k,z,open);
 if(k==='export')return download(new Blob([JSON.stringify({kind:'nf30',mode,stages:saved,stash})],{type:'application/json'}),'json');
 if(k==='import'){$('nfLoad26').value='';return $('nfLoad26').click()}
 if(k==='xlsx'&&activeResult)return download(window.meltWorkbook(activeResult),'xlsx');
 if(k==='print'&&activeResult)return printResult();
 if(k==='pro'||k==='editLots'||k==='editParams'){
   if(k==='pro'){pro27=!pro27;for(const name of ['mode27','raw27'])$(name).open=pro27;b.textContent=pro27?'Свернуть параметры':'Параметры';if(!pro27)return}
   const dest=k==='editLots'?'raw27':'mode27';$(dest).open=true;$(dest).scrollIntoView({block:'start'});return;
 }
 notice27='';
 if(k==='plan'||k==='trim'){if(k===mode)return;mode=k;render();return}
 if(k==='sample'){
  const old=saved.trim;
  if((old.grade===z.grade&&hasData(old)||Object.hasOwn(stash.trim,z.grade))&&!confirm('Заменить прежнюю пробу этой марки? Введите массу и фактический анализ заново.'))return;
  if(old.grade&&old.grade!==z.grade)stash.trim[old.grade]=old;
  delete stash.trim[z.grade];saved.trim={...blank(false),grade:z.grade,edit:structuredClone(z.edit),extra:structuredClone(z.extra),step:z.step,cap:z.cap,ref28:z.ref28};
  mode='trim';render();$('switch26').scrollIntoView({block:'start'});return;
 }
 if(k==='clear'){if(hasData(z)&&!confirm('Очистить только текущий расчёт? Другие марки и второй этап сохранятся.'))return;saved[mode]=blank(plan);pro27=false;render();return}
 if(k==='suggest'){if(!confirm('Заменить партии, коэффициенты, анализы, цены и запасы этой марки справочным набором?'))return;assign(z);z.guide=true;z.goal='margin';z.strategy='main'}
 if(k==='restore'){
   if((Object.keys(z.extra).length||Object.keys(z.edit).length)&&!confirm('Вернуть исходные ограничения марки? Дополнительные элементы перестанут участвовать в подборе.'))return;
   z.edit={};z.extra={};z.reserve={};
 }
 if(k==='extra'){
   const id=$('addEl27').value;
   z.extra[id]={lo:'',hi:dec(auditRules(spec())[id]??'')};
   if(!Object.hasOwn(auditRules(spec()),id))z.extra[id].hi='';
   z.lots.forEach(l=>{if(!has(l.chem[id]))l.chem[id]=l.trace[id]||refContent(db.get(l.code),id)});
   render(open);return go27('extra.'+id+'.hi');
 }
 if(k.startsWith('rm:')){delete z.extra[k.slice(3)];delete z.reserve[k.slice(3)]}
 if(k==='add'&&z.lots.length<12){z.strategy='main';z.lots.push(emptyLot());render(open);return go27('lot27-'+(z.lots.length-1))}
 if(k.startsWith('del')&&z.lots.length>1){const i=+k.slice(3);if(!unused27(z.lots[i])&&!confirm('Удалить выбранную партию?'))return;z.lots.splice(i,1);z.strategy='main'}
 if(k.startsWith('reset')){const l=z.lots[+k.slice(5)];if(!confirm('Снять ручные поправки выхода и усвоения по этой партии?'))return;l.yield='';for(const key of Object.keys(l.chem))if(key.startsWith('r'))delete l.chem[key]}
 if(k.startsWith('equal')){
   const i=+k.slice(5),l=z.lots[i],y=rate(z,l,null,.5);
   if(!number27.test(y)||n(y)<=0||n(y)>100){report27('Сначала укажите выход этой партии в процентах.');return}
   if(!confirm('Зафиксировать выход и усвоение выбранных элементов на уровне '+y+' % для всех вариантов этой партии?'))return;
   l.yield=y;for(const a of targets())l.chem['r'+a.id]=y;
 }
 render(open);
});

function section(on){
 color=on;document.body.classList.toggle('color26',color);nf.hidden=!on;
 $('black26').setAttribute('aria-pressed',String(!on));$('color26').setAttribute('aria-pressed',String(on));
 if(on&&!nf.childElementCount)render();
}
$('black26').onclick=()=>section(false);$('color26').onclick=()=>section(true);
$('switch26').hidden=false;
section(location.hash==='#cvetnye');
if(location.hash==='#marki')requestAnimationFrame(find);
})();
