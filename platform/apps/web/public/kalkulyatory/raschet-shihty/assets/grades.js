/* Собственные настройки расчёта. Массовые доли в процентах.
   Условия выбора и дополнительные ограничения отделены от фактических анализов. */
(function(root){
'use strict';
const groups={
  cast:'Литейная сталь',
  steel:'Конструкционная сталь',
  grey:'Серый чугун',
  ductile:'Высокопрочный чугун'
};
const castConditions={'':'Без подстановки S и P',b1:'Основная, группа 1',b2:'Основная, группа 2',b3:'Основная, группа 3',
  a1:'Кислая, группа 1',a2:'Кислая, группа 2',a3:'Кислая, группа 3'};
const walls={thin:'До 50 мм включительно',medium:'Свыше 50 до 100 мм',thick:'Свыше 100 мм'};
const catalog=new Map();
function add(grade,group,standard,main,other={},conditions=null){
  catalog.set(grade,{grade,group,standard,main,other,conditions});
}
const pct=n=>n==null?'':n.toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:3});
const band=(id,lo,hi)=>({id,lo:pct(lo),hi:pct(hi)});
const major=(c0,c1,mn0,mn1,si0,si1)=>[band('C',c0,c1),band('Mn',mn0,mn1),band('Si',si0,si1)];
function cast(grade,from,to){
  add(grade,'cast','ГОСТ 977-88',()=>major(from,to,.45,.90,.20,.52),{},castConditions);
}
cast('20Л',.17,.25);
cast('25Л',.22,.30);
cast('30Л',.27,.35);
cast('35Л',.32,.40);
cast('40Л',.37,.45);
cast('45Л',.42,.50);
function carbon(grade,from,to,mn0,mn1){
  add(grade,'steel','ГОСТ 1050-2013',()=>major(from,to,mn0,mn1,.17,.37),{S:.035,P:.030,Cr:.25,Ni:.30,Cu:.30});
}
carbon('20',.17,.24,.35,.65);
carbon('35',.32,.40,.50,.80);
carbon('45',.42,.50,.50,.80);
add('40Х','steel','ГОСТ 4543-2016',()=>[...major(.36,.44,.50,.80,.17,.37),band('Cr',.80,1.10)],{S:.035,P:.035,Ni:.30,Cu:.30});
function grey(grade,main,sulfur){
  add(grade,'grey','ГОСТ 1412-85',main,{S:sulfur,P:.20});
}
grey('СЧ15',()=>major(3.50,3.70,.50,.80,2.00,2.40),.15);
grey('СЧ20',()=>major(3.30,3.50,.70,1,1.40,2.40),.15);
grey('СЧ25',()=>major(3.20,3.40,.70,1,1.40,2.20),.15);
grey('СЧ30',()=>major(3,3.20,.70,1,1.30,1.90),.12);
function ductile(grade,main,other,conditions=walls){
  add(grade,'ductile','ГОСТ 7293-85',main,{S:.02,P:.10,...other},conditions);
}
ductile('ВЧ40',w=>{
  if(w==='thin')return major(3.30,3.80,.20,.60,1.90,2.90);
  if(w==='medium')return major(3,3.50,.20,.60,1.20,1.70);
  return major(2.70,3.20,.20,.60,.50,1.50);
},{Cr:.10});
ductile('ВЧ50',w=>{
  if(w==='thin')return major(3.20,3.70,.30,.70,1.90,2.90);
  if(w==='medium')return major(3,3.30,.30,.70,2.20,2.60);
  return major(2.70,3.20,.30,.70,.80,1.50);
},{Cr:.15});
ductile('ВЧ60',w=>w==='thin'?major(3.20,3.60,.40,.70,2.40,2.60):major(3,3.30,.40,.70,2.40,2.80),
  {Cr:.15,Cu:.30,Ni:.40},{thin:walls.thin,medium:walls.medium});
