// Браузерное тестирование программы версии 2.0. Запуск: node browser_test.js <html> <каталог вывода>
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const path = require('path'), fs = require('fs');
const [,, html, outDir] = process.argv;
const log = [], errs = [];
const ok = (name, cond, info) => { log.push((cond ? 'ПРОЙДЕН ' : 'ОШИБКА  ') + name + (info ? ' | ' + info : '')); };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b.newContext({ acceptDownloads: true, viewport: { width: 1500, height: 1000 } });
  const pg = await ctx.newPage();
  pg.on('pageerror', e => errs.push('pageerror: ' + e.message));
  pg.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await pg.goto('file://' + path.resolve(html));
  await pg.waitForTimeout(800);
  const tab = async t => { await pg.click(`.tab[data-t="${t}"]`); await pg.waitForTimeout(150); };
  const txt = async () => pg.innerText('#view');
  // 1. Показатели и совместимость
  await tab('sum');
  let t = await txt();
  const npvs = await pg.evaluate(() => SC.map(s => RES.scn[s].ind.npv));
  ok('ЧДД по умолчанию 93,3/168,5/234,2/248,8', ['93,3','168,5','234,2','248,8'].every((x,i)=>npvs[i].toFixed(1).replace('.',',')===x), npvs.map(v=>v.toFixed(4)).join(' / '));
  ok('Карточка запаса по ставке', t.includes('Запас по ставке'));
  const rd = await pg.evaluate(() => rateData(RES));
  ok('ВНД Базового 13,17 %', Math.abs(rd[0].irr*100-13.17)<0.01, (rd[0].irr*100).toFixed(3));
  await pg.screenshot({ path: outDir + '/01_pokazateli.png', fullPage: false });
  // 2. Все вкладки открываются без ошибок
  for (const tt of ['pick','cal','sum','flow','tax','ev','mc','sens','reg','pf','forms','batch','rep','chk','help']) {
    const n0 = errs.length; await tab(tt); const s = await txt(); ok('Вкладка ' + tt + ' открывается', errs.length === n0 && s.length > 50);
  }
  // 3. Проверка расчета и эталоны
  await tab('chk'); t = await txt();
  ok('Эталонные примеры воспроизведены', t.includes('Все эталонные примеры воспроизведены'));
  ok('Нарушений в проверке нет', !t.includes('нарушено'));
  await pg.screenshot({ path: outDir + '/02_proverka.png', fullPage: true });
  // 4. Реестр и отметки влияния
  await tab('reg'); t = await txt();
  ok('Реестр показывает долю тестовых параметров', t.includes('тестовое значение'));
  const notes = await pg.evaluate(() => [...document.querySelectorAll('.fnote')].filter(n => n.textContent).map(n => n.id + ':' + n.textContent));
  ok('Отметки П3 в форме есть', notes.some(n => n.includes('Не влияет')), notes.length + ' отметок; ' + notes.slice(0,3).join(' ; '));
  const inf = await pg.evaluate(() => ({ sel: RES.sel, pev: RES.inf.p_ev, pilot: RES.inf.pilot_share, rem: RES.inf.t7_remount }));
  ok('Вероятности событий не влияют на Базовый', inf.pev.BASE === false && inf.pev.TRL6 === true);
  ok('Опытная инфраструктура не влияет на TRL6 и TRL5', inf.pilot.TRL6 === false && inf.pilot.TRL5 === false && inf.pilot.BASE === true);
  ok('Повторный монтаж не влияет на TRL6 и TRL5', inf.rem.TRL6 === false && inf.rem.TRL5 === false && inf.rem.TRL7 === true, 'выбран ' + inf.sel);
  await pg.selectOption('table.reg tbody tr:nth-child(2) select', 'D');
  await pg.fill('table.reg tbody tr:nth-child(2) input', 'Обоснование инвестиций, раздел 5');
  await pg.press('table.reg tbody tr:nth-child(2) input', 'Tab');
  await tab('reg'); t = await txt();
  ok('Статус параметра сохраняется', (await pg.evaluate(() => JSON.stringify(EXTRA.reg))).includes('Обоснование инвестиций'));
  await pg.screenshot({ path: outDir + '/03_reestr.png' });
  // 5. У1 предупреждение о диапазоне
  await pg.fill('#f_rate', '18'); await pg.click('#run'); await pg.waitForTimeout(300);
  const wr = await pg.innerText('#fn_rate');
  ok('Предупреждение о выходе ставки за проверенный диапазон', wr.includes('вне проверенного диапазона'), wr);
  await pg.fill('#f_rate', '12'); await pg.click('#run'); await pg.waitForTimeout(300);
  ok('Предупреждение снято при 12 %', (await pg.innerText('#fn_rate')).indexOf('вне') < 0);
  // 6. М2: коэффициенты удлинения
  await pg.fill('#f_m2_kd', '1,2; 1,2; 1,2'); await pg.click('#run'); await pg.waitForTimeout(300);
  const tv = await pg.evaluate(() => SC.map(s => RES.scn[s].sch.tv));
  ok('М2 удлинение сдвигает ввод интеграции на 0,17 года', Math.abs(tv[0]-8.0)<1e-9 && Math.abs(tv[2]-6.52)<1e-9, tv.map(v=>v.toFixed(3)).join(' / '));
  const npvM2 = await pg.evaluate(() => SC.map(s => RES.scn[s].ind.npv));
  ok('М2 снижает ЧДД сценариев интеграции и не меняет Базовый', Math.abs(npvM2[0]-npvs[0])<1e-9 && npvM2.slice(1).every((v,i)=>v<npvs[i+1]), npvM2.map(v=>v.toFixed(2)).join(' / '));
  await pg.fill('#f_m2_kc', '1,5; 1,3; 1,1'); await pg.fill('#f_m2_idle', '1; 0,5; 0'); await pg.click('#run'); await pg.waitForTimeout(300);
  await tab('chk'); t = await txt();
  ok('Тождества выполняются при ненулевых М2', !t.includes('нарушено'));
  await tab('flow'); await pg.screenshot({ path: outDir + '/04_potoki_m2.png' });
  await pg.click('#def'); await pg.waitForTimeout(500);
  // 7. М8 остаточная стоимость при коротком горизонте
  await pg.check('#f_resid'); await pg.fill('#f_n_years', '40'); await pg.click('#run'); await pg.waitForTimeout(300);
  const res0 = await pg.evaluate(() => SC.map(s => RES.scn[s].rows.reduce((a,r)=>a+r.resid,0)));
  ok('М8 остаточная стоимость равна нулю при полной амортизации', res0.every(v => v === 0));
  await pg.fill('#f_op_years', '25'); await pg.fill('#f_n_years', '30'); await pg.fill('#f_amort_years', '25'); await pg.click('#run'); await pg.waitForTimeout(300);
  const res1 = await pg.evaluate(() => RES ? SC.map(s => RES.scn[s].rows.reduce((a,r)=>a+r.resid,0)) : document.getElementById('msg').textContent);
  ok('М8 остаточная стоимость положительна при коротком периоде', Array.isArray(res1) && res1.every(v => v > 0), JSON.stringify(res1));
  await tab('chk'); t = await txt(); ok('Тождество амортизации с остаточной стоимостью', !t.includes('нарушено'));
  await pg.click('#def'); await pg.waitForTimeout(500);
  // 8. Чувствительность, торнадо, двухфакторная, пороги
  await tab('sens');
  await pg.click('text=Построить диаграмму влияния'); await pg.waitForTimeout(1500);
  t = await txt();
  ok('Торнадо построено', t.includes('Размах'));
  ok('Двухфакторная таблица построена', t.includes('Двухфакторная таблица'));
  const tf = await pg.evaluate(() => SENSX.F.cells[4][3]);
  const s6 = await pg.evaluate(() => SENSX.scn);
  await pg.click('text=Найти пороговые значения'); await pg.waitForTimeout(15000);
  t = await txt();
  ok('Пороги рассчитаны', t.includes('Смена выбранного сценария') && t.includes('не достигается') || t.includes('ЧДД Базового = 0'));
  const thr = await pg.evaluate(() => SENSX.H.rows.map(r => r.join(' | ')));
  ok('Порог выручки для ЧДД Базового около 306,2', thr[0].includes('306,2'), thr[0]);
  ok('Двухфакторная ячейка 12 %, 100 % равна ЧДД сценария', Math.abs(tf - npvs[['BASE','TRL7','TRL6','TRL5'].indexOf(s6)]) < 1e-9, s6 + ' ' + tf.toFixed(3));
  await pg.screenshot({ path: outDir + '/05_chuvstvitelnost.png', fullPage: true });
  // 9. Выбор, шестикритериальная и парные сравнения
  await pg.selectOption('#f_criterion', 'crit'); await pg.click('#run'); await pg.waitForTimeout(500);
  await tab('pick'); t = await txt();
  ok('Парные сравнения: согласованность 0 для исходных весов', t.includes('отношение согласованности 0,000'));
  ok('Устойчивость к весам выводится', t.includes('выбранный вариант сохраняется'));
  const st = (t.match(/сохраняется в ([\d,]+) %/) || [])[1];
  log.push('         устойчивость к случайным весам: ' + st + ' %');
  await pg.screenshot({ path: outDir + '/06_vybor_ahp.png', fullPage: true });
  await pg.click('#def'); await pg.waitForTimeout(500);
  // 10. План и факт
  await tab('pf');
  await pg.selectOption('#view select >> nth=0', 'КТ-0'); await pg.fill('#view input[type=date]', '2026-01-15'); await pg.fill('#view input[placeholder^="основание"]', 'Прогноз на стадии замысла');
  await pg.click('text=Сохранить текущий расчет как версию');
  await pg.fill('#f_t_inv', '5,5'); await pg.fill('#f_revenue', '330'); await pg.click('#run'); await pg.waitForTimeout(300);
  await tab('pf');
  await pg.selectOption('#view select >> nth=0', 'КТ-2'); await pg.fill('#view input[placeholder^="основание"]', 'Протоколы испытаний TRL6');
  await pg.click('text=Сохранить текущий расчет как версию');
  await pg.click('text=Разложить отклонение'); await pg.waitForTimeout(300);
  t = await txt();
  ok('Две версии сохранены', (await pg.evaluate(() => EXTRA.versions.length)) === 2);
  const ch = await pg.evaluate(() => { const C = chain(Object.assign({}, DEFAULTS, EXTRA.versions[0].inp), Object.assign({}, DEFAULTS, EXTRA.versions[1].inp)); return C.rows.map(r => r.map(c => c && c.html ? c.html : c)); });
  const sumParts = ch.slice(0,-1).reduce((a,r)=>a+parseFloat(String(r[3]).replace(',','.').replace('−','-')),0), tot = parseFloat(String(ch[ch.length-1][3]).replace(',','.').replace('−','-'));
  ok('Цепные подстановки: сумма вкладов равна итогу', Math.abs(sumParts - tot) < 0.02, ch.map(r=>r.join(' | ')).join(' ; '));
  await pg.screenshot({ path: outDir + '/07_plan_fakt.png', fullPage: true });
  // Байес
  await pg.evaluate(() => { EXTRA.bayes.obs[1] = [10, 3]; render(); });
  t = await txt();
  const post = await pg.evaluate(() => (STATE.p_ev[1]*EXTRA.bayes.n0+3)/(EXTRA.bayes.n0+10));
  ok('Байесовское уточнение вероятности TRL6', t.includes(String((post*100).toFixed(2)).replace('.',',')), (post*100).toFixed(2) + ' %');
  // 11. Формы планирования
  await tab('forms');
  await pg.fill('.frm input[type=text] >> nth=0', 'Расходомерный стенд'); await pg.press('.frm input[type=text] >> nth=0', 'Tab');
  t = await txt();
  ok('Раздел для форм содержит КТ-5 и дату ввода', t.includes('КТ-5') && t.includes('Ввод объекта в эксплуатацию'));
  await pg.screenshot({ path: outDir + '/08_formy.png', fullPage: true });
  // 12. Пакетный расчет
  await tab('batch'); await pg.click('text=Добавить текущий набор'); await pg.click('text=Добавить версии плана и факта');
  t = await txt(); ok('Пакетный расчет: три строки', (await pg.evaluate(() => BATCH.length)) === 3);
  // 13. Имитация 1000 прогонов
  await tab('mc'); await pg.selectOption('#view select', '1000'); await pg.click('text=Выполнить прогоны'); await pg.waitForTimeout(3000);
  const mc = await pg.evaluate(() => MCR ? SC.map(s => MCR.scn[s].p50) : null);
  log.push('         имитация 1000 прогонов на текущих данных, медианы: ' + (mc ? mc.map(v=>v.toFixed(1)).join(' / ') : 'нет'));
  ok('Имитация выполнена', !!mc);
  // 14. Выгрузки
  const save = async (sel, name) => { const [d] = await Promise.all([pg.waitForEvent('download'), pg.click(sel)]); const p = outDir + '/' + name; await d.saveAs(p); return p; };
  const px = await save('#xlsxout', 'test_export.xlsx');
  const pd = await save('#docxout', 'test_report.docx');
  const pj = await save('#save', 'test_nabor.json');
  ok('Выгрузка Excel создана', fs.statSync(px).size > 5000);
  ok('Отчет Word создан', fs.statSync(pd).size > 3000);
  const js = JSON.parse(fs.readFileSync(pj, 'utf8').replace(/^﻿/, ''));
  ok('Набор содержит версии и реестр', js._v2 && js._v2.versions.length === 2 && js._version === '2.1');
  // 15. Загрузка из Excel (своя выгрузка и книга модели)
  await pg.click('#def'); await pg.waitForTimeout(400);
  await pg.setInputFiles('#xfile', px); await pg.waitForTimeout(800);
  ok('Загрузка своей выгрузки Excel', (await pg.innerText('#msg')).includes('загружено значений'), await pg.innerText('#msg'));
  const rv = await pg.evaluate(() => [STATE.t_inv, STATE.revenue]);
  ok('Значения из своей выгрузки восстановлены', rv[0] === 5.5 && rv[1] === 330, JSON.stringify(rv));
  await pg.setInputFiles('#xfile', outDir + '/book.xlsx'); await pg.waitForTimeout(1200);
  const m2 = await pg.innerText('#msg');
  const np2 = await pg.evaluate(() => RES ? SC.map(s => RES.scn[s].ind.npv) : null);
  ok('Загрузка листа «Входы» книги модели', m2.includes('загружено значений') && np2 && Math.abs(np2[2]-234.182)<0.001, m2 + ' ; ' + (np2 && np2.map(v=>v.toFixed(3)).join(' / ')));
  // 16. Загрузка набора v1.8
  const v18 = Object.assign({}, await pg.evaluate(() => { const o = {}; Object.keys(DEFAULTS).forEach(k => { if (!k.startsWith('mc_') && !k.startsWith('m2_') && k !== 'resid') o[k] = DEFAULTS[k]; }); o.rate = 0.1; return o; }));
  fs.writeFileSync(outDir + '/nabor_v18.json', JSON.stringify(v18));
  await pg.setInputFiles('#file', outDir + '/nabor_v18.json'); await pg.waitForTimeout(600);
  const np3 = await pg.evaluate(() => RES ? RES.scn.BASE.ind.npv : null);
  ok('Набор версии 1.8 загружается', np3 !== null && Math.abs(np3 - 319.9) < 0.05, String(np3));
  // 17. Отчет
  await pg.click('#def'); await pg.waitForTimeout(400);
  await tab('rep'); await pg.click('#view button.pri'); await pg.waitForTimeout(800);
  const rep = await pg.innerText('#report');
  ok('Отчет содержит новые разделы', ['Реестр исходных данных','Обоснование ставки','Раздел для форм планирования','Лист независимой проверки','версии 2.1'].every(x => rep.includes(x)));
  await pg.pdf ? null : null;
  await pg.screenshot({ path: outDir + '/09_otchet.png' });
  await pg.click('#repclose');
  // 18. Некорректные данные
  await pg.fill('#f_m2_kd', '0,5; 1; 1'); await pg.click('#run'); await pg.waitForTimeout(200);
  ok('Отказ при коэффициенте удлинения меньше 1', (await pg.innerText('#msg')).includes('от 1 до 5'));
  await pg.fill('#f_m2_kd', '1; 1; 1'); await pg.fill('#f_mc_rate', '16; 10'); await pg.click('#run'); await pg.waitForTimeout(200);
  ok('Отказ при обратном диапазоне ставки', (await pg.innerText('#msg')).includes('нижняя граница'));
  await pg.click('#def'); await pg.waitForTimeout(300);
  await tab('help'); await pg.screenshot({ path: outDir + '/10_poryadok.png' });

  // 19. Версия 2.1: заголовок, исправленная книга, лист независимой проверки
  ok('Заголовок версии 2.1', (await pg.innerText('header')).includes('версия программы 2.1'));
  await pg.setInputFiles('#xfile', outDir + '/book21.xlsx'); await pg.waitForTimeout(1500);
  const m21 = await pg.innerText('#msg'); const np21 = await pg.evaluate(() => RES ? SC.map(s => RES.scn[s].ind.npv) : null);
  ok('Загрузка исправленной книги v2.1', m21.includes('загружено значений') && np21 && Math.abs(np21[3]-248.817)<0.001, m21);
  await tab('chk'); t = await txt();
  ok('Лист проверки показывает незавершенную проверку', t.includes('Проверка не завершена'));
  await pg.fill('table.aud >> xpath=preceding::div[contains(@class,"frm")][1]//input[@type="text"]', 'Главный специалист финансового отдела');
  await pg.press('table.aud >> xpath=preceding::div[contains(@class,"frm")][1]//input[@type="text"]', 'Tab');
  await pg.check('table.aud >> xpath=preceding::div[contains(@class,"frm")][1]//input[@type="checkbox"]');
  for (let i = 0; i < 6; i++) { await pg.selectOption(`table.aud tbody tr:nth-child(${i+1}) select`, 'ok'); }
  t = await txt();
  ok('Лист проверки завершен при подтверждении всех объектов', t.includes('расчет допускается к применению'));
  await pg.selectOption('table.aud tbody tr:nth-child(3) select', 'rem'); t = await txt();
  ok('Замечание возвращает статус незавершенной проверки', t.includes('замечаний 1'));
  const px2 = await save('#xlsxout', 'test_export21.xlsx');
  const pd2 = await save('#docxout', 'test_report21.docx');
  ok('Выгрузки версии 2.1 созданы', fs.statSync(px2).size > 5000 && fs.statSync(pd2).size > 3000);
  ok('Ошибок JavaScript нет', errs.length === 0, errs.join(' ; '));
  await b.close();
  fs.writeFileSync(outDir + '/browser_log.txt', log.join('\n') + '\n');
  console.log(log.join('\n'));
})().catch(e => { console.log(log.join('\n')); console.error('СБОЙ ТЕСТА', e); process.exit(1); });
