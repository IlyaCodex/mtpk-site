/* Партии, варианты и перенос факта. Массы в кг, доли в процентах. */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports;
const M=node?require('./math.js'):root.Melt,F=node?require('./feeds.js'):root.MeltFeeds,K=node?require('./rates.js'):root.MeltRates;
const clone=x=>structuredClone(x),key=x=>x.trim().toLowerCase();
const roles={base:'Основное сырьё',return:'Возврат',ferro:'Ферросплав',add:'Другая добавка'};
const names={cost:'Экономичный',margin:'С запасом по составу',recycle:'Максимум возврата'};
function check(t,msg){if(!t)throw Error(msg);}
function lot(v,i){
  const r=v.rows[i],values={...F.resolve(r.feed)?.values};
  for(const [id,z] of Object.entries(v.inactive))values[id]=z.chem[i].value;
  v.els.forEach((e,j)=>values[e.id]=r.chem[j].value);
  return M.validateLot({feed:clone(r.feed),name:r.name.trim(),stock:r.stock.trim(),price:r.price.trim(),role:M.role(r),values,demo:v.demo});
}
const empty=r=>!r.feed&&!r.name.trim()&&!r.stock&&!r.min&&!r.price&&!r.burn&&!r.yield&&!r.alt&&!r.chem.some(c=>c.value||c.recovery);
function collect(v){
  const list=v.rows.flatMap((r,i)=>empty(r)?[]:[lot(v,i)]);
  check(list.length,'Укажите названия и запасы партий.');
  check(new Set(list.map(M.lotKey)).size===list.length,'Дайте партиям разные названия.');
  return list;
}
function merge(lots,items){
  const ret=new Map(lots.map(x=>[M.lotKey(x),x]));
  for(const x of items)ret.set(M.lotKey(x),M.validateLot(x));
  check(ret.size<=120,'На складе можно хранить до 120 партий.');
  return [...ret.values()];
}
function add(v,items,replace=false){
  const w=clone(v);
  const keep=replace?[]:w.rows.map((r,i)=>i).filter(i=>!empty(w.rows[i])||Object.values(w.inactive).some(a=>a.chem[i].value||a.chem[i].recovery));
  w.rows=keep.map(i=>w.rows[i]);
  for(const z of Object.values(w.inactive))z.chem=keep.map(i=>z.chem[i]);
  F.complete(w);
  for(const q of items){
    const l=M.validateLot(q);
    check(l.demo===v.demo,'Учебные и рабочие партии разделены.');
    check(!w.rows.some(a=>key(a.name)===key(l.name)),l.name+' уже есть в расчёте. Для обновления используйте замену списка.');
    check(w.rows.length<M.limRows,'В расчёте допускается до '+M.limRows+' партий. Уменьшите выбор.');
    const r=M.row(w.els.length,l.name,l.stock,l.price,w.els.map(e=>l.values[e.id]??''));
    r.feed=clone(l.feed);r.role=l.role;
    for(const id of Object.keys(l.values)){
      if(!w.els.some(e=>e.id===id)&&!Object.hasOwn(w.inactive,id))
        w.inactive[id]={initial:'',chem:w.rows.map(()=>({value:'',recovery:''}))};
    }
    for(const [id,z] of Object.entries(w.inactive))z.chem.push({value:l.values[id]??'',recovery:''});
    w.rows.push(r);
  }
  check(w.rows.length,'Выберите хотя бы одну партию.');
  return w;
}
function alloys(book,v){
  const current=new Set(v.rows.map(r=>key(r.name))),pool=[],skipped=[];
  for(const l of book.lots){
    if(l.demo!==v.demo||l.role!=='ferro'||current.has(key(l.name))||!(K.n(l.stock)>0))continue;
    const miss=v.els.filter(e=>!l.values[e.id]?.trim()).map(e=>e.id);
    if(miss.length)skipped.push(l.name+' — нужен анализ '+miss.join(', '));
    else if(v.goal==='cost'&&!l.price.trim())skipped.push(l.name+' — нужна цена');
    else{
      const test=add(v,[l],true),sel=K.state(book,test,test.rows[0]);
      const unknown=sel.lines.filter(q=>q.required).map(q=>q.symbol);
      if(unknown.length)skipped.push(l.name+' — укажите усвоение '+unknown.join(', ')+' через склад и параметры партии');
      else if(!sel.pooled&&!sel.valid)skipped.push(l.name+' — для этого процесса введите выход партии вручную');
      else if(K.scope(book,v).common&&sel.card)skipped.push(l.name+' — карта меняет общий угар на выход по партиям. Добавьте через склад');
      else pool.push(l);
    }
  }
  const w=pool.length?add(v,pool):clone(v);
  return {w,pool,skipped};
}
function compare(book,v){
  check(v.mode==='plan','Сравнение относится к подбору шихты.');
  return Object.keys(names).map(goal=>{
    try{
      const x=K.use(M,book,{...v,goal});
      return x.ok?{goal,r:x}:{goal,error:[x.reason,...x.issues].join('. ')};
    }catch(e){return {goal,error:e.message};}
  });
}
function facts(v,values){
  return v.rows.map((r,i)=>{
    const raw=String(values[i]??'').trim(),x=K.n(raw),s=K.n(r.stock);
    check(Number.isFinite(x)&&x>=0&&x<=s+1e-9,(r.name||'Партия '+(i+1))+' — фактическая масса должна быть от 0 до запаса.');
    return {used:x,left:K.dec(Math.max(0,s-x))};
  });
}
function transfer(v,values,allow){
  check(v.mode==='plan','Нужны данные шихты.');
  const f=facts(v,values);
  check(f.some(a=>a.used>0)||v.process==='heel','Укажите фактические навески.');
  const w=M.init('trim',false);
  w.demo=v.demo;w.policy=v.policy;w.cap=v.cap;w.step=v.step;
  w.guide.family=v.guide.family;w.guide.steel=v.guide.steel;w.guide.iron=v.guide.iron;
  w.grade=v.grade;w.ref=v.ref;w.profile=v.profile;w.variant=v.variant;w.more=v.more;w.manual=clone(v.manual);
  w.els=v.els.map(e=>({...e,initial:''}));
  for(const [id,a] of Object.entries(v.inactive))w.inactive[id]={initial:'',chem:a.chem.map(q=>({value:q.value,recovery:''}))};
  w.rows=v.rows.map((r,i)=>({...M.row(w.els.length,r.name,allow[i]?f[i].left:'0',r.price,r.chem.map(q=>q.value)),feed:clone(r.feed),role:M.role(r)}));
  return w;
}
// Подбор на копиях. Остатки, цель, допуск и исходные карты остаются у пользователя.
function priority(values,conflicts){
  return conflicts.reduce((s,c)=>{
    if(!values[c.id])return s;
    const t=M.chemistry(values[c.id],'',c.id);
    return s+Number(c.side==='low'?t.lo>c.limit:t.hi<c.limit);
  },0);
}
function sources(v,conflicts=[],book={cards:[],lots:[]}){
  if(!conflicts.length)return [];
  return recipePool(book,v,conflicts).pool.filter(t=>t.fit.some(x=>x>1e-9));
}
function searchSets(book,v,conflicts=[]){
  const active=v.rows.filter(r=>!empty(r)),names=new Set(active.map(r=>key(r.name))),room=M.limRows-active.length;
  const all=book.lots.filter(l=>l.demo===v.demo&&!names.has(key(l.name))&&K.n(l.stock)>0);
  const pool=all.filter(l=>!untracked(v,l.values)&&v.els.every(e=>l.values[e.id]?.trim())&&(v.goal!=='cost'||l.price.trim()))
    .sort((a,b)=>priority(b.values,conflicts)-priority(a.values,conflicts));
  const sets=[],n=pool.length;
  if(room>0){
    for(let i=0;i<n&&i<18;i++)sets.push([pool[i]]);
    if(n>2&&n<=room)sets.push(pool.slice());
    for(let i=0;room>1&&i<n&&sets.length<32;i++)
      for(let j=i+1;j<n&&sets.length<32;j++)sets.push([pool[i],pool[j]]);
  }
  return {sets,room,count:n,incomplete:all.length-n,partial:n>18||room>1&&n*(n+1)/2>32||room>2&&n>3};
}
function trySet(book,v,items){
  if(v.mode!=='plan'||v.pick||!items.length||items.some(l=>untracked(v,l.values)))return null;
  const w=add(v,items);
  // Включение индивидуальной карты не должно незаметно менять общий режим угара.
  if(K.scope(book,v).common!==K.scope(book,w).common)return null;
  let r=K.use(M,book,w,true),near=null;
  if(!r.ok&&r.near?.options.length){
    near=r.near.options[0];
    r=K.use(M,book,{...w,pick:near.value});
  }
  if(!r.ok)return null;
  const added=items.map(l=>r.used.find(row=>key(row.name)===key(l.name)));
  if(added.some(a=>!a||a.x<=1e-9)){
    const used=items.filter((_,i)=>added[i]?.x>1e-9);
    return used.length?trySet(book,v,used):null;
  }
  return {w,items,added:added.map(a=>({name:a.name,x:a.x})),near,after:r.after,liquid:r.liquid,
    delta:near?.delta??Number((r.liquid-r.requested).toFixed(10)),analysis:r.analysis,price:r.cost,margin:r.margin};
}