// Дополнительные цели расчёта. Интервалы задают только контролируемые элементы.
// Анализ и коэффициенты конкретной партии в эти правила не входят.
const previous26=new Set(catalog.keys());
const family26={
 cast:'Углеродистая литейная сталь', foundry:'Легированная литейная сталь', steel:'Конструкционная сталь',
 carbon:'Сталь обыкновенного качества', alloy:'Легированная конструкционная сталь',
 spring:'Рессорно-пружинная сталь', tool:'Инструментальная сталь',
 inox:'Нержавеющая и жаростойкая сталь',grey:'Серый чугун',ductile:'Высокопрочный чугун'
};
function ref26(name,category,std,checks,extra={},tip=''){
  if(catalog.has(name))throw Error('Повтор марки '+name);
  const main=()=>Object.entries(checks).map(([id,rule])=>typeof rule==='number'?band(id,null,rule):band(id,rule[0],rule[1]));
  add(name,'steel','ГОСТ '+std,main,extra);
  const c=catalog.get(name);
  c.family26=category;
  c.note26=(category==='foundry'?'Для стальных отливок. ':'Для металлопродукции. Для фасонной отливки проверьте литейную марку. ')+tip;
}
const pair26=n=>({S:n,P:n});
const ordinarySi=[.17,.37], stdMn=[.5,.8], castSi=[.2,.4], castMn=[.4,.9];
// Назначение группы и пределов S и P относится к углеродистым отливкам.
cast('15Л',.12,.20);
cast('50Л',.47,.55);
function mold(name,C,Mn,Si,alloy={},extra=pair26(.04)){
  ref26(name,'foundry','977-88',{C,Mn,Si,...alloy},extra,'У этой марки собственные ограничения по сере и фосфору.');
}
mold('110Г13Л',[.9,1.5],[11.5,15],[.3,1],{},{S:.05,P:.12,Cr:1,Ni:1});
mold('40ХЛ',[.35,.45],castMn,castSi,{Cr:[.8,1.1]});
mold('35ХМЛ',[.3,.4],castMn,castSi,{Cr:[.8,1.1],Mo:[.2,.3]});
mold('20ХМЛ',[.15,.25],castMn,[.2,.42],{Cr:[.4,.7],Mo:[.4,.6]});
mold('20ХМФЛ',[.18,.25],[.6,.9],castSi,{Cr:[.9,1.2],Mo:[.5,.7],V:[.2,.3]},pair26(.025));
mold('30ХНМЛ',[.25,.35],castMn,castSi,{Cr:[1.3,1.6],Ni:[1.3,1.6],Mo:[.2,.3]});
mold('35НГМЛ',[.32,.42],[.8,1.2],castSi,{Ni:[.8,1.2],Mo:[.15,.25]});
mold('20ДХЛ',[.15,.25],[.5,.8],castSi,{Cr:[.8,1.1],Cu:[1.4,1.6]});
mold('32Х06Л',[.25,.35],castMn,castSi,{Cr:[.5,.8]},pair26(.05));
mold('20ГЛ',[.15,.25],[1.2,1.6],castSi);
mold('35ГЛ',[.3,.4],[1.2,1.6],castSi);
mold('20ГСЛ',[.16,.22],[1,1.3],[.6,.8],{},pair26(.03));
mold('30ГСЛ',[.25,.35],[1.1,1.4],[.6,.8]);
const vCast=[.06,.12];
mold('20Г1ФЛ',[.16,.25],[.9,1.4],[.2,.5],{V:vCast},{...pair26(.05),Ti:.05});
mold('20ФЛ',[.14,.25],[.7,1.2],[.2,.52],{V:vCast},pair26(.05));
mold('30ХГСФЛ',[.25,.35],[1,1.5],[.4,.6],{Cr:[.3,.5],V:vCast},pair26(.05));
mold('20ГНМФЛ',[.14,.22],[.7,1.2],castSi,{Ni:[.7,1],Mo:[.15,.25],V:vCast},{...pair26(.03),Cr:.3});
mold('12Х7Г3СЛ',[.1,.15],[3,3.5],[.8,1.2],{Cr:[7,7.5]},pair26(.02));
const specialCast={S:.03,P:.035};
mold('20Х13Л',[.16,.25],[.3,.8],[.2,.8],{Cr:[12,14]},{S:.025,P:.03});
mold('10Х18Н9Л',.14,[1,2],[.2,1],{Cr:[17,20],Ni:[8,11]},specialCast);
mold('40Х24Н12СЛ',.4,[.3,.8],[.5,1.5],{Cr:[22,26],Ni:[11,13]},specialCast);
mold('40Х9С2Л',[.35,.5],[.3,.7],[2,3],{Cr:[8,10]},specialCast);
// Дополнительные справочные ориентиры для чугунов.
grey('СЧ35',()=>major(2.9,3,.7,1.1,1.2,1.5),.12);
for(const name of ['ВЧ35','ВЧ45']){
  const mn=name==='ВЧ35'?[.2,.6]:[.3,.7];
  ductile(name,w=>w==='thin'?major(3.3,3.8,...mn,1.9,2.9):w==='medium'?major(3,3.5,...mn,1.3,1.7):
    major(2.7,3.2,...mn,name==='ВЧ35'?.8:.5,1.5),{Cr:name==='ВЧ35'?.05:.1});
}
ductile('ВЧ70',w=>w==='thin'?major(3.2,3.6,.4,.7,2.6,2.9):major(3,3.3,.4,.7,2.6,2.9),
  {S:.015,Cr:.15,Ni:.6,Cu:.4},{thin:walls.thin,medium:walls.medium});
