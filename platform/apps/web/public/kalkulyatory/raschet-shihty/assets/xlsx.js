/* Экспорт без зависимостей. Файлы Open XML помещаются в ZIP без сжатия. */
(function () {
  'use strict';
  const encode = s => new TextEncoder().encode(s);
  function crc32(data) {
    let c = 0xffffffff;
    for (const byte of data) {
      c ^= byte;
      for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
    return (c ^ 0xffffffff) >>> 0;
  }
  function bytes(...fields) {
    const out = new Uint8Array(fields.reduce((n,f) => n + f[0],0));
    const view = new DataView(out.buffer);
    let offset = 0;
    for (const [length, value] of fields) {
      if (length === 2) view.setUint16(offset, value, true);
      else view.setUint32(offset, value, true);
      offset += length;
    }
    return out;
  }
  const u = n => [2,n], d = n => [4,n];
  function archive(files) {
    const payload = [], index = [];
    let pos = 0, size = 0;
    const now = new Date();
    const time = now.getHours()*2048+now.getMinutes()*32+(now.getSeconds()>>1);
    const date = (now.getFullYear()-1980)*512+(now.getMonth()+1)*32+now.getDate();
    for (const [path,xml] of Object.entries(files)) {
      const name = encode(path), data = encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + xml);
      const base = [u(20),u(0),u(0),u(time),u(date),d(crc32(data)),d(data.length),d(data.length),u(name.length),u(0)];
      const header = bytes(d(0x04034b50),...base);
      const entry = bytes(d(0x02014b50),u(20),...base,u(0),u(0),u(0),d(0),d(pos));
      payload.push(header,name,data);
      index.push(entry,name);
      pos += header.length + name.length + data.length;
      size += entry.length + name.length;
    }
    const n = Object.keys(files).length;
    const end = bytes(d(0x06054b50),u(0),u(0),u(n),u(n),d(size),d(pos),u(0));
    return new Blob([...payload,...index,end], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }
  // Идентификаторы формата XML. Сеть при выгрузке не используется.
  const ns = 'http://schemas.openxmlformats.org/';
  const sheetNS = ns+'spreadsheetml/2006/main';
  const docNS = ns+'officeDocument/2006/relationships';
  const relNS = ns+'package/2006/relationships';
  const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const safe = s => String(s).replace(/_x[0-9a-f]{4}_/gi,x => '_x005F_'+x.slice(1))
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const col = n => String.fromCharCode(65+n);
  function cell(v, r, c, estimate = false) {
    const id = col(c)+(r+1);
    if (v == null) return '<c r="'+id+'"/>';
    if (typeof v === 'number') return '<c r="'+id+'" t="n" s="'+(Number.isInteger(v)?0:estimate?3:2)+'"><v>'+v+'</v></c>';
    return '<c r="'+id+'" t="inlineStr" s="'+(r ? 0 : 1)+'"><is><t xml:space="preserve">'+safe(v)+'</t></is></c>';
  }
  function worksheet({rows,widths,name,heat22=false}) {
    const extent = 'A1:'+col(widths.length-1)+rows.length;
    const cols = widths.map((w,i) => '<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('');
    const body = rows.map((row,r) => {
      const lines = Math.max(1,...row.map((v,i) => typeof v === 'string' ? Math.ceil(v.length/(widths[i]*.71)) : 1));
      const height = heat22?(r?5+15*lines:10+15*lines):name==='Задание'?(r?4+15*lines:28):(r?12+17*lines:58);
      return '<row r="'+(r+1)+'" ht="'+height+'" customHeight="1">'+row.map((v,c)=>cell(v,r,c,false)).join('')+'</row>';
    }).join('');
    return '<worksheet xmlns="'+sheetNS+'"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="'+extent+'"/>'+
      '<sheetViews><sheetView workbookViewId="0"><pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>'+
      '<cols>'+cols+'</cols><sheetData>'+body+'</sheetData><autoFilter ref="'+extent+'"/>'+
      '<pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.2" footer="0.2"/>'+
      '<pageSetup orientation="'+((name==='Задание'||(heat22&&widths.length<=2))?'portrait':'landscape')+'" paperSize="9" fitToWidth="1" fitToHeight="'+((name==='Задание'||(heat22&&rows.length<=22))?1:0)+'"/></worksheet>';
  }
  function styles() {
    const base = 'borderId="0" xfId="0" applyAlignment="1"';
    return '<styleSheet xmlns="'+sheetNS+'"><numFmts count="2"><numFmt numFmtId="164" formatCode="0.0########"/><numFmt numFmtId="165" formatCode="0.0##"/></numFmts>'+
      '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>'+
      '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF12647A"/><bgColor indexed="64"/></patternFill></fill></fills>'+
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'+
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4">'+
      '<xf '+base+' fontId="0" fillId="0" numFmtId="0"><alignment wrapText="1" vertical="center"/></xf>'+
      '<xf '+base+' fontId="1" fillId="2" numFmtId="0" applyFill="1" applyFont="1"><alignment wrapText="1" vertical="center"/></xf>'+
      '<xf '+base+' fontId="0" fillId="0" numFmtId="164" applyNumberFormat="1"><alignment vertical="center"/></xf>'+
      '<xf '+base+' fontId="0" fillId="0" numFmtId="165" applyNumberFormat="1"><alignment vertical="center"/></xf>'+
      '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  }
  window.meltWorkbook = function(tabs){
    const rel = (id,kind,path) => '<Relationship Id="rId'+id+'" Type="'+docNS+'/'+kind+'" Target="'+path+'"/>';
    const part = (name,type) => '<Override PartName="/xl/'+name+'.xml" ContentType="'+mime+type+'+xml"/>';
    const files = {
      '[Content_Types].xml':'<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
        '<Default Extension="xml" ContentType="application/xml"/>'+part('workbook','sheet.main')+part('styles','styles')+
        tabs.map((t,i) => part('worksheets/sheet'+(i+1),'worksheet')).join('')+'</Types>',
      '_rels/.rels':'<Relationships xmlns="'+relNS+'">'+rel(1,'officeDocument','xl/workbook.xml')+'</Relationships>',
      'xl/workbook.xml':'<workbook xmlns="'+sheetNS+'" xmlns:r="'+docNS+'"><bookViews><workbookView/></bookViews><sheets>'+
        tabs.map((t,i) => '<sheet name="'+t.name+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>',
      'xl/_rels/workbook.xml.rels':'<Relationships xmlns="'+relNS+'">'+tabs.map((t,i) => rel(i+1,'worksheet','worksheets/sheet'+(i+1)+'.xml')).join('')+
        rel(tabs.length+1,'styles','styles.xml')+'</Relationships>',
      'xl/styles.xml':styles()
    };
    tabs.forEach((t,i) => {files['xl/worksheets/sheet'+(i+1)+'.xml'] = worksheet(t);});
    return archive(files);
  };
})();