// Предварительная оценка потребности на отдельной копии задания.
function untracked(v,values){
  return Object.entries(values).some(([id,val])=>val?.trim()&&!v.els.some(e=>e.id===id)&&
    !['C','Mn','Si','S','P','Fe'].includes(id)&&M.chemistry(val,'',id).lo>0);
}
function missingFactors(book,v){
  const heat=K.scope(book,v);
  return v.rows.flatMap((r,i)=>{
    if(!(K.n(r.stock)>0))return [];
    const missing=K.state(book,v,r,heat).lines.flatMap((q,j)=>q.required?[{j,id:q.symbol}]:[]);
    return missing.length?[{i,name:r.name,missing}]:[];
  });
}
function dropOptional(v,indices){
  const w=clone(v);
  for(const i of [...indices].sort((a,b)=>b-a)){
    const r=w.rows[i];
    check(!!r&&(!r.min.trim()||K.n(r.min)===0),'Нельзя убрать партию с обязательной массой.');
    w.rows.splice(i,1);
    for(const z of Object.values(w.inactive))z.chem.splice(i,1);
  }
  delete w.pick;
  return w;
}
function recipePool(book,v,conflicts,except=new Set(),limits={}){
  const heat=K.scope(book,v),pool=[],skipped=[];
  const occupied=new Set(v.rows.map(r=>key(r.name)));
  const existing=book.lots.filter(l=>l.demo===v.demo);
  const codes=new Set([...v.rows,...existing].map(r=>r.feed?.from||r.feed?.code));
  const labels=new Set([...v.rows,...existing].map(r=>key(r.name)));
  const grade=(node?require('./grades.js'):root.MeltGrades).info(v);
  const metal=heat.metal||(grade?(['grey','ductile'].includes(grade.group)?'iron':'steel'):'');
  const cap=v.cap.trim()?K.n(v.cap):1000000,base=v.process==='clean'?0:K.n(v.base);
  const step=K.n(v.step)||0,high=Math.min(cap,K.n(v.target)+(K.n(v.tol)||0)+step);
  const consider=(record,card)=>{
    const feed=record?record.feed:{code:card.code,from:''};
    const code=feed?.from||feed?.code,token=record?'lot:'+key(record.name):'feed:'+code;
    if(except.has(token)||except.has('feed:'+code))return;
    const group=F.catalog.get(code)?.group;
    if(metal==='steel'&&['grey','ductile'].includes(group)||metal==='iron'&&['cast','steel'].includes(group))return;
    if(!record&&['grey','ductile'].includes(grade?.group)&&['grey','ductile'].includes(group)&&grade.group!==group)return;
    const name=record?.name||(card.group==='ferro'?card.name.split(' · ')[0]:card.name);
    if(occupied.has(key(name))||!record&&(codes.has(code)||labels.has(key(name))||!metal))return;
    const values=record?.values||card.values;
    if(v.els.some(e=>!values[e.id]?.trim()))return;
    if(untracked(v,values))return;
    if(record&&!(K.n(record.stock)>0))return;
    if(v.goal==='cost'&&!record?.price?.trim())return;
    const row=M.row(v.els.length,name,record?.stock||'',record?.price||'',v.els.map(e=>values[e.id]));
    row.feed=feed;
    const s=K.state(book,v,row,heat);
    if(s.assume||s.lines.some(q=>q.required||!K.pct(q.value))||!s.valid||s.invalidBurn||s.pooled&&s.card){
      skipped.push({name,code,fields:s.lines.filter(q=>q.required).map(q=>q.symbol)});return;
    }
    const y=K.n(s.y)/100;
    // Математический предел одной навески, не остаток на складе.
    const bound=Math.min(1000000,Math.ceil(Math.max(0,high-base)/y*1e6)/1e6);
    const defined=Object.hasOwn(limits,token);
    const max=record?K.n(record.stock):1000000;
    const limit=defined?K.n(limits[token]):record?max:bound;
    if(!Number.isFinite(limit)||limit<=0||limit>max||limit+1e-10<step)return;
    const fit=conflicts.map(c=>{
      const j=v.els.findIndex(e=>e.id===c.id);
      const spec=M.chemistry(values[c.id],'',c.id),factor=K.n(s.lines[j].value)/100/y;
      return c.side==='low'?spec.lo*factor-c.limit:c.limit-spec.hi*factor;
    });
    const role=record?record.role:M.role(row);
    const bulk=role==='return'||role==='base';
    const score=(record?500:0)+(defined?200:0)+(role==='base'?2:0)+fit.filter(x=>x>1e-9).length*8+Math.min(100,Math.max(0,...fit));
    pool.push({token,name,feed,code,record,role,bulk,limit,defined,fit,score});
  };
  for(const l of existing)consider(l,null);
  for(const a of F.catalog.values()){
    // Прокат 65Г подбирается по подтверждённой партии или в отдельной справочной оценке.
    if(a.code==='metal-65Г')continue;
    if(!['cast','steel','grey','ductile','ferro','extra'].includes(a.group))continue;
    consider(null,a);
  }
  pool.sort((a,b)=>b.score-a.score);
  return {pool,skipped};
}
// Когда сырья не хватает по массе, основной расчёт останавливается до проверки
// состава. Направления поиска определяем по вкладам имеющихся материалов.
// Окончательное решение всегда проверяется с их фактическими запасами.
function needDirections(book,v){
  if(v.process!=='clean')return [];
  const heat=K.scope(book,v);
  const list=v.rows.filter(r=>K.n(r.stock)>0).map(r=>({r,s:K.state(book,v,r,heat)}));
  if(!list.length)return [];
  return v.els.flatMap((e,j)=>{
    const bounds=list.map(({r,s})=>{
      const q=M.chemistry(r.chem[j].value,'',e.id),factor=K.n(s.lines[j].value)/K.n(s.y);
      return {low:q.lo*factor,high:q.hi*factor};
    });
    let lo=K.n(e.lo),hi=K.n(e.hi);
    if(v.finish&&e.id==='Si'){
      const m=M.planIron(v.finish.recipe,v.profile,v.finish.goal,{lo,hi});lo=m.lo;hi=m.hi;
    }
    if(e.lo.trim()&&bounds.every(t=>t.low<lo-1e-9))return [{id:e.id,side:'low',limit:lo}];
    if(e.hi.trim()&&bounds.every(t=>t.high>hi+1e-9))return [{id:e.id,side:'high',limit:hi}];
    return [];
  });
}
function recipeJobs(book,source,issue,except=new Set(),limits={},remove=[]){
  const v=dropOptional(source,remove);
  const active=v.rows.filter(r=>!empty(r)),room=M.limRows-active.length;
  const blocked=remove.map(i=>source.rows[i]);
  const skip=new Set(except);
  for(const row of blocked){skip.add('lot:'+key(row.name));if(row.feed?.code)skip.add('feed:'+row.feed.code);}
  const none={v,blocked,sets:[],skipped:[],partial:false};
  if(v.mode!=='plan'||source.pick||room<0||!active.some(r=>K.n(r.stock)>0))return none;
  if(K.scope(book,v).common!==K.scope(book,source).common)return none;
  if(v.goal==='mass'&&v.els.some(e=>e.lo.trim()&&e.hi.trim()&&K.n(e.hi)>K.n(e.lo)))v.goal='margin';
  if(remove.length||!issue)issue=K.use(M,book,v,true);
  if(issue.ok||issue.near&&issue.reason==='Шаг весов не подходит')return {...none,sets:remove.length?[[]]:[]};
  if(!['Состав недостижим','Недостаточно сырья'].includes(issue.reason)||!room)return none;
  const short=issue.reason==='Недостаточно сырья';
  const conflicts=short?needDirections(book,v):issue.conflicts||[],{pool,skipped}=recipePool(book,v,conflicts,skip,limits);
  const list=[],seen=new Set(),ceiling=Math.min(room,4);
  let partial=false;
  function push(items){
    if(!items.length||items.length>ceiling)return;
    const sig=JSON.stringify(items.map(a=>a.token).sort());
    if(seen.has(sig))return;
    seen.add(sig);
    if(conflicts.some((_,j)=>!items.some(it=>it.fit[j]>=-1e-10)))return;
    if(!conflicts.length&&issue.reason==='Недостаточно сырья'&&!items.some(a=>a.bulk))return;
    if(list.length>=48){partial=true;return;}
    list.push(items.slice().sort((a,b)=>Number(b.bulk)-Number(a.bulk)||a.name.localeCompare(b.name,'ru')));
  }
  const needs=conflicts.map((c,j)=>pool.filter(it=>it.fit[j]>=-1e-10)
    .sort((a,b)=>Number(!!b.record)-Number(!!a.record)||Number(b.defined)-Number(a.defined)||
      Number(b.role==='base')-Number(a.role==='base')||b.fit[j]-a.fit[j]));
  if(needs.some(q=>!q.length))return {...none,skipped};
  let visited=0;
  const plan=items=>{
    if(++visited>250||list.length>=28){partial=true;return;}
    const j=needs.findIndex((q,i)=>!items.some(it=>it.fit[i]>=-1e-10));
    if(j<0){push(items);return;}
    if(items.length>=ceiling)return;
    for(const it of needs[j].slice(0,8))plan(items.concat(it));
  };
  if(needs.length)plan([]);
  else for(const it of pool)push([it]);
  const baseSets=list.slice(0,12);
  if(short&&baseSets.length){
    // При нехватке металла даём шанс второй основе, прежде чем перебирать
    // близкие марки ферросплавов для первой.
    for(const a of baseSets.slice(0,3))for(const it of pool.filter(t=>t.bulk&&!a.includes(t)))push(a.concat(it));
  }
  for(const it of pool)for(const a of baseSets)if(!a.includes(it))push(a.concat(it));
  return {v,blocked,sets:list,skipped,partial:partial||needs.some(q=>q.length>8)};
}