// Углеродистые и марганцовистые стали. Границы независимы от написания марки.
function plain(name,C,Mn,Si=[.15,.3]){
  ref26(name,'carbon','380-2005',{C,Mn,Si},{S:.05,P:.04},'Проверьте степень раскисления по заказу.');
}
plain('Ст1сп',[.06,.12],[.25,.5]);
plain('Ст2сп',[.09,.15],[.25,.5]);
plain('Ст3Гсп',[.14,.2],[.8,1.1]);
for(const [suffix,si] of [['сп',[.15,.3]],['пс',[.05,.15]]]){
 plain('Ст3'+suffix,[.14,.22],[.4,.65],si);
 plain('Ст4'+suffix,[.18,.27],[.4,.7],si);
}
plain('Ст5сп',[.28,.37],stdMn);
plain('Ст6сп',[.38,.49],stdMn);
function structural(name,C,Mn=stdMn,Cr=.25){
 ref26(name,'steel','1050-2013',{C,Mn,Si:ordinarySi},{S:.035,P:.03,Cr,Ni:.3,Cu:.3});
}
const lowMn=[.35,.65];
structural('08',[.05,.12],lowMn,.1);
structural('10',[.07,.14],lowMn,.15);
structural('15',[.12,.19],lowMn);
structural('25',[.22,.3]);
structural('30',[.27,.35]);
structural('40',[.37,.45]);
structural('50',[.47,.55]);
structural('55',[.52,.6]);
structural('60',[.57,.65]);
const mediumMn=[.7,1];
for(const name of ['15','20','25','30','35','40','45']){
 const c=catalog.get(name).main().find(e=>e.id==='C');
 structural(name+'Г',[Number(c.lo.replace(',','.')),Number(c.hi.replace(',','.'))],mediumMn,.3);
}
structural('50Г',[.48,.56],mediumMn,.3);
structural('10Г2',[.07,.15],[1.2,1.6],.3);
structural('30Г2',[.26,.35],[1.4,1.8],.3);
// Сортовой прокат. Исключена заготовка для патентированной проволоки.
function spring(name,C,Mn,Si=ordinarySi,add={},imp={Cr:.25}){
 const sp=name.endsWith('А')?.025:.035;
 ref26(name,'spring','14959-2016',{C,Mn,Si,...add},{...pair26(sp),Ni:.25,Cu:.20,...imp},'Для сортового проката. Заготовку под патентированную проволоку проверяют отдельно.');
}
for(const [name,C] of [['65',[.62,.7]],['70',[.67,.75]],['75',[.72,.8]]]){
 spring(name,C,stdMn);spring(name+'Г',C,[.9,1.2]);
}
spring('80',[.77,.85],stdMn);
spring('60Г',[.57,.65],mediumMn);
spring('50ХГ',[.46,.54],mediumMn,ordinarySi,{Cr:[.9,1.2]},{});
spring('50ХФА',[.46,.54],stdMn,ordinarySi,{Cr:[.8,1.1],V:[.1,.2]},{});
spring('55С2',[.52,.6],[.6,.9],[1.5,2],{},{Cr:.3});
spring('60С2',[.57,.65],[.6,.9],[1.5,2],{},{Cr:.3});
spring('60С2А',[.58,.63],[.6,.9],[1.6,2],{},{Cr:.3});
spring('60С2ХА',[.56,.64],[.4,.7],[1.4,1.8],{Cr:[.7,1]},{});
// Инструментальные стали
function uTool(name,C,high=false){
 const Si=[.17,.33],Mn=high?[.17,.28]:Si;
 ref26(name,'tool','1435-99',{C,Mn,Si},high?{S:.018,P:.025}:{S:.028,P:.03},'Остаточные Cr, Ni и Cu проверяют по группе продукции.');
}
uTool('У7',[.65,.74]);uTool('У9',[.85,.94]);
for(const [name,C] of [['У8',[.75,.84]],['У10',[.95,1.09]],['У12',[1.10,1.29]]]){
 uTool(name,C);uTool(name+'А',C,true);
}
const toolMn=[.15,.45], toolSi=[.1,.4];
function tool(name,C,add,Mn=toolMn,Si=toolSi){
 ref26(name,'tool','5950-2000',{C,Mn,Si,...add},pair26(.03),'Для легированной инструментальной стали.');
}
tool('Х12',[2,2.2],{Cr:[11.5,13]});
tool('Х12МФ',[1.45,1.65],{Cr:[11,12.5],Mo:[.4,.6],V:[.15,.3]});
tool('Х12Ф1',[1.25,1.45],{Cr:[11,12.5],V:[.7,.9]});
tool('ХВГ',[.9,1.05],{Cr:[.9,1.2],W:[1.2,1.6]},[.8,1.1]);
tool('9ХС',[.85,.95],{Cr:[.95,1.25]},[.3,.6],[1.2,1.6]);
tool('9Г2Ф',[.85,.95],{V:[.1,.3]},[1.7,2.2]);
tool('ХГС',[.95,1.05],{Cr:[1.3,1.65]},[.85,1.25],[.4,.7]);
tool('6ХС',[.6,.7],{Cr:[1,1.3]},toolMn,[.6,1]);
tool('4ХС',[.35,.45],{Cr:[1.3,1.6]},toolMn,[1.2,1.6]);
tool('6ХВ2С',[.55,.65],{Cr:[1,1.3],W:[2.2,2.7]},toolMn,[.5,.8]);
tool('5ХВ2СФ',[.45,.55],{Cr:[.9,1.2],W:[1.8,2.3],V:[.15,.3]},toolMn,[.8,1.1]);
tool('6Х3МФС',[.55,.62],{Cr:[2.6,3.3],Mo:[.2,.5],V:[.3,.6]},[.2,.6],[.35,.65]);
tool('9Х5ВФ',[.85,1],{Cr:[4.5,5.5],W:[.8,1.2],V:[.15,.3]});
tool('Х6ВФ',[1.05,1.15],{Cr:[5.5,6.5],W:[1.1,1.5],V:[.5,.8]});

