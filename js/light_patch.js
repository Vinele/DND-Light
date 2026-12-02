'use strict';
// v7 REFORGE: замены логики и печати, без зависимости от сервера.
const oldFromFile=fromFile;
const oldSideView=sideView;
const oldHeroExport=exportHero;
const oldWikiEntries=WIKI.slice();
bestBase=function(classid){return {...(LIGHT_STATS[classid]||LIGHT_STATS.fighter)}};
scores=function(h){
 const profile=h.base&&typeof h.base==='object'?h.base:bestBase(h.class);const out={};
 for(const k of Object.keys(ATTR))out[k]=Number(profile[k]??10)+(RACES[h.race]?.bonuses?.[k]||0);
 if(h.race==='human')out[CLASSES[h.class].primary[0]]+=2;
 const prim=CLASSES[h.class]?.primary||['str'];let n=0;
 for(const l of [4,8,12,16,20])if(h.level>=l){let k=prim[n%Math.min(2,prim.length)];out[k]=Math.min(20,out[k]+2);n++}
 return out;
};
hp=function(h){const c=CLASSES[h.class],con=mod(scores(h).con);return Math.max(1,c.die+con+(h.level-1)*(Math.ceil((c.die+1)/2)+con))};
ac=function(h){let d=mod(scores(h).dex),w=mod(scores(h).wis),c=mod(scores(h).con);
 switch(h.class){case'fighter':case'paladin':return 17;case'cleric':return 15;case'barbarian':return 10+d+c;
 case'monk':return 10+d+w;case'sorcerer':return 10+d+(h.subclass===0?2:0);
 case'rogue':case'bard':case'warlock':case'druid':return 11+d;
 case'wizard':return 10+d;default:return 10+d}
};
feats=function(h){
 const race=LIGHT_RACES[h.race],id=h.class;
 const result=[{name:race.title,desc:race.effect,use:race.use,kind:'race',level:1}];
 let sub=LIGHT_SUBCLASSES[id]?.[h.subclass]||LIGHT_SUBCLASSES[id]?.[0];
 if(sub)result.push({name:sub[0],desc:sub[1],use:sub[2],kind:'sub',level:1});
 for(const [level,name,desc,use] of LIGHT_ABILITIES[id]||[])
   if(level<=h.level)result.push({name,desc,use,kind:'class',level});
 return result;
};
useText=function(h,f){return f.use||'По описанию'};
shortFeature=function(f){return f.desc||''};
portrait=function(h){if(h?.customPortrait?.startsWith('data:image/'))return h.customPortrait;
 const id=(h?.race in RACES?h.race:'human')+'_'+(h?.gender==='female'?'female':'male');
 if(h?.class==='enchanter')return 'assets/portraits/enchanter/'+id+'.webp';
 return 'assets/portraits/'+id+'.webp';
};
fromFile=function(raw){
 if(raw.race==='halforc')raw={...raw,race:'orc'};
 if(['halfling','halfelf'].includes(raw.race))throw Error('Эта раса выведена из D&D Light. Открой сохранение в v6 и выбери одну из доступных рас.');
 if(raw.class==='ranger')throw Error('Класс Следопыт выведен из D&D Light. Открой сохранение в v6 и выбери другой класс.');
 let h=oldFromFile(raw);
 if(raw.base&&typeof raw.base==='object'){
   h.base={};for(const k of Object.keys(ATTR))h.base[k]=Math.min(20,Math.max(4,Number(raw.base[k])||10));
 }else h.base=bestBase(h.class);
 if(typeof raw.customPortrait==='string'&&/^data:image\/(png|jpeg|webp);base64,/i.test(raw.customPortrait)&&raw.customPortrait.length<1400000)h.customPortrait=raw.customPortrait;
 return h;
};
const liteDie=(s)=>String(s??'').replace(/(\d*)[кk](20|12|10|8|6|4)\b/giu,(_,n,f)=>(n||'')+'D'+f).replace(/(\d+(?:[.,]\d+)?)\s*м\b/gi,(_,n)=>{let v=Math.round(Number(n.replace(',','.')));return v+' '+(v===1?'клетка':'клеток');});
const liteR=(text)=>String(text||'').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const liteFmt=(n)=>n>=0?'+'+n:String(n);
const lightSpeed=(h)=>LIGHT_RACES[h.race]?.speed||6;
function liteAtk(h){const w=WEAPONS[WEAPON_DEFAULT[h.class]]||{},p=h.class==='monk'||h.class==='enchanter'?'dex':w.type||CLASSES[h.class].primary[0];return {name:h.class==='monk'?'Парные удары':w.name||CLASSES[h.class].weapon,hit:liteFmt(mod(scores(h)[p])+proficiency(h)),damage:h.class==='monk'?`D4${liteFmt(mod(scores(h).dex))} и D4`:liteDie(w.die||w.damage||CLASSES[h.class].damage)+liteFmt(mod(scores(h)[p]))}};
// Безусловные бонусы навыков сразу показаны на листе — их нельзя прибавить дважды.
function lightSkillPassiveBonus(h,skill){
 if(h.class==='druid'&&Number(h.subclass)===0&&skill==='nature')return 2;
 if(h.class==='bard'&&(skill==='persuasion'||skill==='performance'))return 2;
 if(h.class==='bard'&&Number(h.subclass)===0&&(skill==='history'||skill==='arcana'))return 2;
 if(h.class==='wizard'&&skill==='arcana')return 2;
 // Условные бонусы (эльф слышит, плут вскрывает замок, гном чинит)
 // НЕ прибавляем всегда: их точное условие указано на листе.
 return 0;
}
const lightStatsText=(h)=>Object.entries(ATTR).map(([k,name])=>({key:k,name,mod:mod(scores(h)[k]),save:mod(scores(h)[k])+(CLASSES[h.class].saves.includes(k)?proficiency(h):0)}));
function lightResHtml(h,paper=false){
 const arr=lightResourceList(h);
 if(paper){
  const items=arr.map(r=>{
   const short=r.name.replace(/Ячейки (\d+) круга/,(_,n)=>n+' круг').replace('Очки метамагии','Метамагия');
   return `<div class="lite-slot"><b>${esc(short)}</b><span>${Array.from({length:Math.min(r.count,10)},()=>'<i class="lite-box"></i>').join('')}${r.count>10?' × '+r.count:''}</span></div>`;
  }).join('');
  const restores=[...new Set(arr.map(r=>r.restore))].join(', ');
  return `<div class="lite-slot-strip">${items}</div><div class="lite-slot-restore">Восстановление: ${esc(restores)}.</div>`;
 }
 return `<div class="lite-res-grid">${arr.map(r=>`<div class="lite-res"><b>${esc(r.name)}</b><span>${Array.from({length:Math.min(r.count,9)},()=>'<i class="lite-box"></i>').join('')}${r.count>9?' × '+r.count:''}</span><small>Восстановление: ${esc(r.restore)}</small></div>`).join('')}</div>`;
}
sideView=function(){let h=hero;return `<aside class="panel hero-side"><img class="portrait" src="${portrait(h)}" alt="Портрет героя"><div class="pad"><div class="hero-side-name">${esc(h.name)}</div><p class="muted small">${esc(RACES[h.race].name)} · ${esc(CLASSES[h.class].name)} · ${h.level} ур.</p><div class="numbers" style="grid-template-columns:1fr 1fr"><div class="number"><strong>${hp(h)}</strong><small>HP</small></div><div class="number"><strong>${ac(h)}</strong><small>КБ</small></div></div><div class="sidebuttons"><button class="btn sm block" data-act="lite-upload">Загрузить свой портрет</button>${h.customPortrait?'<button class="btn sm block" data-act="lite-resetportrait">Вернуть расовый портрет</button>':''}<button class="btn sm block" data-act="save">Сохранить</button><button class="btn sm block" data-act="export">JSON</button><button class="btn sm block primary" data-act="print">Печать / PDF</button></div></div></aside>`};
mainTab=function(){let h=hero,s=scores(h),atk=liteAtk(h),sub=LIGHT_SUBCLASSES[h.class]?.[h.subclass]||LIGHT_SUBCLASSES[h.class]?.[0];const budget=Object.values(h.base).reduce((a,v)=>a+mod(Number(v)||10),0),cap=Object.values(LIGHT_STATS[h.class]).reduce((a,v)=>a+mod(v),0);
 return `<h2 class="h3">Создание героя</h2><div class="grid2">${field('Имя / прозвище','name',h.name)}${boxLabel('Новое имя','nick','<button class="btn sm" data-act="nick">🎲 Сгенерировать</button>')}${boxLabel('Пол','gender',optionsSelect('gender',[['male','Мужской'],['female','Женский']],h.gender))}${boxLabel('Раса','race',optionsSelect('race',Object.entries(RACES).map(([k,v])=>[k,v.name]),h.race))}${boxLabel('Класс','class',optionsSelect('class',Object.entries(CLASSES).map(([k,v])=>[k,v.name]),h.class))}${boxLabel('Уровень','level',optionsSelect('level',Array.from({length:20},(_,i)=>[String(i+1),'Уровень '+(i+1)]),String(h.level)))}${boxLabel('Прошлая жизнь','background',optionsSelect('background',Object.entries(BACKGROUNDS).map(([k,v])=>[k,v.name]),h.background))}${boxLabel('Мировоззрение','alignment',optionsSelect('alignment',ALIGN.map(a=>[a,a]),h.alignment))}</div>
 <div class="lite-subpanel"><label class="lite-sub-label">Специализация / подкласс — выбирается сразу</label>${optionsSelect('subclass',SUBCLASS[h.class].map((x,i)=>[String(i),x[0]]),String(h.subclass))}<p class="small muted">${esc(sub?.[1]||'')}</p></div>
 <h3 class="h3">Характеристики для D20</h3><p class="help">В колонках только прибавки к D20. При ручной настройке сумма прибавок не может превышать исходный профиль класса (${cap>=0?'+':''}${cap}); минимум две характеристики должны быть отрицательными — это не даёт превратить героя в универсального солдата.</p><div class="lite-points-left">Доступно для распределения: <b>${Math.max(0,cap-budget)}</b> очков</div><div class="lite-attr-editor">${Object.entries(ATTR).map(([k,name])=>`<div class="lite-attr-card"><small>${esc(name)}</small><strong>${liteFmt(mod(s[k]))}</strong><select data-lite-mod="${k}" aria-label="Базовая ${esc(name)}">${Array.from({length:8},(_,i)=>i-3).map(n=>`<option value="${n}" ${mod(h.base[k])===n?'selected':''}>${liteFmt(n)}${RACES[h.race].bonuses[k]?` (раса +1)`:''}</option>`).join('')}</select></div>`).join('')}</div>
 <div class="lite-head-numbers"><div>HP <b>${hp(h)}</b></div><div>КБ <b>${ac(h)}</b></div><div>Инициатива <b>${liteFmt(mod(s.dex))}</b></div><div>Мастерство <b>${liteFmt(proficiency(h))}</b></div><div>Скорость <b>${lightSpeed(h)} кл.</b></div></div>
 <p class="small muted" style="margin-top:8px">Роль: ${esc(CLASSES[h.class].desc)}. Короткий привал — 10 минут в безопасном месте, максимум два за игровой день.</p>${lightResourceList(h).length?`<h3 class="h3">Общие ресурсы</h3><p class="small muted">Здесь только запасы, которые тратятся на разные способности: ци, метамагия или ячейки магии. Умения «1 раз за бой/привал» отмечай у самих умений.</p>${lightResHtml(h)}`:''}
 <div class="note small" style="margin:15px 0"><b>Атака:</b> ${esc(atk.name)} · попадание ${atk.hit} · урон ${esc(atk.damage)}. <b>Обычные действия и фокусы без расхода ресурсов.</b></div>
 <section class="gear-edit"><h3 class="h3">Снаряжение</h3><textarea data-field="equipment">${esc(h.equipment)}</textarea></section>
 <details class="details"><summary>Настроить владения навыками (необязательно)</summary><div class="inside"><div class="subgrid">${Object.entries(SKILLS).map(([id,[name]])=>`<label class="small"><input class="check" type="checkbox" data-skill="${id}" ${h.skills.includes(id)?'checked':''}> ${esc(name)}</label>`).join('')}</div></div></details>`
};
function lightBeastCards(h){
 const v=lightBeastShapes(h);if(!v)return '';
 return `<div class="lite-beast-cards"><div class="lite-beast-card"><b>КОШКА · скрытность и мелкие щели</b><p>HP <strong>${v.cat.hp}</strong> · КБ <strong>${v.cat.ac}</strong> · скорость <strong>${v.cat.speed} клеток</strong></p><p>Скрытность: <strong>D20+${v.cat.stealth}</strong> (вместо обычного бонуса героя). Когти: <strong>D20+${v.cat.hit}</strong> против КБ, при попадании <strong>${v.cat.damage}</strong>.</p></div><div class="lite-beast-card"><b>ВОЛК${Number(h.subclass)===1?' · усилен Кругом луны':''} · бой и след</b><p>HP <strong>${v.wolf.hp}</strong> · КБ <strong>${v.wolf.ac}</strong> · скорость <strong>${v.wolf.speed} клеток</strong></p><p>Скрытность: <strong>D20+${v.wolf.stealth}</strong>. Укус: <strong>D20${liteFmt(v.wolf.hit)}</strong> против КБ, урон <strong>${esc(v.wolf.damage)}</strong>.</p></div></div>`;
}
function lightFeatShort(h,f){
 if(h.class==='druid'&&f.name==='Звериный облик')return 'Превращение: действие, 1 раз до короткого привала, длится 3 твоих хода. Обе формы доступны обоим Кругам.';
 if(h.class==='druid'&&f.name==='Круг луны')return 'Волчья форма усилена (см. карточку). Кошка без изменений.';
 if(h.class==='druid'&&f.name==='Круг земли')return '+2 к Природе уже в навыках; вне боя можешь вырастить маленькое безвредное растение в 1 клетке.';

 if(h.class==='bard'&&f.name==='Искусство говорить')return '+2 к Выступлению и Убеждению уже учтены в листе. Второй раз их не прибавляй.';
 if(h.class==='bard'&&f.name==='Коллегия знаний')return '+2 к Истории и Магии уже учтены в листе. Второй раз их не прибавляй.';
 if(h.class==='rogue'&&f.name==='Вор'){
   const base=mod(scores(h).dex)+(skillSet(h).has('sleight')?proficiency(h):0)+flawModifier(h,'sleight')+2;
   return `При взломе простого замка или карманной краже бросай D20${liteFmt(base)}. Бонус Вора уже включён в это число.`;
 }
 if(h.race==='elf'&&f.name==='Эльфийская чуткость'){
   const base=mod(scores(h).wis)+(skillSet(h).has('perception')?proficiency(h):0)+flawModifier(h,'perception')+2;
   return `Когда нужно услышать что-то, проверка Внимательности D20${liteFmt(base)} (включая +2 эльфа). Тёмное зрение — 12 клеток.`;
 }
 if(h.race==='gnome'&&f.name==='Гномья смекалка'){
   const bonus=mod(scores(h).int)+(skillSet(h).has('investigation')?proficiency(h):0)+flawModifier(h,'investigation')+2;
   return `Починка, разбор и поиск неисправностей механизма: проверка Анализа D20${liteFmt(bonus)} (бонус +2 уже включён). Тёмное зрение — 12 клеток.`;
 }
 if(h.class==='fighter'&&f.name==='Чемпион')return 'Твой удар критический при натуральных 19 или 20 на D20. Критический урон: брось кости урона дважды, прибавь модификатор один раз.';
 if(h.class==='wizard'&&f.name==='Тайная наука'){
  const x=mod(scores(h).int)+(skillSet(h).has('investigation')?proficiency(h):0)+flawModifier(h,'investigation')+2;
  return `Магия +2 уже учтена в списке навыков. Анализ магических предметов: D20${liteFmt(x)} (включая +2).`;
 }

 return liteDie(f.desc);
}
function lightFeatHtml(h,f){
 let body=esc(lightFeatShort(h,f));
 if(h.class==='druid'&&f.name==='Звериный облик'){
  body+=lightBeastCards(h)+`<p class="lite-beast-fine">${esc(lightBeastRules())}</p>`;
 }
 return `<div class="item"><div class="itemline"><b>${esc(f.name)}</b><span class="tag">${esc(f.use||'Без затрат')}</span></div><div class="desc">${body}</div></div>`;
}
magicTab=function(){const h=hero,fs=feats(h),isCaster=Boolean(CLASSES[h.class].spell);return `<h2 class="h3">Умения и магия</h2><p class="muted small">Здесь указаны действия, расходы и точные эффекты. Если бонус уже учтён в характеристиках, прибавлять его повторно не нужно.</p>${fs.map(f=>lightFeatHtml(h,f)).join('')}${isCaster?`<hr class="subtle"><h3 class="h3">Заклинания для листа</h3>${spellTab()}`:''}`};
const liteFullBio=(h,max)=>esc((h.bio||'').replace(/\s+/g,' ').slice(0,max)+((h.bio||'').length>max?'…':''));
function lightPaperFeature(h,f){
 const shape=h.class==='druid'&&f.name==='Звериный облик';
 return `<div class="lite-ability${shape?' lite-shape-feature':''}"><b>${esc(f.name)}</b><i>${esc(f.use)}</i><div class="lite-feat-body">${esc(lightFeatShort(h,f))}${shape?lightBeastCards(h)+`<p class="lite-beast-fine">${esc('HP формы отдельные: при 0 HP возвращаешься в свой облик; оставшийся урон переходит герою. Пока в форме не колдуешь, не говоришь и не пользуешься оружием. Досрочно отменить — бонусное действие.')}</p>`:''}</div></div>`;
}
sheetHtml=function(h){if(!h)return'';
 const s=scores(h),b=proficiency(h),atk=liteAtk(h),fs=feats(h),magic=!!CLASSES[h.class].spell&&(slots(h).some(Boolean)||chosenSpells(h).length>0),selected=chosenSpells(h).sort((a,b)=>a.level-b.level||a.name.localeCompare(b.name,'ru'));
 let html=`<div class="sheet first light-sheet ${h.level>=8?'dense-sheet':''}">
  <header class="lite-paper-head">
    <img class="lite-head-portrait" src="${portrait(h)}" alt="Портрет">
    <div class="lite-paper-main">
      <div class="lite-identity"><div class="tiny dim">D&D LIGHT · ЛИСТ ГЕРОЯ</div><h1>${esc(h.name)}</h1><div>${esc(RACES[h.race].name)} · ${esc(CLASSES[h.class].name)} · уровень ${h.level}</div><div class="tiny dim">${esc(BACKGROUNDS[h.background].name)} · ${esc(h.alignment)}</div></div>
      <div class="lite-paper-quick">${[['Макс. HP',hp(h)],['КБ',ac(h)],['Инициатива',liteFmt(mod(s.dex))],['Мастерство',liteFmt(b)],['Скорость',lightSpeed(h)+' кл.']].map(([n,v])=>`<div><small>${n}</small><b>${v}</b></div>`).join('')}</div>
      <div class="lite-pencil"><span><b>Текущие HP:</b> ________</span><span><b>Временные HP:</b> ________</span><span class="lite-rest">Привал +25% HP: <i class="lite-box"></i><i class="lite-box"></i></span></div>
      ${lightResourceList(h).length?`<section class="lite-paper-res"><h2>Расходуемые ресурсы</h2>${lightResHtml(h,true)}</section>`:''}
    </div>
  </header>
  <div class="lite-paper-cols"><section class="lite-left">
   <h2>Характеристики / спасброски</h2><div class="lite-paper-table"><div class="lite-table-head"><span>Характеристика</span><b>D20</b><b>Спас.</b></div>${lightStatsText(h).map(x=>`<div><span>${esc(x.name)}</span><b>${liteFmt(x.mod)}</b><b>${liteFmt(x.save)}</b></div>`).join('')}</div>
   <h2>Навыки</h2>${Object.entries(SKILLS).map(([id,[name,k]])=>`<div class="prt-row lite-skill"><span>${skillSet(h).has(id)?'●':'○'} ${esc(name)}</span><b>${liteFmt(mod(s[k])+(skillSet(h).has(id)?b:0)+flawModifier(h,id)+lightSkillPassiveBonus(h,id))}</b></div>`).join('')}
   <div class="lite-left-tail"><h2>Предыстория</h2><div class="lite-paper-bio">${liteFullBio(h,245)}<div><b>Идеал:</b> ${esc(h.ideal)}</div><div><b>Связь:</b> ${esc(h.bond)}</div><div><b>Слабость:</b> ${esc(h.weakness)}</div></div>
   <h2>Снаряжение и добыча</h2><div class="lite-equipment">${esc(h.equipment)}</div><div class="lite-loot-lines">${Array.from({length:4},()=>'<div></div>').join('')}</div></div>
  </section><section class="lite-right"><h2>Атака</h2><div class="lite-attack"><b>${esc(atk.name)}</b><span>Попадание ${atk.hit} · урон ${esc(atk.damage)}</span></div>${magic?`<div class="tiny">Магия: попадание ${liteFmt(b+mod(s[CLASSES[h.class].cast]))}, сложность спасброска ${8+b+mod(s[CLASSES[h.class].cast])}</div>`:''}
   <h2>Способности</h2>${fs.map(f=>lightPaperFeature(h,f)).join('')}</section></div>
 </div>`;
 if(magic){html+=`<div class="sheet second light-sheet light-spells ${h.level>=9?'dense-magic':''}"><div class="tiny dim">D&D LIGHT · ${esc(h.name)} · ОТДЕЛЬНЫЙ ЛИСТ МАГИИ</div><h1>Заклинания</h1><div class="lite-sheet-notice">Заговоры бесплатны, но занимают указанное действие. Заклинание расходует ячейку нужного круга. Концентрация: одновременно поддерживается лишь один эффект.</div><section class="lite-paper-res"><h2>Ячейки магии</h2>${lightResHtml(h,true)}</section><div class="lite-spell-head"><b>Круг</b><b>Заклинание</b><b>Как использовать</b></div>${selected.map(sp=>`<div class="lite-spell-row"><b>${sp.level===0?'Заг.':sp.level}</b><strong>${esc(sp.name)}</strong><span>${esc(liteDie(sp.meta))}. ${esc(liteDie(sp.description).slice(0,220))}</span></div>`).join('')}<h2>Новые заклинания / заметки</h2>${Array.from({length:h.level>=9?4:10},()=>'<div class="lite-note-line"></div>').join('')}</div>`}
 return html;
};
// Обновляем вики: свойства и подклассы теперь описывают реально существующие правила.
for(const f of WIKI){
 if(f.id?.startsWith('racefeature:')){let id=f.id.split(':')[1],r=LIGHT_RACES[id];if(r){f.name=r.title;f.sub=r.use;f.body=r.effect;f.example='Эффект уже сформулирован для домашней системы D&D Light.';}}
 if(f.id?.startsWith('class:')){let id=f.id.split(':')[1];if(id in CLASSES){f.body='Роль: '+CLASSES[id].desc+'. Мастерство увеличивается с уровнем. Все активные умения и их ресурсы указаны на листе персонажа.';f.sub='Класс D&D Light';}}
}
for(let i=WIKI.length-1;i>=0;i--){let f=WIKI[i];if(f.id?.startsWith('race:')&&!(f.id.split(':')[1] in RACES)||f.id?.startsWith('class:')&&!(f.id.split(':')[1] in CLASSES)||f.id?.startsWith('racefeature:')&&!(f.id.split(':')[1] in RACES))WIKI.splice(i,1);}
for(const f of WIKI){
 if(f.category==='Заклинания'){f.sub=liteDie(f.sub);f.body=liteDie(f.body);f.example=liteDie(f.example);}
 if(f.category==='Подклассы')f.example='Специализация выбирается при создании героя и доступна с 1 уровня в этой домашней редакции.';
 if(f.id?.startsWith('class:'))f.sub='Класс · D&D Light (кости хитов как ресурс не используются)';
 if(f.id==='core:Кость хитов')f.body='В этой домашней версии кости хитов не используются. Вместо них короткий привал восстанавливает 25% максимальных HP (округли вверх), не чаще двух раз за день. Максимальные HP уже посчитаны по твоему классу.';
}
WIKI.push({id:'lite:basic',name:'D&D Light — правила за столом',category:'Правила',sub:'Домашняя редакция для новичков',body:'Бросок: D20 + модификатор характеристики + мастерство, если владеешь навыком. Спасбросок — сопротивление опасности. Ход: действие, перемещение, при наличии умения — бонусное действие, вне хода бывает реакция. Клетка равна 1 метру. Короткий отдых: восстанови 25% макс. HP (округли вверх), не чаще двух раз между долгими отдыхами. Долгий отдых возвращает ресурсы. Ярость, ци, метамагия и ячейки расходуются только когда прямо указано. Одна общая физическая монета отряда позволяет перебросить D20 ИЛИ заплатить ею торговцу — это взаимозаменяемые траты по домашнему правилу.',example:'Если у героя Сила +3 и мастерство +2 в Атлетике, проверь D20+5. Если сложность 15, успешен результат от 15 и выше.'});
// Справочник должен отвечать теми же цифрами, что и конкретный чарлист.
for(const entry of WIKI){
 if(entry.id==='feature:druid:Звериный облик'){
   entry.body='Оба круга получают кошку и волка. Кошка: HP 5, КБ 13, скорость 7 клеток, Скрытность D20+6 (вместо обычной Скрытности героя), когти D20+3, 1 HP урона. Волк Земли: HP 10, КБ 12, скорость 8, Скрытность D20+2, укус D20+МДР+мастерство, урон D4+МДР. Волк Луны: HP 14, КБ 13, скорость 8, Скрытность D20+2, укус D20+МДР+мастерство, урон D6+МДР. '+lightBeastRules();
   entry.example='Например, друид Круга луны 1 уровня с Мудростью +3 превращается в волка: 14 HP формы, КБ 13, 8 клеток, укус D20+5 и урон D6+3. Когда форма теряет 14 HP, друид снова становится собой; лишний урон получает герой.';
 }
 if(entry.id?.startsWith('sub:druid:')&&entry.id.includes('Круг')){
   entry.body=entry.id.includes('луны')?LIGHT_SUBCLASSES.druid[1][1]+' '+lightBeastRules():LIGHT_SUBCLASSES.druid[0][1]+' '+lightBeastRules();
   entry.example='Круг не запрещает другую форму: оба могут быть кошкой и волком, только волк Круга луны имеет усиленные характеристики.';
 }
}