function confirmRecipe(book,base,items){
  const rows=items.map(a=>{
    check(a.stock&&K.pct(a.stock,0.000001,1000000),'Не подтверждено количество материала.');
    if(a.record){
      const current=book.lots.find(l=>l.demo===base.demo&&key(l.name)===key(a.record.name));
      check(current&&JSON.stringify(current)===JSON.stringify(a.record)&&K.n(a.stock)<=K.n(current.stock),'Данные склада изменились.');
      return {...current,stock:a.stock};
    }
    const entry=F.resolve(a.feed);
    check(entry&&entry.group!=='kind'&&base.els.every(e=>entry.values[e.id]),'Для расчёта нужен полный состав.');
    return {name:a.name,feed:clone(a.feed),values:{...entry.values},role:a.role,stock:a.stock,price:'',demo:base.demo};
  });
  const w=rows.length?add(base,rows):clone(base);
  items.forEach((it,i)=>{if(!it.record&&!it.defined)w.rows[w.rows.length-items.length+i].outside=true;});
  if(K.scope(book,base).common!==K.scope(book,w).common)return null;
  let r=K.use(M,book,w,true),near=null;
  if(!r.ok&&r.near?.options.length){
    near=r.near.options[0];
    r=K.use(M,book,{...w,pick:near.value});
  }
  if(!r.ok)return null;
  const pieces=items.map(it=>({...it,x:r.used.find(q=>key(q.name)===key(it.name))?.x||0}));
  return {w,r,near,items:pieces,delta:near?.delta??Number((r.liquid-r.requested).toFixed(10))};
}
function testRecipe(book,job,items){
  // Повторная проверка с точно требуемыми количествами, без свободной выдачи со склада.
  let input=items.map(it=>({...it,stock:K.dec(it.limit)}));
  for(let attempt=0;attempt<6;attempt++){
    const a=confirmRecipe(book,job.v,input);
    if(!a)return null;
    if(a.near&&Math.abs(a.delta)>(K.n(job.v.tol)||0)+(K.n(job.v.step)||0)+1e-8)return null;
    const next=a.items.filter(t=>t.x>1e-9).map(t=>{
      if(t.record||t.defined)return t;
      const amount=K.n(job.v.step)>0?Number(t.x.toFixed(6)):Math.ceil(t.x*1e6-1e-7)/1e6;
      return {...t,stock:K.dec(amount)};
    });
    if(!next.length&&!job.blocked.length)return null;
    if(input.length===next.length&&input.every((t,i)=>next[i].stock===t.stock))return a;
    input=next;
  }
  return null;
}

