// Снимки экранных форм программы. Запуск: node skriny.js <html> <каталог>
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path');
const [,, html, out] = process.argv;
const TABS = [['pick','01_Vybor_scenariya'],['cal','02_Kalendarnyy_plan'],['sum','03_Pokazateli'],['flow','04_Godovye_potoki'],['tax','05_Nalogi'],['ev','06_Dorabotka'],['mc','07_Imitaciya'],['sens','08_Chuvstvitelnost'],['reg','09_Reestr_dannyh'],['pf','10_Plan_i_fakt'],['forms','11_Formy_planirovaniya'],['batch','12_Paketnyy_raschet'],['rep','13_Otchet'],['chk','14_Proverka_rascheta'],['help','15_Poryadok_primeneniya']];
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const pg = await (await b.newContext({ viewport: { width: 1600, height: 1000 }, locale: 'ru-RU' })).newPage();
  await pg.goto('file://' + path.resolve(html)); await pg.waitForTimeout(800);
  const tab = async t => { await pg.click(`.tab[data-t="${t}"]`); await pg.waitForTimeout(300); };
  await tab('pf'); await pg.selectOption('#view select >> nth=0', 'КТ-0'); await pg.fill('#view input[type=date]', '2026-01-15');
  await pg.fill('#view input[placeholder^="основание"]', 'Прогноз на стадии замысла'); await pg.click('text=Сохранить текущий расчет как версию');
  await pg.fill('#f_t_inv', '5,5'); await pg.click('#run'); await pg.waitForTimeout(300);
  await tab('pf'); await pg.selectOption('#view select >> nth=0', 'КТ-2'); await pg.fill('#view input[type=date]', '2027-07-01');
  await pg.fill('#view input[placeholder^="основание"]', 'Уточнен календарный план строительства'); await pg.click('text=Сохранить текущий расчет как версию');
  await pg.click('text=Разложить отклонение'); await pg.waitForTimeout(300);
  await pg.click('#def'); await pg.waitForTimeout(600);
  await tab('mc'); await pg.selectOption('#view select', '5000'); await pg.click('text=Выполнить прогоны'); await pg.waitForTimeout(6000);
  await tab('sens'); await pg.click('text=Построить диаграмму влияния'); await pg.waitForTimeout(1500);
  await tab('batch'); await pg.click('text=Добавить текущий набор'); await pg.click('text=Добавить версии плана и факта');
  await tab('forms'); await pg.fill('.frm input[type=text] >> nth=0', 'Инновационное оборудование (пример)'); await pg.press('.frm input[type=text] >> nth=0', 'Tab');
  for (const [t, n] of TABS) {
    await tab(t); await pg.evaluate(() => window.scrollTo(0, 0));
    await pg.screenshot({ path: out + '/' + n + '.png' });
  }
  await tab('sens'); await pg.evaluate(() => { const h = [...document.querySelectorAll('.card h2')].find(e => e.textContent.startsWith('Влияние параметров')); window.scrollTo(0, h.getBoundingClientRect().top + window.scrollY - 110); }); await pg.screenshot({ path: out + '/16_Diagramma_vliyaniya.png' });
  await tab('chk'); const a = await pg.$('table.aud'); await a.scrollIntoViewIfNeeded(); await pg.evaluate(() => window.scrollBy(0, 200)); await pg.screenshot({ path: out + '/17_List_nezavisimoy_proverki.png' });
  await tab('sum'); await pg.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await pg.screenshot({ path: out + '/18_Stavka_i_WACC.png' });
  await pg.evaluate(() => { const x = document.querySelector('aside'); const h = [...x.querySelectorAll('h3')].find(e => e.textContent.startsWith('Влияние совмещения')); window.scrollTo(0,0); h.scrollIntoView({block:'start'}); let p=h.parentElement; while(p){ if(p.scrollTop>0) p.scrollTop-=60; p=p.parentElement; } }); await pg.screenshot({ path: out + '/19_Forma_vvoda_M2_imitaciya.png' });
  await tab('rep'); await pg.click('#view button.pri'); await pg.waitForTimeout(800); await pg.screenshot({ path: out + '/20_Prosmotr_otcheta.png' });
  await b.close(); console.log('ok');
})().catch(e => { console.error(e); process.exit(1); });