// Контроль по легирующим элементам в конструкционных сталях
function alloy(name,C,Cr,Mn=stdMn,other={},Si=ordinarySi){
 const a=name.endsWith('А');
 ref26(name,'alloy','4543-2016',{C,Mn,Si,Cr,...other},pair26(a?.025:.035),a?'Высококачественная сталь.':'Качественная сталь.');
}
const chrom=[.8,1.1], lean=[.4,.7],niMn=[.3,.6],mediumNickel={Ni:[1,1.4]};
alloy('15Х',[.12,.18],[.7,1],lean);
alloy('20Х',[.17,.23],[.7,1]);
alloy('30Х',[.24,.32],chrom);
alloy('35Х',[.31,.39],chrom);
alloy('15ХФ',[.12,.18],chrom,lean,{V:[.06,.12]});
alloy('40ХФА',[.37,.44],chrom,stdMn,{V:[.1,.18]});
alloy('15ХМ',[.11,.18],chrom,lean,{Mo:[.4,.55]});
alloy('20ХМ',[.15,.25],chrom,lean,{Mo:[.15,.25]});
alloy('30ХМ',[.26,.34],chrom,lean,{Mo:[.15,.25]});
alloy('35ХМ',[.32,.4],chrom,lean,{Mo:[.15,.25]});
alloy('18ХГ',[.15,.21],[.9,1.2],[.9,1.2]);
alloy('18ХГТ',[.17,.23],[1,1.3],[.8,1.1],{Ti:[.03,.09]});
alloy('40ХС',[.37,.45],[1.3,1.6],niMn,{},[1.2,1.6]);
for(const [name,C] of [['20ХГСА',[.17,.23]],['25ХГСА',[.22,.28]],['30ХГСА',[.28,.34]]])
 alloy(name,C,chrom,chrom,{},[.9,1.2]);
