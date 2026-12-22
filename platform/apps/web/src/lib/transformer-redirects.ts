// Материалы Тianhua перенесены в карточки, расчёты и опросный лист.
const targets = new Map([
  ['dlya-indukcionnyh-pechej', '/products/transformatory/preobrazovatelnye/'],
  ['dokumenty', '/products/transformatory/ktp/#request'],
  ['gabarity-i-massa', '/products/transformatory/maslyanye/'],
  ['ispytaniya', '/products/transformatory/ktp/#section-6'],
  ['kak-vybrat', '/kalkulyatory/#transformatory:start'],
  ['o-zavode', '/products/transformatory/'],
  ['po-obektam', '/kalkulyatory/#transformatory:start'],
  ['podbor', '/products/transformatory/ktp/#request'],
  ['postavka-i-garantiya', '/products/transformatory/ktp/#section-5'],
  ['priemka', '/products/transformatory/ktp/#section-6'],
  ['proektirovanie-i-podklyuchenie', '/products/transformatory/ktp/#section-4'],
  ['proektirovshchikam', '/kalkulyatory/#transformatory'],
  ['proizvodstvo', '/products/transformatory/ktp/#section-3'],
  ['servis-i-zapchasti', '/products/transformatory/ktp/#request-options'],
  ['terminy', '/kalkulyatory/#transformatory'],
  ['zvezda-treugolnik-nejtral', '/products/transformatory/silovye/'],
]);

export function transformerRedirect(path: string, search: string) {
  const slug = path.match(/^\/products\/transformatory\/([^/]+)\/?$/)?.[1];
  const target = slug && targets.get(slug);
  if (!target) return;
  const [page, anchor] = target.split('#');
  return page + search + (anchor ? '#' + anchor : '');
}
