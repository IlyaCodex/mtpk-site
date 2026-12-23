/* Собственный двухфазный симплекс-метод. Задача min c·x при Ax ≤ b, x ≥ 0.
   Для одинакового шага взвешивания добавляется поиск по методу ветвей и границ. */
(function(root){
'use strict';
const dot=(a,b)=>a.reduce((s,v,j)=>s+v*b[j],0);
const numerical=()=>{throw new Error('Не удалось надёжно решить систему. Проверьте единицы, точность и близкие ограничения.');};
function linear(constraints,c){
  const n=c.length, rows=[];
  for(const {a,b} of constraints){
    const scale=Math.max(0,...a.map(Math.abs));
    if(scale<1e-13){if(b < -1e-10)return null; continue;}
    const k=b<0?-1:1;
    rows.push({a:a.map(x=>x*k/scale),b:b*k/scale,k});
  }
  const m=rows.length, real=n+m;
  const dim=real+rows.filter(r=>r.k<0).length;
  let fresh=real;
  const basis=[],t=rows.map(({a,b,k},i)=>{
    const r=new Float64Array(dim+1);
    r.set(a);r[n+i]=k;r[dim]=b;
    if(k>0)basis.push(n+i);
    else{r[fresh]=1;basis.push(fresh++);}
    return r;
  });
  const pivot=(i,j)=>{
    const v=t[i],z=v[j];
    if(Math.abs(z)<1e-13)numerical();
    for(let h=0;h<=dim;h++)v[h]/=z;
    v[j]=1;
    for(let o=0;o<t.length;o++){
      if(o===i)continue;
      const w=t[o],factor=w[j];
      if(!factor)continue;
      for(let h=0;h<=dim;h++)w[h]-=v[h]*factor;
      w[j]=0;
      if(w[dim]<0 && w[dim]>-1e-8)w[dim]=0;
    }
    basis[i]=j;
  };
  // По правилу Бланда при равенстве выбирается младший номер переменной.
  function minimize(cost,end){
    for(let it=0;it<2000;it++){
      const rc=Float64Array.from(cost);
      for(let i=0;i<t.length;i++){
        const w=cost[basis[i]];
        if(w)for(let j=0;j<end;j++)rc[j]-=w*t[i][j];
      }
      let enter=-1;
      for(let j=0;j<end;j++)if(rc[j]<-1e-11 && !basis.includes(j)){enter=j;break;}
      if(enter<0)return;
      let leave=-1,best=Infinity;
      for(let i=0;i<t.length;i++){
        const r=t[i];
        if(r[enter]<=1e-12)continue;
        const v=Math.max(0,r[dim])/r[enter];
        if(v<best-1e-11 || (Math.abs(v-best)<=1e-11 && basis[i]<basis[leave])){
          best=v;leave=i;
        }
      }
      if(leave<0)numerical();
      pivot(leave,enter);
    }
    numerical();
  }
  if(dim>real){
    const one=new Float64Array(dim);one.fill(1,real);
    minimize(one,dim);
    for(let i=t.length-1;i>=0;i--){
      if(basis[i]<real)continue;
      if(t[i][dim]>1e-8)return null;
      t[i][dim]=0;
      const j=t[i].findIndex((v,h)=>h<real&&Math.abs(v)>1e-10&&!basis.includes(h));
      if(j>=0)pivot(i,j);
      else{t.splice(i,1);basis.splice(i,1);}
    }
  }
  const cost=new Float64Array(real);
  const p=Math.max(1,...c.map(Math.abs));
  cost.set(c.map(x=>x/p));minimize(cost,real);
  const x=Array(n).fill(0);
  for(let i=0;i<t.length;i++)if(basis[i]<n)x[basis[i]]=Math.max(0,t[i][dim]);
  if(!x.every(Number.isFinite)||constraints.some(({a,b})=>dot(a,x)>b+1e-7*Math.max(1,...a.map(Math.abs))))numerical();
  return {x,score:dot(c,x)};
}
function discrete(constraints,c,unit,initial,deadline=Infinity){
  if(!unit)return {...initial,exact:true,nodes:1};
  const stack=[{bounds:[],sol:initial}];
  let best=null,nodes=1;
  const started=Date.now();
  while(stack.length && nodes<1100 && Date.now()-started<550 && Date.now()<deadline){
    // Сначала проверяем ветвь с наименьшей нижней оценкой затрат.
    let preferred=stack.length-1;
    for(let i=preferred-1;i>=0;i--)if(stack[i].sol.score<stack[preferred].sol.score-1e-9)preferred=i;
    const {bounds,sol:r}=stack.splice(preferred,1)[0];
    const problem=constraints.concat(bounds);
    if(best && r.score>=best.score-1e-9)break;
    let id=-1,maxGap=-1;
    r.x.forEach((v,j)=>{
      const q=v/unit, gap=Math.abs(q-Math.round(q));
      const priority=gap/Math.sqrt(1+q);
      if(gap>1e-7 && priority>maxGap){id=j;maxGap=priority;}
    });
    if(id<0){
      const x=r.x.map(v=>Math.round(v/unit)*unit);
      if(problem.some(({a,b})=>dot(a,x)>b+1e-8*Math.max(1,...a.map(Math.abs))))numerical();
      best={x,score:dot(c,x)};
      continue;
    }
    const next=r.x[id]/unit, k=Math.floor(next);
    const u=c.map((_,j)=>j===id?1:0);
    const low={a:u,b:k*unit},high={a:u.map(v=>-v),b:-(k+1)*unit};
    for(const edge of (next-k<.5?[high,low]:[low,high])){
      const probe=linear(problem.concat(edge),c);nodes++;
      if(probe&&(!best||probe.score<best.score-1e-9))stack.push({bounds:bounds.concat(edge),sol:probe});
    }
  }
  if(!best)return {none:true,exact:!stack.length,nodes};
  return {...best,exact:stack.every(s=>s.sol.score>=best.score-1e-9),nodes};
}
const api={linear,discrete,dot};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.MeltSolver=api;
})(globalThis);