// Единый список фактически заявленных запасов для каталога и помощника.
const goals=['margin','few','cost','own'];
function metrics(a){
  const rows=a.r.used;
  const sum=predicate=>rows.reduce((x,r)=>x+(predicate(r)?r.x:0),0);
  return {own:sum(r=>!r.outside&&['base','return'].includes(r.role)),
    more:sum(r=>r.outside),add:sum(r=>['ferro','add'].includes(r.role)),margin:a.r.margin,cost:a.r.cost,
    initial:sum(r=>!r.outside),moved:sum(r=>r.x>0)};
}
function assemble(book,source,excluded=new Set(),limits={},remove=[],prices={}){
  let v=dropOptional(source,remove);
  const except=new Set(excluded),blocked=remove.map(i=>source.rows[i]),extra=[];
  for(const a of blocked){except.add('lot:'+key(a.name));if(a.feed?.code)except.add('feed:'+a.feed.code);}
  for(const r of v.rows)if(Object.hasOwn(prices,key(r.name)))r.price=prices[key(r.name)];
  for(const [token,t] of Object.entries(limits)){
    if(except.has(token))continue;
    if(!(K.n(t.stock)>0)){except.add(token);continue;}
    if(t.record){
      const rec=book.lots.find(l=>l.demo===v.demo&&key(l.name)===key(t.name));
      check(rec&&JSON.stringify(rec)===JSON.stringify(t.record)&&K.n(t.stock)<=K.n(rec.stock),'Склад изменился. Обновите расчёт.');
      v=add(v,[{...rec,stock:t.stock,price:t.price}]);
    }else{
      const i=v.rows.length;v.rows.push(M.row(v.els.length));
      for(const a of Object.values(v.inactive))a.chem.push({value:'',recovery:''});
      F.replace(v,i,clone(t.feed));v.rows[i].stock=t.stock;v.rows[i].price=t.price;
    }
    extra.push({...t,defined:true});
  }
  check(K.scope(book,v).common===K.scope(book,source).common,'Сверьте способ учёта угара для добавленных партий.');
  const costOnly=source.goal==='cost';
  if(!costOnly)v.goal='mass';
  const problem=K.use(M,book,v,true);
  const current=!!(problem.ok||problem.near?.options?.length);
  const gap=problem.near?.options[0];
  const good=problem.ok||!!(gap&&Math.abs(gap.delta)<=(K.n(v.tol)||0)+(K.n(v.step)||0)+1e-8);
  const job=good?{sets:[],skipped:[],partial:false}:recipeJobs(book,v,problem,except);
  const states={base:v,source,blocked,extra,except,problem,good,current,sets:job.sets,skipped:job.skipped,partial:job.partial,costOnly};
  return states;
}
function rank(a,goal){
  const m=metrics(a);
  const first=goal==='cost'?m.cost:goal==='few'?m.add:goal==='own'?-m.own:-(m.margin??0);
  return [Number(!!a.near),Math.abs(a.delta),Number(m.initial<1e-8),Number(m.more>1e-8),first,m.more,m.add,a.items.length,a.r.gross];
}
function better(a,b,goal){
  if(!b)return true;
  const x=rank(a,goal),y=rank(b,goal);
  for(let i=0;i<x.length;i++)if(Math.abs(x[i]-y[i])>1e-8)return x[i]<y[i];
  return false;
}
function readySet(book,job,goal,parts=[]){
  const v={...job.base,goal};
  if(goal==='margin'&&!v.els.some(e=>e.lo.trim()&&e.hi.trim()&&K.n(e.hi)>K.n(e.lo)))return null;
  if(goal==='cost'&&(v.rows.some(r=>K.n(r.stock)>0&&!r.price.trim())||parts.some(it=>!it.record?.price?.trim())))return null;
  const answer=parts.length?testRecipe(book,{v,blocked:job.blocked},parts):confirmRecipe(book,v,[]);
  if(!answer)return null;
  if(parts.length&&job.current&&answer.near&&Math.abs(answer.delta)>=Math.abs(job.problem.near.options[0].delta)-1e-8)return null;
  if(parts.length&&!answer.items.length)return null;
  return answer;
}
function review(book,job,options,items){
  for(const goal of goals){
    if(job.costOnly&&goal!=='cost')continue;
    try{
      const r=readySet(book,job,goal,items);
      if(r&&better(r,options[goal],goal))options[goal]=r;
    }catch(e){job.rejected=(job.rejected||0)+1;}
  }
}
// Вклад по анализу, с тем же усвоением, что и в балансе. Это не порядок загрузки.
function explain(r,row){
  if(!row||row.x<=1e-9)return 'В этом варианте не расходуется.';
  const add=['ferro','add'].includes(row.role),rest=r.used.filter(x=>x!==row&&x.x>1e-9);
  const main=row.role==='return'?'Возврат':add?'Добавка':'Основа';
  const pairs=[];
  row.chem.forEach((q,j)=>{
    if(q.hi*q.rec<=0)return;
    const e=r.analysis[j],other=r.base*e.initial+rest.reduce((s,t)=>s+t.x*t.chem[j].lo*t.chem[j].rec,0);
    const m=r.pooled?row.x*(1-K.n(r.heat.loss)/100):row.net;
    const balance=r.liquid-m,base=balance>1e-7?other/balance:null;
    const from=q.lo*q.rec*row.x/r.liquid,to=q.hi*q.rec*row.x/r.liquid;
    const tooLow=base!==null&&e.hasLo&&base<e.lo-1e-8&&e.from>=e.lo-1e-8;
    const upper=balance>1e-7?(e.to*r.liquid-q.hi*q.rec*row.x)/balance:null;
    const tooHigh=upper!==null&&e.hasHi&&upper>e.hi+1e-8&&e.to<=e.hi+1e-8;
    const msg=tooLow?'поднимает нижнюю границу по '+e.id:tooHigh?'снижает верхнюю границу по '+e.id:'вносит '+M.names[e.id].toLowerCase();
    pairs.push({id:e.id,why:msg,x:from,y:to,score:(tooLow||tooHigh?200:0)+q.lo*q.rec});
  });
  pairs.sort((a,b)=>b.score-a.score);
  const t=pairs[0];
  if(!t)return main+' · восполняет массу. Проверьте остальные элементы по анализу.';
  return main+' · '+t.why+'. Вклад '+t.id+' в расплав — '+M.range(t.x,t.y,6)+' п. п.';
}


