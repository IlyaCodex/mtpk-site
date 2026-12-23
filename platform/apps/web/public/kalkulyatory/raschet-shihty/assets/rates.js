/* Раздельные настройки проекта для каждого материала и этапа плавки. */
(function(root){
'use strict';
const F=typeof module!=='undefined'&&module.exports?require('./feeds.js'):root.MeltFeeds;
const I=typeof module!=='undefined'&&module.exports?require('./induction.js'):root.Induction;
function ensure(ok,msg,field=''){if(!ok)throw Object.assign(new Error(msg),{field});}
const dec=n=>String(+n.toFixed(6)).replace('.',',');
const empty=x=>typeof x!=='string'||!x.trim();
function n(s){
  const t=String(s).trim();
  return /^(?:\d{1,9}(?:[.,]\d{1,6})?|[.,]\d{1,6})$/.test(t)?Number(t.replace(',','.')):NaN;
}
function pct(s,min=0,max=100){
  const v=n(s);return Number.isFinite(v)&&v>=min&&v<=max;
}
function mixed(r){return !!(r.feed&&!r.feed.from&&F.catalog.get(r.feed.code)?.group==='kind');}
function name(r){return (mixed(r)?r.name:(F.resolve(r.feed)?.name||r.name)).trim();}
function material(r){
  const f=r.feed;
  if(!f)return r.name.trim()?['manual',r.name.trim().toLowerCase()]:null;
  if(mixed(r)){
    const label=name(r).toLowerCase(),kind=F.resolve(f).name.toLowerCase();
    if(!label||label===kind||label===f.code.toLowerCase()||label.startsWith(kind+' № ')&&/^\d+$/.test(label.slice(kind.length+3)))return null;
    return ['lot',f.code,label];
  }
  if(f.code==='mine')return ['mine',f.label,f.demo,Object.keys(f.values).sort().map(k=>[k,f.values[k]])];
  return ['ref',f.code,f.from];
}
const key=(process,r,demo)=>JSON.stringify([process,material(r),demo]);
const cardKey=c=>key(c.process,c,c.demo);
// Исключительно синтетические балансы для проверки формы. К производственным картам доступа нет.
const example=new Map();
function lesson(process,code,from,loss,rec){
  const feed={code,from};
  const card={process,feed,name:name({feed}),demo:true,yield:dec(100-loss),
    rec:Object.fromEntries(Object.entries(rec).map(([s,v])=>[s,dec(v)])),ref:'Условный пример'};
  example.set(cardKey(card),card);
}
lesson('clean','3А','metal-20',2,{C:94,Mn:96,Si:95});
lesson('heel','3А','metal-20',1,{C:97,Mn:98,Si:97});
lesson('clean','metal-35','',3,{C:90,Mn:94,Si:93});
lesson('heel','metal-35','',2,{C:94,Mn:96,Si:95});
lesson('clean','metal-20','',2,{C:94,Mn:96,Si:95});
lesson('heel','metal-20','',1,{C:97,Mn:98,Si:97});
lesson('clean','3А','metal-35',3,{C:90,Mn:94,Si:93});
lesson('heel','3А','metal-35',2,{C:94,Mn:96,Si:95});
lesson('clean','5А','metal-20',3,{C:90,Mn:93,Si:92});
lesson('heel','5А','metal-20',2,{C:93,Mn:96,Si:95});
lesson('clean','ФМн90А','',6,{Mn:94});
lesson('heel','ФМн90А','',4,{Mn:96});
lesson('furnace','ФМн90А','',3,{Mn:97});
lesson('ladle','ФМн90А','',5,{Mn:95});
lesson('clean','ФС75','',5,{Si:94});
lesson('heel','ФС75','',4,{Si:96});
lesson('furnace','ФС75','',2,{Si:98});
lesson('ladle','ФС75','',3,{Si:97});
lesson('clean','ФС65','',6,{Si:92});
lesson('heel','ФС65','',5,{Si:94});
lesson('furnace','ФС65','',3,{Si:96});
lesson('ladle','ФС65','',4,{Si:95});
lesson('clean','ФМн78Б','',7,{Mn:92});
lesson('heel','ФМн78Б','',5,{Mn:95});
lesson('furnace','ФМн78Б','',4,{Mn:96});
lesson('ladle','ФМн78Б','',6,{Mn:94});
function match(book,d,r){
  const id=key(d.process,r,d.demo);
  const saved=book.cards.find(c=>cardKey(c)===id);
  if(saved)return {card:saved,type:saved.demo?'Карта примера':'Карта проекта'};
  if(d.demo&&d.policy==='sample'&&example.has(id))return {card:example.get(id),type:'Учебная карта'};
  return {card:null,type:''};
}
function scope(book,d){
  if(d.policy!=='guide')return I.scope(d,false);
  const individual=d.rows.some(r=>n(r.stock)!==0&&(!empty(r.yield)||!empty(r.burn)||match(book,d,r).card));
  return I.scope(d,individual);
}
function state(book,d,r,heat=scope(book,d)){
  const {card,type}=match(book,d,r),pooled=heat.common;
  const hand=!pooled&&(!empty(r.yield)||!empty(r.burn));
  const burn=pooled?heat.loss:r.burn;
  const invalidBurn=!empty(burn)&&!pct(burn,0,99.999);
  const raw=!empty(burn)?(invalidBurn?'':dec(100-n(burn))):pooled?'':hand?r.yield:(card?.yield??'');
  const assume=!hand&&!card&&['open','sample'].includes(d.policy);
  const y=assume?'100':raw,valid=pct(y,.001);
  const loss=!empty(burn)?burn:valid?dec(100-n(y)):'';
  const main=pooled?(heat.own?'Вручную':'Справочно'):hand?'Вручную':card?type:assume?'Без потерь':'Нет карты';
  const lines=r.chem.map((a,j)=>{
    const symbol=d.els[j].id,edited=!empty(a.recovery),auto=card?.rec[symbol];
    const fact=edited||card?null:I.factor(d,r,heat,symbol);
    const required=!edited&&!fact&&(heat.local26&&heat.on?auto==null&&!/^0+(?:[.,]0+)?$/.test(a.value.trim()):!card&&I.needsManual(d,r,heat,symbol));
    const value=edited?a.recovery:(auto??fact?.value??(valid&&!required?y:''));
    const kind=edited?'Вручную':auto!=null?type:fact?'Справочно':required?'Укажите вручную':valid?(pooled?'По общему выходу':'По выходу'):'Нужен выход';
    return {symbol,value,kind,explicit:edited||auto!=null||!!fact,edited,fact,required};
  });
  return {card,type,hand,y,loss,main,valid,assume,invalidBurn,lines,changed:hand||lines.some(q=>q.edited),pooled};
}
function overrides(d,i){
  const r=d.rows[i],rec={};
  d.els.forEach((e,j)=>{if(r.chem[j].recovery)rec[e.id]=r.chem[j].recovery;});
  for(const [s,h] of Object.entries(d.inactive))if(h.chem[i].recovery)rec[s]=h.chem[i].recovery;
  return {yield:r.yield,burn:r.burn,rec};
}
function restore(d,i,a=null){
  const r=d.rows[i];r.yield=a?.yield??'';r.burn=a?.burn??'';
  r.chem.forEach((q,j)=>{q.recovery=a?.rec[d.els[j].id]??'';});
  for(const [s,h] of Object.entries(d.inactive))h.chem[i].recovery=a?.rec[s]??'';
}
function switchStage(d,to){
  if(to===d.process)return;
  ensure((d.mode==='plan'?['clean','heel']:['furnace','ladle']).includes(to),'Неизвестный техпроцесс.');
  d.rows.forEach((r,i)=>{
    const a=overrides(d,i);restore(d,i,r.alt);
    r.alt=a.yield||a.burn||Object.keys(a.rec).length?a:null;
  });
  d.process=to;
}
function create(book,d,i,ref){
  const row=d.rows[i],s=state(book,d,row);
  ensure(!s.pooled,'Для карты отдельной партии выберите «Угар по партиям» и введите её собственный выход.');
  ensure(!mixed(row)||material(row),'Для лома без исходной марки задайте уникальное название партии или выберите марку исходного металла.');
  ensure(material(row)&&name(row),'Выберите материал или укажите уникальное название партии.');
  ensure(s.valid&&!s.assume,'Укажите угар или выход. Чтобы явно задать нулевой угар, введите 0.');
  const rec={...s.card?.rec};
  for(const q of s.lines){
    ensure(pct(q.value),'Для '+q.symbol+' допустимо усвоение от 0 до 100 %.');
    if(q.explicit)rec[q.symbol]=dec(n(q.value));else delete rec[q.symbol];
  }
  return {process:d.process,name:name(row),feed:structuredClone(row.feed),demo:d.demo,yield:dec(n(s.y)),rec,ref:ref.trim()};
}
function save(book,card){
  const k=cardKey(card),index=book.cards.findIndex(c=>cardKey(c)===k);
  ensure(index>=0||book.cards.length<160,'В проекте уже 160 карт. Уберите ненужные.');
  if(index<0)book.cards.push(card);else book.cards[index]=card;
}
function use(M,book,d,advise=false){
  const v=structuredClone(d),sources=[],heat=scope(book,d);
  if(heat.common){
    ensure(!empty(heat.loss),heat.local26?'Для этой марки задайте угар по данным своего процесса.':'Для плавки с остатком укажите угар новой шихты. Сам остаток повторно не учитывается в потерях.','heatBurn');
    ensure(pct(heat.loss,0,99.999),'Угар шихты должен быть от 0 до 99,999 %.','heatBurn');
  }
  v.rows.forEach((r,i)=>{
    const s=state(book,d,d.rows[i],heat);sources.push(s);
    const active=n(r.stock)>0;
    if(active&&heat.on&&!heat.metal&&!s.hand&&!s.card&&heat.plan)
      ensure(false,'Выберите марку или укажите металл для справочной оценки.','refFamily');
    if(active&&s.invalidBurn)ensure(false,r.name+' — угар должен быть от 0 до 99,999 %.','burn-'+i);
    if(active&&!s.pooled&&!s.hand&&!s.card&&!s.assume)ensure(false,(r.name||'Партия '+(i+1))+' — нет карты для этого процесса. Укажите угар или выход.','burn-'+i);
    r.burn='';r.yield=s.assume?'':s.y;
    r.chem.forEach((q,j)=>{
      const l=s.lines[j];
      if(active&&l.required)ensure(false,r.name+' — усвоение '+l.symbol+' для выбранных условий нужно указать вручную.','k-'+i+'-'+j);
      q.recovery=l.explicit?l.value:'';
    });
  });
  v.policy='strict';
  const answer=M.calculate(v,heat.common,advise);
  if(answer.ok){
    answer.heat=heat;
    answer.used.forEach(a=>{
      const s=sources[a.i];
      a.lossBasis=s.main;a.cardRef=s.card?.ref??'';a.cardTitle=s.card?.name??'';
      a.chem.forEach((q,j)=>{q.basis=s.lines[j].kind;q.note=s.lines[j].fact?.note||'';});
    });
    answer.referenceUsed=heat.common&&!heat.own||answer.used.some(a=>a.x>0&&a.chem.some(q=>q.note));
    answer.assumed=answer.used.some(a=>a.lossBasis==='Без потерь'&&a.x>0);
    answer.follows=answer.used.some(a=>a.x>0&&a.chem.some(q=>q.inherited));
  }
  return answer;
}
// Контрольный баланс одной навески. Проценты в обоих анализах относятся к массе металла.
function measure({before,after,charge,initial,final,content}){
  const m0=n(before),m1=n(after),x=n(charge);
  ensure(m0>=0&&x>0&&m1>0&&m0<=1e6&&x<=1e6&&m1<=1e6,'Проверьте массы до и после, а также навеску.');
  const gain=m1-m0;
  ensure(gain>0&&gain<=x+1e-8,'Прирост массы должен быть положительным и не больше навески. Проверьте остальные поступления и потери.');
  const U=100*(1-Math.min(1,gain/x));
  ensure(U<=99.999,'Слишком малый выход материала. Проверьте баланс.');
  const out={burn:dec(U),yield:dec(100-U),recovery:''};
  if([initial,final,content].every(empty))return out;
  ensure(pct(content)&&n(content)>0&&pct(final)&&(m0>0?pct(initial):empty(initial)||n(initial)===0),'Укажите точное ненулевое содержание в материале и оба анализа. При нулевой исходной массе начальный анализ оставьте пустым.');
  const delta=(m1*n(final)-m0*(m0?n(initial):0))/100,input=x*n(content)/100;
  ensure(delta>=-1e-9&&delta<=input+1e-9,'Прирост элемента вне диапазона от нуля до его массы в навеске. Проверьте пробы и другие источники.');
  ensure(delta<=gain+1e-9&&input-delta<=x-gain+1e-9,'Переход или потери элемента несовместимы с общим балансом массы.');
  out.recovery=dec(Math.min(100,Math.max(0,100*delta/input)));return out;
}
const api={n,pct,dec,name,material,key,cardKey,scope,state,overrides,restore,switchStage,create,save,use,measure,example};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MeltRates=api;
})(globalThis);