// Справочник обязан совпадать с рабочими способностями из этой редакции,
// а не со старыми текстами 5e из исходного набора.
for(const f of WIKI){
 if(f.id?.startsWith('feature:')){
  const parts=f.id.split(':'),cid=parts[1],feat=(LIGHT_ABILITIES[cid]||[]).find(x=>x[1]===parts.slice(2).join(':'));
  if(feat){f.body=feat[2];f.sub=feat[3]+' · D&D Light';f.example='Применяй эффект только при указанном условии. Если бонус постоянный, сверь готовую строку навыка на листе героя.';}
 }
 if(f.id?.startsWith('sub:')){
  const parts=f.id.split(':'),cid=parts[1],feat=(LIGHT_SUBCLASSES[cid]||[]).find(x=>x[0]===parts.slice(2).join(':'));
  if(feat){f.body=feat[1];f.sub=feat[2]+' · D&D Light';f.example='Этот подкласс выбирается на первом уровне. Нужные числа находятся в чарлисте.';}
 }
}

// УНИФИЦИРОВАННЫЕ ДОМАШНИЕ СОСТОЯНИЯ: одни и те же правила для листа и справочника.
for(const entry of WIKI){
 if(entry.name && (/отрав/i.test(entry.name)||/^Яд$/i.test(entry.name))){
  entry.body='D&D Light: отравление наносит 2 HP в начале каждого хода отравленного в течение 3 его ходов. После третьего тика заканчивается автоматически. Повторное отравление не складывается: обнови длительность до 3 ходов. Противоядие или очищающее заклинание снимает его немедленно. У дварфа урон от яда снижается на 2 (минимум 0). Без отдельных помех к броскам. Обычная грязь сама по себе НЕ отравляет, если мастер не установил токсичное вещество.';
  entry.example='Гоблин получил отравленную стрелу: в начале трёх своих ходов он теряет по 2 HP (всего 6). Если выпил противоядие после первого хода, последующих потерь нет.';
 }
}
WIKI.push({id:'lite:poison',name:'Отравление — домашнее правило',category:'Правила',sub:'Периодический урон, 3 хода',body:'В начале каждого своего хода отравленный теряет 2 HP, всего три раза. Противоядие снимает эффект. Повторные дозы не складывают урон, а обновляют срок. Дварф снижает урон от яда на 2, минимум 0. Не добавляй автоматическую помеху броскам. Ядовитые болота и стрелы отравляют только если это прямо указано в описании опасности.',example:'Ход 1: −2 HP, ход 2: −2 HP, ход 3: −2 HP — затем яд перестаёт действовать. Это правило нужно также синхронизировать с панелью ДМа при объединении программ.'});