// Каждое предложение рассчитывается на копии задания. Принятые навески меняются по кнопке.
function candidate15(book,v){
  const w=clone(v);delete w.pick;
  const a=K.use(M,book,w,true);
  if(a.ok)return {w,r:a,exact:true};
  const list=a.near?.options||[];
  for(const o of list){
    w.pick=o.value;
    const r=K.use(M,book,w,false);
    if(r.ok)return {w,r,exact:a.near.certain};
  }
  return null;
}
const deviation15=r=>r.after?r.after.delta:r.liquid-r.requested;
function closer15(book,v,current){
  if(!v.pick||!current?.ok||v.mode!=='plan'||Math.abs(deviation15(current))<1e-8)return null;
  try{
    const t=candidate15(book,v);
    if(!t||Math.abs(deviation15(t.r))>=Math.abs(deviation15(current))-1e-8)return null;
    return t;
  }catch{return null;}
}
function variant15(v,input,goal,si,book){
  const z=M.planIron(input,v.profile,goal,si);
  if(v.cap&&K.n(v.cap)+1e-8<z.mass)throw Error('Проверьте предел печи.');
  const w=clone(v);delete w.pick;w.basis=input.side;w.method=input.method;
  w.finish={goal,grade:w.profile,variant:w.variant,process:w.process,recipe:clone(input)};
  w.target=K.dec(z.mass);
  const loaded=w.rows.some(r=>!empty(r));
  if(!loaded)return {z,loaded};
  const t=candidate15(book,w);
  if(!t?.r.after)throw Error('Указанные партии не дают подходящего баланса. Проверьте состав и запасы.');
  return {z:t.r.after,loaded,r:t.r,exact:t.exact};
}
// Дополнительная партия с известным составом. Проверяем всю смесь, включая округлённые навески.
function dilute15(book,v,lot){
  const base=clone(v);delete base.pick;
  const original=base.rows.filter(r=>!empty(r));
  check(original.length>0&&original.length<M.limRows,'Проверьте количество исходных партий.');
  const w=add(base,[M.validateLot(clone(lot))]);
  const index=w.rows.length-1;
  check(K.scope(book,base).common===K.scope(book,w).common,'При добавлении меняется учёт угара. Проверьте параметры.');
  for(const r of w.rows)delete r.outside;
  w.rows[index].outside=true;w.goal='own';
  const selected=candidate15(book,w);
  check(selected,'С этой партией пока нет подходящего сочетания по всем элементам, запасу и шагу весов.');
  const {r}=selected,piece=r.used.find(q=>q.i===index);
  check(piece?.x>1e-8&&r.used.some(q=>q.i!==index&&q.x>1e-8),'Для этих условий не удалось сохранить часть исходного сырья в смеси.');
  const rawSi=r.analysis.find(q=>q.id==='Si');
  check(rawSi,'Проверьте кремний.');
  return {...selected,piece,rawSi};
}

const api={candidate15,closer15,variant15,dilute15,deviation15,assemble,rank,review,readySet,metrics,explain,recipePool,recipeJobs,testRecipe,confirmRecipe,missingFactors,searchSets,trySet,sources,lot,collect,merge,add,alloys,compare,facts,transfer,roles,names,empty};
if(node)module.exports=api;else root.Shop=api;
})(globalThis);

