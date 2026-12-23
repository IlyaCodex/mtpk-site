'use strict';
let ready;
function binary(payload){return Uint8Array.from(atob(payload),c=>c.charCodeAt(0))}
async function boot({glue,wasm,db}){
  const url=URL.createObjectURL(new Blob([binary(glue)],{type:'text/javascript'}));
  try{
    const {default:load}=await import(url);
    const compiled=await WebAssembly.compile(binary(wasm));
    const module=await load({instantiateWasm(imports,accept){
      const instance=new WebAssembly.Instance(compiled,imports);
      accept(instance,compiled);return instance.exports;
    },print:()=>{},printErr:()=>{}});
    return {module,db:new TextDecoder('windows-1252').decode(binary(db))};
  }finally{URL.revokeObjectURL(url)}
}
function solve({module:m,db},input){
  const id=m._CreateIPhreeqc();
  if(id<0)throw Error('engine');
  function call(fn,s){
    const len=m.lengthBytesUTF8(s)+1,ptr=m._malloc(len);
    try{m.stringToUTF8(s,ptr,len);if(fn(id,ptr)!==0)throw Error('solver')}
    finally{m._free(ptr)}
  }
  try{
    call(m._LoadDatabaseString,db);
    m._SetSelectedOutputStringOn(id,1);
    call(m._RunString,input);
    const warning=m.UTF8ToString(m._GetWarningString(id));
    const table=m.UTF8ToString(m._GetSelectedOutputString(id)).trim().split(/\r?\n/).filter(s=>s.trim());
    const keys=table.shift().split('\t').map(s=>s.trim()).filter(Boolean);
    const selectedOutput=table.map(line=>{
      const vs=line.split('\t').map(s=>s.trim());
      return Object.fromEntries(keys.map((k,i)=>[k,vs[i]!==''&&Number.isFinite(+vs[i])?+vs[i]:vs[i]]));
    });
    return {warning,selectedOutput};
  }finally{m._DestroyIPhreeqc(id)}
}
self.onmessage=async({data})=>{
  try{
    if(data.code)ready=boot(data.code);
    const env=await ready;
    self.postMessage({job:data.job,result:solve(env,data.input)});
  }catch(e){self.postMessage({job:data.job,error:e.message==='solver'?'solver':'engine'})}
};
