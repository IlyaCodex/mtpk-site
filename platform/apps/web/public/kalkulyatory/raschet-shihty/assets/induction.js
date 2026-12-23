/* Справочная оценка. Общий выход задаётся на завалку, усвоение — на массу элемента. */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports;
const G=node?require('./grades.js'):root.MeltGrades;
const F=node?require('./feeds.js'):root.MeltFeeds;
const blank=()=>({family:'',basis:'auto',steel:'general',iron:'after',
  cleansteel:'',cleaniron:'',heelsteel:'',heeliron:''});
const mid=(lo,hi)=>(lo+hi)/2;
const number=n=>String(+n.toFixed(6)).replace('.',',');
function valid(g){
  if(!g||Array.isArray(g)||typeof g!=='object'||Object.keys(g).length!==Object.keys(blank()).length)return false;
  for(const k of Object.keys(blank()))if(typeof g[k]!=='string'||g[k].length>25||/[\x00-\x1f]/.test(g[k]))return false;
  return ['','steel','iron'].includes(g.family)&&['auto','parts'].includes(g.basis)&&
    ['general','basic','early'].includes(g.steel)&&['before','after','other'].includes(g.iron);
}
function family(d){
  const grade=G.catalog.get(d.profile);
  if(!grade)return d.guide.family;
  return ['cast','steel'].includes(grade.group)?'steel':'iron';
}
function scope(d,individual){
  const on=d.policy==='guide',g=d.guide;
  const metal=on?family(d):'',iron=metal==='iron',plan=d.mode==='plan';
  const relevant=!!metal&&d.process!=='ladle';
  const common=relevant&&plan&&g.basis==='auto'&&!individual;
  const slot=d.process+metal,own=common&&!!g[slot]?.trim();
  const range=iron?'1–2':'2–3';
  const center=number(iron?mid(1,2):mid(2,3));
  const local26=!!G.catalog.get(d.profile)?.local26;
  const loss=common?(own?g[slot]:!local26&&d.process==='clean'?center:''):'';
  const title=metal?(iron?'Чугун':'Сталь'):'';
  const condition=!relevant?'':iron?
    (g.iron==='after'?'Ферросилиций после усвоения углерода':g.iron==='before'?'Ферросилиций до науглероживания':'Порядок ввода ферросилиция не задан'):
    (g.steel==='basic'?'Основная футеровка, ферросплавы в жидкий металл':g.steel==='early'?'Ферросплавы в завалке':'Ферросплавы в жидкий металл, общая оценка');
  return {on,metal,title,local26,iron,plan,relevant,individual,common,slot,own,center,range,loss,condition};
}
function factor(d,r,s,symbol){
  if(s.local26||!s.relevant||!r.feed||r.feed.code==='mine')return null;
  const f=r.feed,code=f.code,src=F.resolve(f);
  const steelScrap=['cast','steel'].includes(src.group)||['steel','alloy'].includes(src.family);
  const si=/^ФС\d/.test(code),mn=/^ФМн/.test(code),cr=/^ФХ/.test(code);
  const fact=(v,note)=>({value:number(v),note});
  if(s.iron){
    if(si&&symbol==='Si'){
      if(d.guide.iron==='after')return fact(mid(90,95),'ФС после усвоения углерода · 90–95 %');
      if(d.guide.iron==='before'&&d.mode==='plan')return fact(mid(80,85),'ФС до науглероживания · 80–85 %');
    }
    if((code==='electrode'||code==='coke')&&symbol==='C'&&d.process==='clean')
      return fact(mid(80,85),'Электродный порошок или графитированный коксик с твёрдой завалкой · 80–85 %');
    return null;
  }
  if(steelScrap&&s.plan){
    if(symbol==='C')return fact(90,'Углерод стального лома и возврата в завалке');
    if(symbol==='Mn'||symbol==='Si')return fact(80,symbol+' из стального лома и возврата в завалке');
    if(symbol==='Cr'&&src.values.Cr)return fact(85,'Хром стального лома в завалке');
  }
  if(d.guide.steel==='early')return null;
  if(si&&symbol==='Si'){
    if(d.guide.steel==='basic')return fact(85,'Кремний из ФС · основная футеровка');
    return fact(95,'Кремний из ФС · общая оценка без уточнения футеровки');
  }
  if(mn&&symbol==='Mn')return fact(90,'Марганец из ферромарганца в жидкую сталь');
  if(cr&&symbol==='Cr')return fact(95,'Хром из феррохрома в жидкую сталь');
  return null;
}
function needsManual(d,r,s,symbol){
  if(s.local26&&s.on)return true;
  if(!s.on||!r.feed)return false;
  const code=r.feed.code;
  if(symbol==='C')return code==='electrode'||code==='coke'||/^Н-(95|99)$/.test(code);
  if(symbol==='Si')return /^ФС\d|^МнС/.test(code);
  if(symbol==='Mn')return /^ФМн|^МнС|^Мн9/.test(code);
  if(symbol==='Cr')return /^ФХ/.test(code);
  return symbol==='Al'&&code==='А7'||symbol==='Ni'&&code==='Н-0';
}
const api={blank,valid,family,scope,factor,needsManual};
if(node)module.exports=api;else root.Induction=api;
})(globalThis);