alloy('12ХН',[.09,.15],[.4,.7],niMn,{Ni:[.5,.8]});
alloy('12ХН2',[.09,.16],[.6,.9],niMn,{Ni:[1.5,1.9]});
alloy('20ХН',[.17,.23],[.45,.75],lean,mediumNickel);
alloy('40ХН',[.36,.44],[.45,.75],stdMn,mediumNickel);
for(const [name,C] of [['12ХН3А',[.09,.16]],['20ХН3А',[.17,.24]]])
 alloy(name,C,[.6,.9],niMn,{Ni:[2.75,3.15]});
for(const [name,C] of [['12Х2Н4А',[.09,.15]],['20Х2Н4А',[.16,.22]]])
 alloy(name,C,[1.25,1.65],niMn,{Ni:[3.25,3.65]});
alloy('30ХН2МА',[.27,.34],[.6,.9],niMn,{Ni:[1.25,1.65],Mo:[.2,.3]});
// Пределы Ti у двух марок зависят от углерода. Не заменяем их фиксированным минимумом.
function high(name,C,Cr,Ni,Si=.8,Mn=.8,others={},S=.025,P=.03){
 const ti5=Object.hasOwn(others,'Ti');
 const tip=ti5?'Минимум Ti равен 5 × C. Предел зависит от фактического углерода. Проверьте остаточный молибден.':'Структуру и стойкость в рабочей среде проверяют отдельно.';
 ref26(name,'inox','5632-2014',{C,Mn,Si,Cr,...(Ni?{Ni}:{}),...others},{S,P,...(ti5?{Mo:.5}:{})},tip);
 if(ti5)catalog.get(name).ti5=true;
}
for(const [name,C] of [['08Х13',.08],['12Х13',[.09,.15]],['20Х13',[.16,.25]],['30Х13',[.26,.35]],['40Х13',[.36,.45]]])
 high(name,C,[12,14]);
high('95Х18',[.9,1],[17,19]);
high('14Х17Н2',[.11,.17],[16,18],[1.5,2.5]);
high('12Х17',.12,[16,18],null,.8,.8,{},.025,.035);
high('03Х17Н14М3',.03,[16.8,18.3],[13.5,15],.4,[1,2],{Mo:[2.2,2.8]},.02);
const stainlessCr=[17,19],stainlessNi=[9,11];
high('03Х18Н11',.03,stainlessCr,[10.5,12.5],.8,[.7,2],{},.02);
high('08Х18Н10',.08,stainlessCr,stainlessNi,.8,2,{},.02,.035);
high('08Х18Н10Т',.08,stainlessCr,stainlessNi,.8,2,{Ti:.7},.02,.04);
high('12Х18Н10Т',.12,stainlessCr,stainlessNi,.8,2,{Ti:.8},.02,.04);
high('12Х18Н9',.12,stainlessCr,[8,10],.8,2,{},.02,.04);
high('10Х23Н18',.10,[22,25],[17,20],1,2,{},.02,.035);
high('20Х23Н18',.20,[22,25],[17,20],1,2,{},.02,.035);
for(const c of catalog.values()){
 c.family26=c.family26||(c.grade==='40Х'?'alloy':c.group);
 c.extended26=!previous26.has(c.grade);
 c.title26=family26[c.family26];
 c.local26=c.extended26&&['foundry','tool','inox','alloy','spring'].includes(c.family26);
}

