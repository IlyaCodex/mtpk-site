(function(){
'use strict';
const M=window.Melt,f=M.fmt;
const esc=x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const scope='Предварительный баланс. Действует только для введённых элементов и допущений. Обязательны проверка технологом, соблюдение карты плавки и контроль фактической пробы. Порядок загрузки не определяется.';
function notes(r){
  const lines=[];
  if(r.wallText)lines.push(r.wallText);
  if(r.treatmentNotes)lines.push(...r.treatmentNotes);
  if(r.stockText)lines.push(...r.stockText);
  if(r.shiftNote)lines.push(r.shiftNote);
  if(r.comparison)lines.push(r.comparison);
  if(r.demo)lines.push('Учебный пример. Исходные данные условные. Для производства не применять.');
  if(r.selection){
    const g=r.selection;
    lines.push(g.summary,g.about,'Проверка отдельных элементов не подтверждает соответствие всей марке.');
  }
  if(r.heat?.relevant){
    lines.push('Индукционная печь · '+r.heat.title+'. '+r.heat.condition+'.');
    if(r.referenceUsed)lines.push('Справочные значения требуют проверки по плавкам. Ручные правки и карты имеют приоритет.');
    for(const item of new Set(r.used.filter(a=>a.x>0).flatMap(a=>a.chem.filter(q=>q.note).map(q=>q.note+' — '+f(100*q.rec,6)+' %.'))))lines.push(item);
  }
  if(r.pooled){
    lines.push((r.heat.own?'Ручной ввод':'Середина справочного диапазона '+r.heat.range+' %')+'. Угар '+r.heat.loss+' % на всю новую шихту. Индивидуальные выходы не определяются.');
    lines.push('Усвоение считается от исходной массы элемента. Общий выход не применяется к нему повторно.');
  }else if(r.used.some(a=>a.lossBasis)){
    lines.push('Угар — общая потеря массы партии. Усвоение относится к исходной массе элемента. Выход повторно к нему не применяется.');
    for(const a of r.used){
      lines.push(a.name+' · угар '+f((1-a.y)*100,6)+' % · выход '+f(a.y*100,6)+' % · '+a.lossBasis+
        (a.cardTitle?' · '+a.cardTitle:'')+(a.cardRef?' · '+a.cardRef:'')+'.');
    }
  }
  if(r.goal==='margin')lines.push('Запас — наименьший отступ прогноза от границ, делённый на ширину соответствующего двустороннего диапазона. Односторонние условия и точные цели остаются обязательными.');
  if(r.goal==='recycle')lines.push('Максимизируется масса навесок с признаком «Возврат».');
  if(r.recycled>0)lines.push('В возврат включены '+r.used.filter(a=>a.role==='return'&&a.x>0).map(a=>a.name).join(', ')+'.');
  if(!r.exact)lines.push('Поиск ограничен. Сочетание допустимо по введённым данным. Оптимальность не доказана.');
  if(r.used.some(a=>a.source))lines.push('Сверьте справочные пределы с паспортами партий. Вид лома не подтверждает его химический состав.');
  for(const a of r.used){
    if(a.source)lines.push((a.source.startsWith(a.name+' · ')?a.source:a.name+' — '+a.source)+'.');
    if(a.source||a.coupled){
      for(let j=0;j<a.chem.length;j+=4)lines.push('Ввод, % · '+a.given.split(', ').slice(j,j+4).join(' · '));
    }
  }
  if(r.used.some(a=>a.coupled))lines.push('Для расчёта верхние доли ограничены остатком до 100 % с учётом минимумов остальных элементов. Максимумы не складываются.');
  if(!r.step)lines.push('Непрерывные массы. После округления навесок повторите расчёт с шагом ваших весов.');
  if(r.assumed)lines.push('В строках без карты и без заданного выхода принят расчёт без общих потерь. Проверьте допущение.');
  if(r.intervals)lines.push('Содержание задано диапазонами. Проверены нижняя и верхняя оценки при фиксированных коэффициентах.');
  if(!r.cap)lines.push('Фактическую вместимость печи нужно проверить отдельно.');
  if(r.follows)lines.push(r.pooled?'«По общему выходу» — допущение об усвоении элемента на уровне выхода всей новой шихты.':'«По выходу» — допущение об усвоении элемента на уровне выхода этой партии.');
  lines.push('Расчёт выполнен до округления. Стоимость относится только к новым навескам.',scope);
  return lines;
}
function tables(r){
  const head=[['Показатель','Значение','Единица'],['Назначение',r.demo?'Учебный пример. Для производства не применять.':'Предварительная оценка',''],['Этап',r.process,''],['Сплав / марка',r.grade||'Не задано',''],['Плавка и технология',r.ref||'Не указаны',''],['Критерий',M.targets[r.goal],''],['Результат поиска',r.exact?(r.goal==='margin'?'Проверено с точностью 0,01 п. п.':r.goal==='recycle'?'Найден максимум':'Найден минимум'):'Допустимый вариант без подтверждения оптимальности',''],
    ['Исходный металл',r.base,'кг'],...(r.plan?[['Целевая масса',r.target,'кг'],['Допуск массы ±',r.tol,'кг']]:[]),['Предельная масса',r.cap??'Не указана','кг'],['Шаг взвешивания',r.step||'Непрерывный расчёт','кг'],['Масса новых материалов',r.gross,'кг'],['Потери новых материалов',r.loss,'кг'],['Итоговая масса расплава',r.liquid,'кг'],['Стоимость новых материалов',r.cost??'Нет данных','₽']];
  if(r.after){
    const q=r.after,poured=q.lines.reduce((sum,m)=>sum+m.x,0);
    head[8][0]='Цель до обработки';
    head[14][0]='Масса до обработки';
    head[15][0]='Стоимость шихты';
    head.push(['Расчёт обработки',q.spec.estimate?'Предварительно без проверки по карте':'План по карте '+q.spec.ref,''],
      ['Заказ '+(q.before?'до':'после')+' обработки',q.goal,'кг'],['Модификаторы',poured,'кг'],
      ...q.lines.map(m=>[m.title+' · '+m.label,m.x,'кг']),['Прирост массы',q.gain,'кг'],
      ['Потери при обработке',Math.max(0,poured-q.gain),'кг'],['Суммарные потери',r.loss+Math.max(0,poured-q.gain),'кг'],
      ['Масса после обработки',q.end,'кг'],['Отклонение от заказа',Number(q.delta.toFixed(10)),'кг'],
      ['Кремний после обработки от',q.from,'%'],['Кремний после обработки до',q.to,'%']);
  }
  if(r.pick)head.push(['Задано до выбора массы',r.requested,'кг'],['Исходный допуск ±',r.allowed,'кг'],[r.after?'Отклонение до обработки':'Отклонение от задания',r.offset,'кг']);
  if(r.selection){
    head.push(['Основа задания',r.selection.standard,''],['Пределы',r.selection.state,'']);
    if(r.selection.condition)head.push(['Условие',r.selection.condition,'']);
  }
  if(r.heat?.relevant)head.push(['Условия индукционной плавки',r.heat.condition,'']);
  if(r.pooled)head.push(['Угар всей новой шихты',Number(r.heat.loss.replace(',','.')),'%'],['Основание угара',r.heat.own?'Вручную':'Справочно · '+r.heat.range+' %','']);
  head.push(['Собственный возврат',r.recycled,'кг'],['Минимальный отступ от границ интервалов',r.margin??'—','% ширины']);
  const materials=[['Партия','Взвесить, кг','В расплав, кг','Минимум, кг','Запас, кг','Цена, ₽/кг','Сумма, ₽','Выход, %'],...r.used.map(a=>[a.name,a.x,a.net,a.min,a.stock,a.price,a.cost,r.pooled?null:100*a.y])];
  const analysis=[['Элемент','Минимум, %','Максимум, %','Исходно, %','Прогноз от, %','Прогноз до, %','Масса от, кг','Масса до, кг'],...r.analysis.map(e=>[e.id,e.hasLo?e.lo:null,e.hasHi?e.hi:null,r.hasBase?e.initial:null,e.from,e.to,e.kgLo,e.kgHi])];
  const detail=[['Партия','Элемент','От, %','До, %','Усвоение, %','Источник','Вклад от, кг','Вклад до, кг']];
  for(const a of r.used)a.chem.forEach((q,j)=>detail.push([a.name,r.els[j].id,q.lo,q.hi,100*q.rec,q.basis||(q.inherited?'По выходу':'Вручную'),a.x*q.rec*q.lo/100,a.x*q.rec*q.hi/100]));
  if(r.pooled)for(const row of materials){row.splice(7,1);row.splice(2,1);}
  const losses=r.pooled?[['Область','Угар, %','Потери, кг','Выход, %','Основание','Диапазон'],
    ['Новая шихта',Number(r.heat.loss.replace(',','.')),r.loss,100-Number(r.heat.loss.replace(',','.')),r.heat.own?'Вручную':'Справочно',r.heat.own?'':r.heat.range+' %']]:[['Партия','Угар, %','Потери, кг','Выход, %','Основание','Номер или название карты'],
    ...r.used.map(a=>[a.name,(1-a.y)*100,a.x-a.net,100*a.y,a.lossBasis||'Вручную',a.cardRef||''])];
  return [{name:'Задание',widths:[36,57,14],rows:head},{name:'Навески',widths:r.pooled?[34,21,20,20,19,21]:[30,20,20,18,18,18,20,15],rows:materials},{name:'Состав',widths:[17,17,17,17,20,20,19,19],rows:analysis},{name:'Вклад материалов',widths:[30,13,17,17,17,23,20,20],rows:detail},
    {name:'Ограничения',widths:[112],rows:[['Условия расчёта'],...notes(r).map(s=>[s])]},{name:'Угар',widths:[30,16,19,16,21,36],rows:losses}];
}
function print(r){
  if(!r?.ok)return '<p>Нет проверенного результата. Проверьте данные расчёта.</p>';
  const t=tables(r);
  const tr=(row,tag)=>'<tr>'+row.map(x=>'<'+tag+'>'+(x==null?'':typeof x==='number'?f(x,8):esc(x))+'</'+tag+'>').join('')+'</tr>';
  const tbl=(title,rows)=>'<h2>'+title+'</h2><table><thead>'+tr(rows[0],'th')+'</thead><tbody>'+rows.slice(1).map(row=>tr(row,'td')).join('')+'</tbody></table>';
  return '<div class="ph"><img src="assets/logo.png" alt="УралИндуктор"><div>'+new Date().toLocaleDateString('ru-RU')+' · +7 (351) 211-65-97 · info@uralinduktor.ru</div></div>'+
    '<h1>'+(r.plan?'Расчёт шихты':'Доводка по анализу пробы')+'</h1>'+
    '<p><strong>'+(r.demo?'Учебный пример. Для производства не применять.':'Предварительная оценка.')+'</strong> '+esc(r.process)+' · '+esc(r.grade||'Марка не задана')+'</p>'+
    (r.selection?'<p>'+esc([r.selection.standard,r.selection.condition,r.selection.state].filter(Boolean).join(' · '))+'</p>':'')+
    (r.ref?'<p>'+esc(r.ref)+'</p>':'')+
    '<p>'+'Критерий — '+M.targets[r.goal].toLowerCase()+'. Возврат '+f(r.recycled,6)+' кг'+(r.margin!==null?'. Отступ от границ '+f(r.margin,4)+' % ширины диапазона':'')+'. '+(r.exact?'':'Оптимальность не доказана. ')+(r.pick?'Задание '+f(r.requested,6)+(r.allowed?' ± '+f(r.allowed,6):'')+' кг. Для расчёта выбрано '+f(r.target,10)+' кг. Отклонение '+(r.target>r.requested?'+':'')+f(r.offset,10)+' кг. ':r.plan?'Цель '+f(r.target,6)+' ± '+f(r.tol,6)+' кг. ':'')+'Предел по жидкому металлу '+(r.cap?f(r.cap,6)+' кг':'не указан')+'. '+(r.step?'Шаг весов '+f(r.step,6)+' кг.':'Непрерывные навески.')+'</p>'+
    '<p>Исходно '+f(r.base,6)+' кг. Взвесить '+f(r.gross,8)+' кг. Потери '+f(r.loss,8)+' кг. <strong>'+(r.after?'До обработки ':'Итого ')+f(r.liquid,8)+' кг.</strong> '+(r.after?'Стоимость шихты ':'Стоимость материалов ')+(r.cost===null?'не задана':f(r.cost,2)+' ₽')+'.</p>'+
    (r.after?'<p><strong>После обработки по плану '+f(r.after.end,9)+' кг.</strong> Заказ '+(r.after.before?'до':'после')+' обработки '+f(r.after.goal,6)+' кг. Отклонение '+f(r.after.delta,9)+' кг. '+(r.after.spec.estimate?'Предварительно, без проверки по карте.':'Требуется проба.')+'</p>':'')+
    tbl('Навески и доступное сырьё',t[1].rows)+tbl(r.after?'Расчётный состав до обработки':'Расчётный состав',t[2].rows)+tbl(r.pooled?'Угар всей шихты':'Угар по партиям',t[5].rows)+
    '<p>'+esc(scope)+'</p><div class="tail">'+tbl('Состав и усвоение по партиям',t[3].rows)+
    notes(r).slice(0,-1).filter(s=>!s.includes(' · угар ')).map(s=>'<p>'+esc(s)+'</p>').join('')+'</div>';
}
window.MeltReport={esc,notes,tables,print};
})();

