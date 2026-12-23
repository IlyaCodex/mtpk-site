/* Локальный импорт числового протокола. Файл программы спектрометра не исполняется. */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports;
const M=node?require('./math.js'):root.Melt,K=node?require('./rates.js'):root.MeltRates;
const ensure=(ok,msg)=>{if(!ok)throw Error(msg);};
const symbols=new Map(Object.entries(M.names).flatMap(([k,v])=>[[k.toLowerCase(),k],[v.toLowerCase(),k]]));
const title=x=>String(x??'').trim().replace(/\u00a0/g,' ');
function column(a){
  const raw=title(a),name=raw.toLowerCase().replace(/[\s(),\[\]%._/-]|масс|мас|wt|mass|ppm/g,'');
  const id=symbols.get(name);
  if(!id)return {raw};
  const ppm=/ppm/i.test(raw);
  ensure(!(ppm&&raw.includes('%')),'Неясные единицы для '+id+'.');
  return {id,raw,ppm,percent:raw.includes('%')};
}
function textRows(source){
  const lines=source.replace(/^\uFEFF/,'').split(/\r\n?|\n/).map(s=>s.trimEnd()).filter(s=>s.trim());
  ensure(lines.length&&lines.length<=502,'Нужны заголовки и от 1 до 500 строк анализа.');
  if(lines.length===1&&/[=:]/.test(lines[0])){
    const bits=lines[0].split(/[;\t]+/).filter(a=>a.trim()).map(a=>a.split(/\s*[=:]\s*/));
    ensure(bits.every(a=>a.length===2),'Разделяйте пары «элемент=число» точкой с запятой.');
    return [bits.map(a=>a[0]),bits.map(a=>a[1])];
  }
  const head=lines[0],sep=head.includes('\t')?'\t':head.includes(';')?';':head.includes(',')?',':null;
  return lines.map(line=>{
    if(!sep)return line.trim().split(/\s+/);
    let buf='',quoted=false;const fields=[];
    for(let i=0;i<line.length;i++){
      const ch=line[i];
      if(ch==='"'){
        if(quoted&&line[i+1]==='"'){buf+='"';i++;}else quoted=!quoted;
      }else if(ch===sep&&!quoted){fields.push(buf);buf='';}
      else buf+=ch;
    }
    ensure(!quoted,'Незакрытые кавычки.');fields.push(buf);return fields;
  });
}
function header(rows){
  ensure(rows.length>=2&&rows.length<=501,'Поместите названия элементов в первую строку и значения под ними.');
  const first=Array.from(rows[0],column),known=first.filter(x=>x.id);
  ensure(first.length<=128&&known.length,'Не найдены названия элементов в первой строке. Пример — C;Mn;Si.');
  ensure(new Set(known.map(x=>x.id)).size===known.length,'Элемент указан повторно. Оставьте одно измерение для каждого элемента.');
  const ignored=first.filter(x=>!x.id&&x.raw).map(x=>x.raw.slice(0,32));
  return {first,ignored};
}
function sample(rows,no,els){
  const {first,ignored}=header(rows),row=rows[no];
  ensure(row&&row.length<=first.length,'Лишние столбцы. При десятичной запятой используйте табуляцию или точку с запятой.');
  const data={},raw={},units={};let sum=0;
  first.forEach(({id,ppm,percent},i)=>{
    if(!id)return;
    const s=title(row[i]);if(!s)return;
    const t=s.match(/^((?:\d{1,9}(?:[.,]\d{1,9})?|[.,]\d{1,9}))\s*(%|ppm)?$/i);
    ensure(t,id+' — нужно одно число без знаков предела. Проверьте единицы.');
    const unit=t[2]?.toLowerCase();
    ensure(!(unit==='%'&&ppm||unit==='ppm'&&percent),id+' — единицы строки и столбца различаются.');
    const perM=unit==='ppm'||ppm;
    const x=Number(t[1].replace(',','.'))/(perM?10000:1);
    ensure(x<=100&&Math.abs(x-Number(x.toFixed(6)))<1e-12,id+' — в процентах допустимо от 0 до 100 и до шести знаков после запятой.');
    data[id]=K.dec(x);sum+=x;raw[id]=s;units[id]=perM?'ppm':'%';
  });
  ensure(Object.keys(data).length,'В строке нет числовых содержаний.');
  ensure(sum<=100+1e-8,'Сумма распознанных содержаний превышает 100 %. Сверьте единицы.');
  const ids=els.map(e=>e.id);
  return {data,raw,units,ignored,missing:ids.filter(id=>!Object.hasOwn(data,id)),other:Object.keys(data).filter(id=>!ids.includes(id))};
}
function apply(v,idx,a){
  ensure(a.missing.length===0,'Не хватает данных по '+a.missing.join(', ')+'. Заполните протокол, чтобы не смешать разные пробы.');
  const w=structuredClone(v);
  if(idx<0)ensure(w.process!=='clean','Для пробы выберите доводку или плавку с остатком.');
  for(const e of w.els){
    const value=a.data[e.id];
    ensure(value!==undefined,'Пропущен элемент '+e.id+'.');
    if(idx<0)e.initial=value;
    else w.rows[idx].chem[w.els.indexOf(e)].value=value;
  }
  // Предыдущие измерения не переходят в другие столбцы после смены марки.
  for(const [id,z] of Object.entries(w.inactive)){
    if(idx<0)z.initial='';
    else z.chem[idx].value='';
  }
  return w;
}
async function xlsx(bytes){
  const dv=new DataView(bytes),u16=i=>dv.getUint16(i,true),u32=i=>dv.getUint32(i,true);
  const dec=new TextDecoder('utf-8',{fatal:true});
  let pos=bytes.byteLength-22;
  while(pos>=0&&pos>=bytes.byteLength-65557&&u32(pos)!==0x06054b50)pos--;
  ensure(pos>=0&&u32(pos)===0x06054b50,'Ожидается книга XLSX без пароля.');
  const count=u16(pos+10);let j=u32(pos+16);
  const entries=new Map();
  ensure(count<700,'Слишком много файлов в книге.');
  for(let n=0;n<count;n++){
    ensure(u32(j)===0x02014b50,'Повреждён архив XLSX.');
    const len=u16(j+28),path=dec.decode(new Uint8Array(bytes,j+46,len));
    ensure(!entries.has(path),'Повтор файла в архиве Excel.');
    entries.set(path,{m:u16(j+10),crc:u32(j+16),size:u32(j+24),zip:u32(j+20),at:u32(j+42),enc:u16(j+8)&1});
    j+=46+len+u16(j+30)+u16(j+32);
  }
  async function xml(path){
    const e=entries.get(path);
    ensure(e&&!e.enc&&e.size<4000000&&[0,8].includes(e.m)&&u32(e.at)===0x04034b50,'Сохраните небольшой лист в обычном XLSX или CSV.');
    const k=e.at+30+u16(e.at+26)+u16(e.at+28);
    let stream=new Blob([new Uint8Array(bytes,k,e.zip)]).stream();
    if(e.m===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'));
    const reader=stream.getReader(),buf=new Uint8Array(e.size);let at=0;
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      if(at+value.length>e.size){await reader.cancel();throw Error('Не совпадает размер листа.');}
      buf.set(value,at);at+=value.length;
    }
    let crc=-1;
    for(const byte of buf){
      crc^=byte;
      for(let z=0;z<8;z++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
    }
    ensure((~crc>>>0)===e.crc,'Данные листа повреждены. Сохраните книгу заново.');
    const x=dec.decode(buf);
    ensure(at===e.size&&!/<!DOCTYPE|<!ENTITY/i.test(x),'Не удалось прочитать структуру XLSX.');
    const doc=new DOMParser().parseFromString(x,'application/xml');
    ensure(!doc.querySelector('parsererror'),'Повреждена книга.');
    return doc;
  }
  const all=(el,k)=>Array.from(el.getElementsByTagNameNS('*',k));
  const wb=await xml('xl/workbook.xml'),s=all(wb,'sheet')[0];
  ensure(s&&(!s.getAttribute('state')||s.getAttribute('state')==='visible'),'Сделайте первый лист видимым.');
  const rid=s.getAttribute('r:id')||Array.from(s.attributes).find(a=>a.localName==='id')?.value;
  const rel=all(await xml('xl/_rels/workbook.xml.rels'),'Relationship').find(r=>r.getAttribute('Id')===rid);
  const target=rel?.getAttribute('Target')||'';
  const path=target.startsWith('/')?target.slice(1):'xl/'+target;
  ensure(/^xl\/worksheets\/sheet\d+\.xml$/.test(path),'Первым должен быть обычный лист с таблицей.');
  const strings=entries.has('xl/sharedStrings.xml')?all(await xml('xl/sharedStrings.xml'),'si').map(x=>x.textContent):[];
  const pct=new Set();
  if(entries.has('xl/styles.xml')){
    const styles=await xml('xl/styles.xml'),stylesX=all(styles,'cellXfs')[0];
    const formats=new Set(['9','10',...all(styles,'numFmt').filter(n=>n.getAttribute('formatCode')?.includes('%')).map(n=>n.getAttribute('numFmtId'))]);
    if(stylesX)all(stylesX,'xf').forEach((n,i)=>{if(formats.has(n.getAttribute('numFmtId')))pct.add(i);});
  }
  const sheet=await xml(path),rows=[];
  for(const line of all(sheet,'row')){
    ensure(rows.length<502,'Оставьте на листе до 500 проб.');
    const row=[];
    for(const cell of all(line,'c')){
      const id=cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0];
      ensure(id&&all(cell,'f').length===0,'Импортируйте значения без формул.');
      const idx=[...id].reduce((v,c)=>v*26+c.charCodeAt(0)-64,0)-1;
      ensure(idx<128,'Слишком много столбцов.');
      const type=cell.getAttribute('t'),v=all(cell,'v')[0]?.textContent??'';
      let x=type==='inlineStr'?cell.textContent:type==='s'?strings[Number(v)]:v;
      if(v&&(!type||type==='n')&&pct.has(Number(cell.getAttribute('s')))){
        ensure(Number.isFinite(Number(v)),'Проверьте процентный формат.');
        x=String(+((Number(v)*100).toFixed(10)))+'%';
      }
      row[idx]=x??'';
    }
    if(row.some(x=>title(x)))rows.push(row);
  }
  return rows;
}
async function load(file){
  ensure(file.size>0&&file.size<=2000000,'Допустимый размер файла от 1 байта до 2 МБ.');
  const bytes=await file.arrayBuffer();
  if(/\.xlsx$/i.test(file.name))return xlsx(bytes);
  ensure(/\.(csv|tsv|txt)$/i.test(file.name),'Подойдут XLSX, CSV, TSV и TXT.');
  let x;
  try{x=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
  catch{x=new TextDecoder('windows-1251').decode(bytes);}
  ensure(!x.includes('\0'),'Сохраните текст в кодировке UTF-8.');
  return textRows(x);
}
const api={textRows,header,sample,apply,load};
if(node)module.exports=api;else root.Assay=api;
})(globalThis);