const blank=()=>({profile:'',variant:'',more:false,manual:null,inactive:{}});
function valid(d){
  if(typeof d.profile!=='string'||typeof d.variant!=='string'||typeof d.more!=='boolean')return false;
  if(!d.profile)return d.variant===''&&!d.more&&d.manual===null;
  const c=catalog.get(d.profile);
  return !!c&&d.grade===d.profile&&(c.conditions?Object.hasOwn(c.conditions,d.variant):d.variant==='')&&(!d.more||c.group!=='cast');
}
function resolve(profile,variant,more){
  const c=catalog.get(profile);
  if(!c||!valid({profile,grade:profile,variant,more}))throw Error('Уточните марку и условия подстановки.');
  const limits=c.main(variant);
  const extra=Object.entries(c.other).map(([id,hi])=>band(id,null,hi));
  if(c.group==='cast'&&variant){
    const max=variant==='b1' ? .04 : variant==='b2' ? .035 : variant==='b3' ? .03 : variant==='a3' ? .05 : .06;
    limits.push(band('S',null,max),band('P',null,max));
  }else if(more)limits.push(...extra);
  const iron=c.group==='grey'||c.group==='ductile';
  const about={
    cast:'Для стальных отливок. Пределы серы и фосфора зависят от процесса выплавки стали и группы отливки.',
    steel:'Для конструкционной стали. Для отливок выберите литейную марку.'+(c.grade==='40Х'?' Выбрана качественная сталь.':''),
    grey:'Состав справочный. Для подтверждения марки нужны испытания на растяжение.',
    ductile:'Справочный состав готового чугуна. Сверьте толщину стенки и карту обработки. Механические свойства проверяют отдельно.'
  }[c.group];
  const condition=c.group==='ductile'?'Стенка — '+c.conditions[variant].toLowerCase():
    c.group==='cast'&&variant?c.conditions[variant]:'';
  return {...c,limits,extra,iron,about:c.note26||about,condition};
}
const same=(a,b)=>a.trim().replace(',','.')===b.trim().replace(',','.')||
  (!!a.trim()&&!!b.trim()&&Number(a.replace(',','.'))===Number(b.replace(',','.')));
function info(d){
  if(!d.profile)return null;
  const spec=resolve(d.profile,d.variant,d.more);
  const changed=d.els.length!==spec.limits.length||spec.limits.some(e=>!d.els.some(a=>a.id===e.id&&same(a.lo,e.lo)&&same(a.hi,e.hi)));
  const active=d.els.map(e=>e.id);
  const state=changed?'Изменено вручную':spec.iron?'Справочные пределы':'Подставлены пределы';
  const title=[d.grade,spec.standard,spec.condition].filter(Boolean).join(' · ');
  return {...spec,changed,state,title,summary:state+'. В расчёте только '+active.join(', ')+'.'+(spec.ti5?' Проверяется Ti ≥ 5 × C.':'')+(spec.extended26?' Сверьте остальные требования к марке по заказу.':'')};
}
// Партии остаются на своих местах. При изменении столбцов ключом служит символ элемента.
function columns(d,limits){
  const pool=new Map(Object.entries(d.inactive));
  d.els.forEach((e,j)=>pool.set(e.id,{initial:e.initial,chem:d.rows.map(r=>r.chem[j])}));
  d.els=limits.map(({id,lo,hi})=>({id,lo,hi,initial:pool.get(id)?.initial??''}));
  d.rows.forEach((r,i)=>{r.chem=d.els.map(e=>pool.get(e.id)?.chem[i]??{value:'',recovery:''});});
  for(const e of d.els)pool.delete(e.id);
  d.inactive=Object.fromEntries(pool);
}
function apply(d,profile,variant,more){
  if(!profile){
    if(d.manual){d.grade=d.manual.grade;columns(d,d.manual.limits);}
    Object.assign(d,{profile:'',variant:'',more:false,manual:null});return;
  }
  const spec=resolve(profile,variant,more);
  if(!d.profile)d.manual={grade:d.grade,limits:d.els.map(({id,lo,hi})=>({id,lo,hi}))};
  columns(d,spec.limits);
  Object.assign(d,{profile,grade:profile,variant,more});
}
const api={groups,catalog,family26,blank,valid,resolve,info,apply,columns};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.MeltGrades=api;
})(globalThis);