// Реальные события интерфейса; перехватываем только новые поля.
document.addEventListener('click',ev=>{
 const el=ev.target.closest('[data-act]');if(!el)return;
 if(el.dataset.act==='lite-upload'){ev.preventDefault();ev.stopImmediatePropagation();const input=document.getElementById('portrait-file');if(input)input.click();else showToast('Не найдено поле загрузки портрета')}
 if(el.dataset.act==='lite-resetportrait'){ev.preventDefault();ev.stopImmediatePropagation();if(hero){delete hero.customPortrait;render()}}
},true);
document.addEventListener('change',async ev=>{
 if(ev.target.id!=='portrait-file')return;
 const f=ev.target.files?.[0];ev.target.value='';if(!f||!hero)return;
 if(f.size>8e6){showToast('Изображение слишком большое (макс. 8 МБ)');return}
 const img=new Image();const url=URL.createObjectURL(f);
 try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url});
 const c=document.createElement('canvas'),w=420,h=560;c.width=w;c.height=h;const ctx=c.getContext('2d');
 const k=Math.max(w/img.width,h/img.height),ww=img.width*k,hh=img.height*k;
 ctx.drawImage(img,(w-ww)/2,(h-hh)/2,ww,hh);hero.customPortrait=c.toDataURL('image/webp',.78);showToast('Свой портрет добавлен в JSON героя');render();}
 catch(e){showToast('Не удалось открыть изображение')}finally{URL.revokeObjectURL(url)}
});
document.addEventListener('change',ev=>{
 const el=ev.target;if(!el.dataset.liteMod||!hero)return;ev.stopImmediatePropagation();ev.preventDefault();
 const id=el.dataset.liteMod,next=Number(el.value),old=hero.base[id];
 hero.base[id]=10+2*next;
 const nums=Object.values(hero.base).map(v=>mod(v)),cap=Object.values(LIGHT_STATS[hero.class]).reduce((a,v)=>a+mod(v),0),neg=nums.filter(n=>n<0).length;
 if(nums.reduce((a,b)=>a+b,0)>cap||neg<2){hero.base[id]=old;showToast('Сохрани минимум 2 слабости и общий баланс класса. Сначала снизь другую характеристику.');}
 render();
},true);
// Завершающая повторная отрисовка после новых правил.
render();
// Исключённые классы никогда не могут стать итогом старого набора вопросов.
const _oldPickClass=selectedClassFromCombat;
selectedClassFromCombat=function(answers){const id=_oldPickClass(answers);return id in CLASSES?id:'rogue';};
// Меньше обязательных решений при создании: простая стартовая подборка,
// более широкий список остаётся доступен в редакторе после знакомства с игрой.
const _oldCastMax=castMax;
castMax=function(h){if(h.level===1){return {wizard:4,sorcerer:3,warlock:2,bard:3,cleric:3,druid:3}[h.class]||_oldCastMax(h)}return _oldCastMax(h)};
const _oldAutoSpells=autoSpells;
autoSpells=function(h){
 const recommended={wizard:['firebolt','magehand','minorillusion','magicmissile','shield','detectmagic','sleep'],sorcerer:['firebolt','rayfrost','magehand','minorillusion','magicmissile','shield','thunderwave'],warlock:['eldritchblast','minorillusion','hex','agathys'],bard:['viciousmockery','minorillusion','healingword','charm','dissonant'],cleric:['sacredflame','spare','guidance','healingword','bless','guidingbolt'],druid:['thornwhip','produceflame','curewounds','entangle','goodberry'],paladin:['divinefavor','curewounds']};
 if(!recommended[h.class])return _oldAutoSpells(h);
 const available=recommended[h.class].filter(id=>SPELLS[id]&&spellAvailable(h,SPELLS[id]));
 const result=[],max0=cantripMax(h),maxN=castMax(h);
 for(const id of available){let lvl=SPELLS[id].level;if(lvl===0&&result.filter(x=>SPELLS[x].level===0).length<max0)result.push(id);else if(lvl>0&&result.filter(x=>SPELLS[x].level>0).length<maxN)result.push(id)}
 if(h.level>1){for(const id of _oldAutoSpells(h))if(!result.includes(id)){let sp=SPELLS[id];if(sp.level===0&&result.filter(x=>SPELLS[x].level===0).length<max0||sp.level>0&&result.filter(x=>SPELLS[x].level>0).length<maxN)result.push(id)}}
 return result;
};
// Применяем более короткие описания к вики (сам список не зависит от API).
for(const f of WIKI)if(f.id?.startsWith('spell:')){let x=SPELLS[f.id.slice(6)];if(x){f.sub=(x.level?'Круг '+x.level:'Заговор')+' · '+x.meta;f.body=x.description+(x.level?' Расход: одна ячейка своего круга или выше.':' Бесплатно.');}}
