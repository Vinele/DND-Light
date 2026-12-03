'use strict';
// Один снимок правил для редактора, справочника, JSON и бумажного листа.
const NL_VERSION='dnd-light-0.4';
const NL_HP={fighter:28,barbarian:35,rogue:18,monk:18,paladin:28,bard:18,cleric:24,druid:18,wizard:16,sorcerer:18,warlock:21,enchanter:21};
const NL_SKILLS={fighter:['athletics','perception','survival','intimidation'],barbarian:['athletics','survival','intimidation','perception'],rogue:['stealth','sleight','deception','perception','investigation','acrobatics'],monk:['acrobatics','athletics','insight','stealth','religion'],paladin:['athletics','persuasion','religion','insight'],bard:['performance','persuasion','deception','insight','history','arcana'],cleric:['religion','insight','medicine','history'],druid:['nature','survival','animal','perception','medicine'],wizard:['arcana','history','investigation','religion'],sorcerer:['arcana','deception','intimidation','insight'],warlock:['arcana','intimidation','deception','religion']};
const NL_COMMON='Ход: основное действие, бонусное действие и движение. Равенство КБ — попадание. Натуральная 20 удваивает основные кубики атаки, 1 — промах. Половину урона округляй вверх. Одно платное заклинание за ход, включая Пакт. Раз за ход восстанавливается в начале своего хода.';
const NL_REST='Привал: 10 минут, до двух в сутки, +25% HP вверх и +1 обычная ячейка. Долгий отдых: полные HP и ячейки. Временные HP разных способностей складываются, повтор той же обновляет запас и срок.';
const NL_GRAPPLE='Принудительное перемещение может вывести цель в опасную область. Последствия определяет мастер.';
function nlSub(h){return NL_CLASSES[h.class].specializations[Number(h.subclass)||0]||NL_CLASSES[h.class].specializations[0]}
function nlBrother(h){return h.class==='enchanter'&&Number(h.subclass)===1}
function nlKey(h){return nlBrother(h)?'str':CLASSES[h.class].cast||CLASSES[h.class].primary[0]}
function nlProfile(h){return nlBrother(h)?{str:16,dex:12,con:14,int:8,wis:10,cha:8}:{...LIGHT_STATS[h.class]}}
function nlCap(h){return Object.values(nlProfile(h)).reduce((a,n)=>a+mod(n),0)}
function nlSkills(h){return h.class==='enchanter'?(nlBrother(h)?['athletics','intimidation','acrobatics','performance','insight']:['deception','persuasion','insight','performance','stealth']):NL_SKILLS[h.class]}
function nlSkillCap(h){return h.class==='rogue'?4:h.class==='bard'?3:2}
function nlSaves(h){return nlBrother(h)?['str','con']:CLASSES[h.class].saves}
proficiency=()=>2;
bestBase=cid=>({...LIGHT_STATS[cid]});
scores=function(h){const out={};for(const k of keys(ATTR))out[k]=Number(h.base[k])+(RACES[h.race].bonuses[k]||0);if(h.race==='human')out[nlBrother(h)?'str':CLASSES[h.class].primary[0]]+=2;return out};
hp=h=>Math.max(1,(nlBrother(h)?24:NL_HP[h.class])+3*(mod(scores(h).con)-mod(nlProfile(h).con)));
ac=function(h){const s=scores(h),d=mod(s.dex);if(h.class==='fighter')return h.stance==='twohand'?15:17;if(h.class==='paladin')return 17;if(h.class==='cleric')return 15;if(h.class==='barbarian')return 10+d+mod(s.con);if(h.class==='monk')return 10+d+mod(s.wis);if(h.class==='enchanter')return (nlBrother(h)?12:11)+d;if(h.class==='wizard')return 10+d;if(h.class==='sorcerer')return 10+d+(Number(h.subclass)===0?2:0);return 11+d};
function nlText(h, text) { return text; }
function nlAbilities(h) {
  const sub = nlSub(h);
  const common = NL_CLASSES[h.class].abilities.filter(f => !(h.class === 'druid' && h.subclass === 1 && f.name === 'Звериный облик'));
  return [...common, ...sub.abilities].map(f => {
    let {name, text} = f;
    if (name === 'Драконья чешуя') text = text.replace('от огня', h.element === 'cold' ? 'от холода' : 'от огня');
    if (f.id === 'sorcerer-0' && h.element === 'cold') text = text.replace('сгусток пламени','ледяной снаряд').replace('огнём','холодом');
    if (name === 'Лечение ран' && h.subclass === 0) text = text.replace('[D8 + Мудрость]', '[D8 + Мудрость + 2]').replace(/\nУ Домена жизни.*$/, '');
    if (name === 'Поцелуй суккуба / Поцелуй инкуба') name = h.gender === 'female' ? 'Поцелуй суккуба' : 'Поцелуй инкуба';
    return {...f, name, text};
  });
}
const breathElements = {fire:'огнём', cold:'холодом', lightning:'молнией', acid:'кислотой'};
feats = h => {
  const race = LIGHT_RACES[h.race];
  const effect = h.race === 'dragonborn' ? race.effect.replace('выбранной стихии', breathElements[h.breathElement] || breathElements.fire).replace('Выдохни поток '+(breathElements[h.breathElement] || breathElements.fire), 'Выдохни и нанеси урон '+(breathElements[h.breathElement] || breathElements.fire)) : race.effect;
  return [{id:'race-'+h.race, name:race.title, desc:race.use+'\n'+effect, use:race.use, kind:'race'},
    ...nlAbilities(h).map(f => ({...f, desc:f.text, use:f.text.split('\n')[0], kind:'class'}))];
};
function nlSpells() { return []; }
const restSlots = 'Привал: +1. Долгий отдых: полностью.';
const restAll = 'Полностью после короткого или долгого отдыха.';
lightResourceList = h => {
  const pools = {
    bard:[['slots','Ячейки магии',3,restSlots]], cleric:[['slots','Ячейки магии',4,restSlots]],
    druid:[['slots','Ячейки магии',3,restSlots]], paladin:[['slots','Ячейки магии',2,restSlots]],
    sorcerer:[['slots','Ячейки магии',4,restSlots],['metamagic','Метамагия',3,'Привал: +1. Долгий отдых: полностью. Один вариант метамагии на заклинание.']],
    wizard:[['slots','Ячейки магии',5,restSlots]], warlock:[['pact','Ячейки Пакта',2,restAll]],
    monk:[['ki','Ци',3,restAll]], enchanter:[['lust','Похоть',3,restAll]],
    fighter:h.subclass === 1 ? [['maneuvers','Боевые приёмы',4,restAll+' До одного приёма за ход.']] : []
  };
  return (pools[h.class] || []).map(([id,name,count,restore]) => ({id,name,count,max:count,restore,desc:''}));
};
// Чистые функции правил для экспортируемого ресурса; конструктор не хранит боевой счётчик.
function nlResourceHtml(h){return lightResourceList(h).map(r=>`<div class="nl-resource"><b>${esc(r.name)}</b> <span>${'○ '.repeat(r.count)}</span> <small>Восстановление: ${esc(r.restore)}</small>${r.desc?`<p>${esc(r.desc)}</p>`:''}</div>`).join('')}
lightResHtml=nlResourceHtml;
autoSpells=()=>[];syncSpells=()=>{};fillNewSpells=()=>{};chosenSpells=()=>[];slots=()=>[];
suggestSkills=h=>nlSkills(h).filter(k=>!(BACKGROUNDS[h.background]?.skills||[]).includes(k)).slice(0,nlSkillCap(h));
const nlOrigins = {
  soldier:['служил','служила','в гарнизоне, привыкнув к дисциплине и работе в команде'],
  urchin:['вырос','выросла','на городских улицах, где выручали наблюдательность и смекалка'],
  sage:['работал','работала','с рукописями и привык доверять записям больше, чем слухам'],
  noble:['вырос','выросла','в обеспеченном доме, где рано пришлось освоить правила этикета'],
  criminal:['зарабатывал','зарабатывала','мелкими подпольными сделками, научившись замечать чужие намерения'],
  entertainer:['выступал','выступала','в придорожных тавернах и быстро научился чувствовать настроение публики'],
  hermit:['жил','жила','в уединении, ведя записи и помогая редким гостям'],
  acolyte:['помогал','помогала','при храме, где освоение обрядов чередовалось с повседневной работой'],
  folk:['помогал','помогала','односельчанам и привык браться за дело, когда нужны лишние руки'],
  sailor:['работал','работала','на судне, освоив вахтенную службу и морские узлы'],
  artisan:['трудился','трудилась','в мастерской, где аккуратность ценилась больше спешки'],
  outlander:['проводил','проводила','много времени вдали от городов, изучая тропы и погоду']
};
const nlPresent = {
  barbarian:['полагается на силу и ярость в бою','доверяет звериным инстинктам и стойкости'],
  fighter:['владеет оружием и сохраняет выдержку в схватке','предпочитает тактику и точные боевые приёмы'],
  rogue:['справляется с замками, ловушками и трудными проходами','полагается на скрытность и внезапность'],
  monk:['совершенствует рукопашный бой и учится контролировать противника','сочетает боевые искусства, скрытность и движение в тени'],
  paladin:['сочетает воинское мастерство с клятвой защищать слабых','сочетает воинское мастерство с клятвой преследовать опасных противников'],
  bard:['собирает знания и умеет увлечь публику выступлением','поддерживает товарищей музыкой и уверенно владеет рапирой'],
  cleric:['служит божеству и умеет лечить и защищать','служит божеству и обращает священный свет против нечисти'],
  druid:['использует природную магию, чтобы менять окружение','понимает повадки зверей и принимает их облик'],
  wizard:['изучает магию и применяет её стихии','изучает магию и специализируется на защитных чарах'],
  sorcerer:['учится управлять врождённой драконьей магией','учится направлять непредсказуемую врождённую магию'],
  warlock:['пользуется силами Шепчущего из Бездны','черпает огненную магию из договора с Бароном Углей','пользуется иллюзиями, дарованными Королевой Шипов'],
  enchanter:['полагается на обаяние, магию и меткие удары плетью','сочетает сценическую провокацию с приёмами рукопашной борьбы']
};
createStory = function(h) {
  const female=h.gender==='female';
  const [male,fem,raw]=nlOrigins[h.background]||nlOrigins.outlander;
  const detail=female?raw.replace('привык ','привыкла ').replace('научился ','научилась '):raw;
  const present=nlPresent[h.class][h.subclass]||nlPresent[h.class][0];
  const endings=['Прежний опыт помогает быстро освоиться в незнакомой обстановке.','Старые привычки помогают и теперь: сначала разобраться в ситуации, потом действовать.','В новых занятиях по-прежнему ценит опыт, полученный в прошлой жизни.'];
  const raceDetail={dwarf:'В привычной работе ценит надёжность.',elf:'Легко замечает тихие звуки вокруг.',goblin:'Привычно держится там, откуда легко уйти.'}[h.race];
  const variant=Math.abs(h.storyVariant||0);
  h.bio=`Раньше ${female?fem:male} ${detail}. Теперь ${present}. ${raceDetail&&variant%2===0?raceDetail:endings[variant%endings.length]}`;
  h.bioCustom=false;
};
const nlOriginalAuto=autoHero;
autoHero=function(cid='fighter',race='human',gender='male',bg='soldier',source='manual',sub=0){const h=nlOriginalAuto(cid,race,gender,bg,source);Object.assign(h,nlGeneratedName(h.name));h.subclass=sub;h.base=nlProfile(h);h.skills=suggestSkills(h);h.stance='shield';h.breathElement='fire';delete h.level;delete h.gold;delete h.inspiration;delete h.spells;h.rulesVersion=NL_VERSION;h.equipment=nlEquipment(h);createStory(h,[]);return h};
function nlGeneratedName(value) {
  const title = [...V6_MALE_TITLES,...V6_FEMALE_TITLES].find(t=>value.endsWith(' '+t));
  return title ? {name:value.slice(0,-title.length-1),title} : {name:value,title:''};
}
function nlEquipment(h) {
  const sub = Number(h.subclass);
  const items = {
    barbarian:'Боевой топор, дорожные припасы',
    fighter:(h.stance === 'twohand' ? 'Двуручный меч' : 'Меч и щит') + ', кольчуга, кинжал, верёвка 10 м, припасы; ' + (sub ? 'молоток, гвозди, лом' : 'точильный камень и принадлежности для ухода за оружием'),
    rogue:'Короткий меч, кинжал, кожаный доспех, отмычки и щупы, верёвка 10 м, припасы; '+(sub ? 'тёмный плащ, флакон яда, запасной кинжал' : 'лом, мука, зеркало, крючок'),
    monk:'Простая одежда, бинты, верёвка 10 м, припасы'+(sub ? ', тёмный плащ' : ''),
    paladin:'Длинный меч, щит, кольчуга, священный символ, верёвка 10 м, припасы; '+(sub ? 'кандалы, цепь' : 'бинты, святая вода'),
    bard:'Рапира, кожаный доспех, лютня, сценический костюм, принадлежности для выступлений'+(sub ? '' : ', грим, парики, усы, реквизит'),
    cleric:'Булава, щит, чешуйчатый доспех, священный символ, книга, святая вода, бинты, благовония, свечи',
    druid:(h.stance === 'sickle' ? 'Серп' : 'Посох')+', кожаный доспех, семена, нож, ножницы, тканевые мешочки, верёвка 10 м, миска, травы, припасы',
    sorcerer:'Кинжал, простая одежда, верёвка 10 м, реквизит, припасы',
    warlock:'Кинжал, кожаный доспех, верёвка 10 м, свечи, мел, припасы; '+['блокнот с загадочными письменами','металлическая цепь','карманное зеркало'][sub],
    wizard:'Посох, книга заклинаний, чернила и перо, мел, свечи, верёвка 10 м, дорожные припасы',
    enchanter:'Плеть, эротический костюм, флакон масла на одно применение до привала, верёвка 10 м, дорожные припасы; '+(sub ? 'чемпионский пояс, кожаные ремни' : 'духи, помада, карманное зеркало')
  };
  return (items[h.class] || CLASSES[h.class].equipment)+'; '+BACKGROUNDS[h.background].equipment;
}
function nlAttack(h) {
  const key = {enchanter:nlBrother(h)?'str':'cha',druid:'wis',bard:Number(h.subclass)===1?'cha':'dex',monk:'dex',fighter:'str',barbarian:'str',paladin:'str',rogue:'dex',cleric:'str',wizard:'str',sorcerer:'dex',warlock:'dex'}[h.class];
  const weapons = {barbarian:['Боевой топор','D12'],bard:['Рапира','D8'],cleric:['Булава','D6'],druid:[h.stance === 'sickle' ? 'Серп' : 'Посох','D6'],fighter:h.stance === 'twohand' ? ['Двуручный меч','D10'] : ['Меч и щит','D8'],monk:['Парные удары','D4'],paladin:['Длинный меч','D8'],rogue:['Короткий меч','D6'],sorcerer:['Кинжал','D4'],warlock:['Кинжал','D4'],wizard:['Посох','D6'],enchanter:['Плеть','D6']};
  const ability = ['sorcerer','warlock'].includes(h.class) ? 'dex' : h.class === 'wizard' ? 'str' : key;
  const [name, die] = weapons[h.class];
  const hit = mod(scores(h)[ability]);
  return {name,action:'Основное действие',range:h.class === 'enchanter' ? 2 : 1,ability,hit,die,damage:die+fmt(hit)};
}
liteAtk=h=>{const a=nlAttack(h);return {...a,hit:fmt(a.hit)}};
function nlAttackExport(h) {
  const attack = nlAttack(h);
  if (h.class !== 'monk') return attack;
  return {...attack, strikes:[
    {hit:attack.hit, hitFormula:'[D20 + Ловкость]', damage:attack.damage, damageFormula:'[D4 + Ловкость]'},
    {hit:attack.hit, hitFormula:'[D20 + Ловкость]', damage:'D4', damageFormula:'[D4]'}
  ]};
}
function nlAttackHtml(h) {
  const a=nlAttack(h);
  const stat=ATTR[a.ability];
  const attack=(name,range,hit,damage)=>`<div class="nl-weapon-entry"><div><b>${esc(name)}</b> · ${range}</div><div class="nl-weapon-formulas"><span>Попадание <strong>${hit}</strong></span><span>Урон <strong>${damage}</strong></span></div></div>`;
  const extra=nlBrother(h)?attack('Кулаки','1 клетка','[D20 + Сила]','[D6 + Сила]'):h.class==='rogue'?attack('Кинжал','1 клетка или бросок до 4','[D20 + Ловкость]','[D4 + Ловкость]'):'';
  return attack(a.name,a.range+' кл.','[D20 + '+stat+']','['+a.die+' + '+stat+']')+extra;
}

function nlSkillBonus(h,k){const bonus=h.class==='bard'&&(['performance','persuasion'].includes(k)||(h.subclass===0&&['history','arcana'].includes(k)))||h.class==='druid'&&h.subclass===0&&k==='nature'||h.class==='wizard'&&k==='arcana';return mod(scores(h)[SKILLS[k][1]])+(skillSet(h).has(k)?2:0)+(bonus?2:0)}
function nlCard(f){return `<article class="nl-card"><b>${esc(f.name)}</b><div>${esc(f.text||f.desc)}</div></article>`}
function nlConditional() { return ''; }
function nlCoreStats(h) {
  return `<div class="nl-numbers">${[['HP',hp(h)],['КБ',ac(h)],['Инициатива',fmt(mod(scores(h).dex))],['Скорость',lightSpeed(h)+' кл.']].map(([label,value]) => `<div>${label}<strong>${value}</strong></div>`).join('')}</div>`;
}
mainTab=function(){const h=hero;return `<h2 class="h3">Создание героя</h2><div class="grid2"><div class="nl-name-control">${field('Имя','name',h.name)}<button class="btn sm nl-name-roll" data-act="nick" title="Сгенерировать имя и титул" aria-label="Сгенерировать имя и титул">🎲</button></div>${field('Титул','title',h.title || '')}${boxLabel('Пол','gender',optionsSelect('gender',[['male','Мужской'],['female','Женский']],h.gender))}${boxLabel('Раса','race',optionsSelect('race',Object.entries(RACES).map(([k,r])=>[k,r.name]),h.race))}${boxLabel('Класс','class',optionsSelect('class',Object.entries(CLASSES).map(([k,c])=>[k,c.name]),h.class))}${boxLabel(h.class==='warlock'?'Покровитель':h.class==='enchanter'?'Путь':'Специализация','subclass',optionsSelect('subclass',NL_CLASSES[h.class].specializations.map((s,i)=>[String(i),s.name]),String(h.subclass)))}${boxLabel('Прошлая жизнь','background',optionsSelect('background',Object.entries(BACKGROUNDS).map(([k,b])=>[k,b.name]),h.background))}${h.class==='fighter'?boxLabel('Снаряжение воина','stance',optionsSelect('stance',[['shield','Оружие и щит'],['twohand','Двуручное оружие']],h.stance)):''}</div><h3>Характеристики для D20</h3><p>Сумма базовых прибавок не выше ${fmt(nlCap(h))}; минимум две отрицательные. Расовые бонусы добавляются отдельно.</p><div class="lite-points-left">Доступно для распределения: <b>${Math.max(0,nlCap(h)-Object.values(h.base).reduce((a,v)=>a+mod(v),0))}</b></div><div class="lite-attr-editor">${Object.entries(ATTR).map(([k,n])=>`<div class="lite-attr-card"><small>${n}</small><strong>${fmt(mod(scores(h)[k]))}</strong><select data-nl-mod="${k}" aria-label="Базовая ${n}">${Array.from({length:8},(_,i)=>i-3).map(v=>`<option value="${v}" ${mod(h.base[k])===v?'selected':''}>${fmt(v)}</option>`).join('')}</select></div>`).join('')}</div>${lightResourceList(h).length?'<h3>Ресурсы</h3>'+nlResourceHtml(h):''}<h3>Классовые навыки</h3><p>Выбери до ${nlSkillCap(h)}; навыки предыстории добавлены отдельно.</p>${nlSkills(h).map(k=>`<label class="pill"><input type="checkbox" data-nl-skill="${k}" ${h.skills.includes(k)?'checked':''} ${(BACKGROUNDS[h.background].skills||[]).includes(k)?'disabled':''}>${SKILLS[k][0]}</label>`).join('')}<h3>Снаряжение</h3>${field('Начальные вещи','equipment',h.equipment,'textarea')}`};
sideView=function(){const h=hero;return `<aside class="panel hero-side"><img class="portrait" src="${portrait(h)}" alt="Портрет ${esc(RACES[h.race].name)}"><div class="pad"><h2>${esc(h.name)}</h2>${h.title?`<p class="muted nl-side-title">${esc(h.title)}</p>`:''}<p>${esc(RACES[h.race].name)} · ${esc(CLASSES[h.class].name)} · ${esc(nlSub(h).name)}</p>${nlPrintVitals(h)}<div class="sidebuttons"><button class="btn sm" data-act="lite-upload">Загрузить свой портрет</button>${h.customPortrait?'<button class="btn sm" data-act="lite-resetportrait">Вернуть портрет</button>':''}<button class="btn" data-act="save">Сохранить</button><button class="btn" data-act="export">JSON</button><button class="btn primary" data-act="print">Печать / PDF</button></div></div></aside>`};
editorView=function(){return `<div class="hero-layout">${sideView()}<div><h1>${esc(hero.name)}</h1>${hero.title ? '<p class="muted">'+esc(hero.title)+'</p>' : ''}<nav class="tabbar">${[['main','Герой'],['magic','Умения и магия'],['story','История'],['paper','Лист A4']].map(([id,n])=>`<button data-tab="${id}" class="${tab===id?'on':''}">${n}</button>`).join('')}</nav><div class="panel pad">${tab==='main'?mainTab():tab==='magic'?magicTab():tab==='story'?storyTab():paperTab()}</div></div></div>`};
magicTab=function(){const h=hero;const cards=feats(h);return `<h2>Умения и магия</h2>${nlResourceHtml(h)}${nlCombatGroups(h,cards.filter(f=>nlCardGroup(f)!==4),true)}${nlReverseSection('Вспомогательные действия',cards.filter(f=>nlCardGroup(f)===4))}`};
const nlOldChange=handleChange;
handleChange=function(t){if(t.dataset.field==='quiz-gender'&&quiz){quiz.gender=t.value;return}if(!hero)return;const k=t.dataset.field;if(k==='gender'){nlOldChange(t);Object.assign(hero,nlGeneratedName(hero.name));render();return}if(k==='race'||k==='background'){hero.skills=nlFillSkills({...hero,[k]:t.value},hero.skills);if(k==='race'){nlOldChange(t);return}}if(k==='class'||k==='subclass'){const before=JSON.stringify(hero.base),nextClass=k==='class'?t.value:hero.class,nextSub=k==='subclass'?Number(t.value):0;const profileChanged=JSON.stringify(hero.base)!==JSON.stringify(nlProfile(hero));if(profileChanged&&!confirm('При смене класса или пути характеристики будут заменены стартовым профилем. Продолжить?')){render();return}hero.class=nextClass;hero.subclass=nextSub;hero.base=nlProfile(hero);hero.skills=nlFillSkills(hero,hero.skills);hero.equipment=nlEquipment(hero);if(!hero.bioCustom)createStory(hero,[]);render();return}if(k==='background'){hero.background=t.value;hero.equipment=nlEquipment(hero);if(!hero.bioCustom)createStory(hero,[]);render();return}if(k==='stance'){const equipment=nlEquipment(hero);hero.stance=t.value;if(hero.equipment===equipment)hero.equipment=nlEquipment(hero);render();return}if(['level','gold','inspiration'].includes(k)||t.dataset.spell||t.dataset.base)return;nlOldChange(t)};
document.addEventListener('change',e=>{const t=e.target;if(!hero)return;if(t.dataset.nlMod){const k=t.dataset.nlMod,old=hero.base[k];hero.base[k]=10+2*Number(t.value);if(Object.values(hero.base).reduce((a,v)=>a+mod(v),0)>nlCap(hero)||Object.values(hero.base).filter(v=>mod(v)<0).length<2){hero.base[k]=old;showToast('Сначала снизь другую характеристику; сохрани две слабости.')}render()}if(t.dataset.nlSkill){const k=t.dataset.nlSkill;if(t.checked&&hero.skills.length>=nlSkillCap(hero)){t.checked=false;showToast('Лимит классовых навыков: '+nlSkillCap(hero));return}hero.skills=t.checked?[...new Set([...hero.skills,k])]:hero.skills.filter(x=>x!==k);render()}},true);
// Снимок не содержит старых уровней, валюты, кругов или чужих веток.
function nlSnapshot(h){const stats=scores(h);return {rulesVersion:NL_VERSION,id:h.id,name:h.name,title:h.title || '',gender:h.gender,race:h.race,class:h.class,subclass:h.subclass,specialization:{id:nlSub(h).id,name:nlSub(h).name},background:h.background,base:{...h.base},skills:[...h.skills],equipment:h.equipment,loot:h.loot||'',bio:h.bio,bioCustom:h.bioCustom,storyVariant:h.storyVariant||0,stance:h.stance||'shield',...(h.race==='dragonborn'?{breathElement:h.breathElement||'fire'}:{}),...(h.customPortrait?{customPortrait:h.customPortrait}:{}),derived:{hp:hp(h),ac:ac(h),speed:lightSpeed(h),initiative:mod(stats.dex),proficiency:2,abilityScores:stats,modifiers:Object.fromEntries(keys(ATTR).map(k=>[k,mod(stats[k])])),saves:Object.fromEntries(keys(ATTR).map(k=>[k,mod(stats[k])+(nlSaves(h).includes(k)?2:0)])),skills:Object.fromEntries(keys(SKILLS).map(k=>[k,{bonus:nlSkillBonus(h,k),proficient:skillSet(h).has(k)}])),attacks:[nlAttackExport(h),...(nlBrother(h)?[{name:'Кулак',action:'Д',range:1,hit:mod(stats.str),damage:'D6'+fmt(mod(stats.str))}]:[])],conditionalChecks:nlConditional(h),dc:10+mod(stats[nlKey(h)])},abilities:feats(h).map(f=>({id:f.id,name:f.name,text:f.text||f.desc})),magic:nlSpells(h),resources:lightResourceList(h).map(r=>({id:r.id,name:r.name,max:r.max,restore:r.restore,rules:r.desc})),rules:{turn:NL_COMMON,rest:NL_REST,grapple:NL_GRAPPLE}}}
fromFile=function(raw){if(!raw||raw.rulesVersion!==NL_VERSION)throw Error('Этот формат персонажа не поддерживается. Создай героя в редакции без уровней v0.4.');if(!Object.hasOwn(NL_CLASSES,raw.class)||!Object.hasOwn(LIGHT_RACES,raw.race))throw Error('Неизвестный класс или раса');if(!Number.isInteger(raw.subclass)||!NL_CLASSES[raw.class].specializations[raw.subclass])throw Error('Неизвестная специализация');const h=autoHero(raw.class,raw.race,raw.gender==='female'?'female':'male',Object.hasOwn(BACKGROUNDS,raw.background)?raw.background:'soldier','import',raw.subclass);h.title='';for(const k of ['id','name','title','equipment','loot','bio'])if(typeof raw[k]==='string')h[k]=k==='bio'?raw[k]:raw[k].slice(0,12000);if(raw.base){for(const k of keys(ATTR)){const n=Number(raw.base[k]);if(!Number.isInteger(n)||n<4||n>18||n%2)throw Error('Некорректные характеристики');h.base[k]=n}if(Object.values(h.base).reduce((a,v)=>a+mod(v),0)>nlCap(h)||(Object.values(h.base).filter(v=>mod(v)<0).length<2&&JSON.stringify(h.base)!==JSON.stringify(nlProfile(h))))throw Error('Превышен бюджет характеристик')}h.skills=Array.isArray(raw.skills)?[...new Set(raw.skills)].filter(k=>nlSkills(h).includes(k)&&!BACKGROUNDS[h.background].skills.includes(k)).slice(0,nlSkillCap(h)):suggestSkills(h);h.bioCustom=typeof raw.bio==='string'&&raw.bioCustom!==false;h.storyVariant=Number(raw.storyVariant)||0;h.stance=['twohand','sickle'].includes(raw.stance)?raw.stance:'shield';if(typeof raw.customPortrait==='string'&&/^data:image\/(png|jpeg|webp);base64,/i.test(raw.customPortrait)&&raw.customPortrait.length<1400000)h.customPortrait=raw.customPortrait;return h};
function nlEnvelope(h){return {format:NL_VERSION,exported:new Date().toISOString(),character:nlSnapshot(h)}}
function nlCharacterFileName(h) {
  const name = h.name.trim().replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/, '');
  if (!name) return 'Персонаж';
  return /^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)/i.test(name) ? '_'+name : name;
}
exportHero=function(){if(hero)saveFile(JSON.stringify(nlEnvelope(hero),null,2),nlCharacterFileName(hero)+'.json')};
saveLocalHero=async function(h){const file=await charactersDirectory.getFileHandle(String(h.id).replace(/[^a-zA-Z0-9_-]/g,'_')+'.json',{create:true});const writer=await file.createWritable();await writer.write(JSON.stringify(nlEnvelope(h),null,2));await writer.close();return true};
renderLibrary=function(){return `<h1>Мои герои</h1><div class="buttons"><button class="btn" data-act="folder">Выбрать папку</button><button class="btn" data-act="import">Импорт JSON</button><button class="btn" data-act="manual">Создать</button></div>${heroes.map(h=>`<div class="lib-card"><img src="${portrait(h)}" alt="Портрет"><div>${esc(h.name)} · ${esc(CLASSES[h.class].name)} · ${esc(nlSub(h).name)}</div><button data-lib="${esc(h.id)}" class="btn">Открыть</button><button data-remove="${esc(h.id)}" class="btn">Удалить файл</button></div>`).join('')||'<p>Героев в подключённой папке пока нет.</p>'}`};
// Справочник строится только из активного набора, а не старого каталога 5e.
WIKI.length=0;
WIKI.push({id:'nl:turn',name:'Ход и броски',category:'Правила',sub:'D&D Light',body:NL_COMMON,example:'D20 12 + бонус 3 = 15: при Сл 15 успех.'},{id:'nl:rest',name:'Отдых',category:'Правила',sub:'D&D Light',body:NL_REST},{id:'nl:grapple',name:'Захват и падение',category:'Правила',sub:'D&D Light',body:NL_GRAPPLE},{id:'nl:death',name:'Стабилизация и смерть',category:'Правила',body:'При 0 HP без сознания. В свой ход D20: 10+ успех, ниже провал. Три успеха — стабилизация, три провала — смерть. Лечение возвращает сознание.'});
for(const [cid,c] of Object.entries(NL_CLASSES)){WIKI.push({id:'class:'+cid,name:CLASSES[cid].name,category:'Классы',sub:'Готовый приключенец',body:'Все умения доступны сразу. Специализации: '+c.specializations.map(s=>s.name).join(', ')});for(const f of c.abilities)WIKI.push({id:'feature:'+cid+':'+f.name,name:f.name,category:'Способности',sub:CLASSES[cid].name,body:f.text});for(const sub of c.specializations){WIKI.push({id:'sub:'+cid+':'+sub.name,name:sub.name,category:'Подклассы',sub:CLASSES[cid].name,body:sub.abilities.map(f=>f.name+': '+f.text).join('\n\n')});for(const f of sub.abilities)WIKI.push({id:f.id,name:f.name,category:'Способности',sub:sub.name,body:f.text})}}
for(const r of Object.entries(LIGHT_RACES)){WIKI.push({id:'race:'+r[0],name:r[1].name,category:'Расы',body:r[1].effect+' Скорость '+r[1].speed+' клеток.'})}
for(const [k,[name,stat]] of Object.entries(SKILLS))WIKI.push({id:'skill:'+k,name,category:'Навыки',body:'D20 + '+ATTR[stat]+' +2 при владении. Если результат не меньше Сл — получилось.'});
for(const s of Object.values(NL_SPELLS))WIKI.push({id:s.id,name:s.name,category:'Заклинания',sub:s.meta,body:s.text});
// Печать использует измеренную двухстороннюю компоновку A4.

function nlPrintCards(h) { return feats(h); }
function nlPrintVitals(h) {
  const badge = (label,value,shape,y=25) => `<div class="nl-vital"><span>${label}</span><div class="nl-vital-badge"><svg viewBox="0 0 56 48" role="img" aria-label="${value}"><path d="${shape}"/><text x="28" y="${y}" text-anchor="middle" dominant-baseline="central">${value}</text></svg></div></div>`;
  return `<div class="nl-print-vitals">${badge('HP',hp(h),'M28 44 8 26C-4 13 9 2 28 11 47 2 60 13 48 26Z',22)}${badge('КБ',ac(h),'M28 3 48 9v14c0 12-10 19-20 23C18 42 8 35 8 23V9Z')}${badge('Инициатива',fmt(mod(scores(h).dex)).replace('-','−'),'M28 2 54 24 28 46 2 24Z',24)}${badge('Скорость, кл.',lightSpeed(h),'M28 3a21 21 0 1 0 0 42 21 21 0 1 0 0-42Z',24)}</div>`;
}

// A4 layout: measure the actual typography, not character counts.
function nlSheetSection(title, body, extra='') {
  return body ? `<section class="nl-print-group ${extra}"><h2>${esc(title)}</h2>${body}</section>` : '';
}
function nlWeaponCard(h) {
  return h.class==='monk' ? '' : `<article class="nl-card nl-weapon-card">${nlAttackHtml(h)}</article>`;
}
function nlCombatGroups(h,cards,weapon=false,continued=new Set()) {
  return nlGroupNames.map((name,key)=>{
    const group=cards.filter(card=>nlCardGroup(card)===key);
    // The usual weapon attack IS an action, not an unrelated footer.
    const attack=key===0&&weapon?nlWeaponCard(h):'';
    const magic=['wizard','warlock','sorcerer','cleric','druid','bard'].includes(h.class);
    const body=group.map(card=>nlCard(card,key)).join('');
    const content=magic?body+attack:attack+body;
    return nlSheetSection(name+(continued.has(key)?' · дополнительно':''),content,'nl-group-'+key);
  }).join('');
}
function nlSheetIdentity(h) {
  const portraitBlock=`<div class="nl-portrait-frame"><img class="nl-portrait" src="${portrait(h)}" alt="Портрет"></div>`;
  const label=`<div class="nl-identity-text"><h1>${esc(h.name)}</h1>${h.title?`<p class="nl-character-title">${esc(h.title)}</p>`:''}<p class="nl-character-class">${esc(RACES[h.race].name)} · ${esc(CLASSES[h.class].name)} · ${esc(nlSub(h).name)}</p></div>`;
  const vitals=nlPrintVitals(h);
  return `<div class="nl-hero-block">${portraitBlock}<div class="nl-hero-facts">${label}${vitals}</div></div><div class="nl-write-vitals"><span>Текущие HP<i></i></span><span>Временные HP<i></i></span><span class="nl-rest-marks">Привалы ${nlMarks(2)}</span></div>${nlResourceHtml(h)}`;
}
function nlBuildSheet(h) {
  if (!h) return '';
  const cards=nlPrintCards(h);
  const utility=new Set(['Пародист','Фокусы','Искусство друидов','Разговор со зверями','Разговор с растениями','Тайная наука','Грубая сила','Звериный инстинкт','Военная выучка','Знак покровителя','Шёпот в голове','Чужое лицо','Последний разговор','Искривление материи','Магическая рука','Фейская морока','Природный карман']);
  const combatRace=new Set(['race-dragonborn','race-orc','race-goblin','race-goliath']);
  const combat=cards.filter(f=>(f.kind==='class'||combatRace.has(f.id))&&nlCardGroup(f)!==4&&!utility.has(f.name));
  const other=cards.filter(f=>!combat.includes(f));
  const first=['wizard-0','wizard-2','wizard-evocation-1','wizard-3','sorcerer-0','warlock-0','cleric-0','druid-1','bard-1','monk-0'];
  const priority=f=>first.includes(f.id)?first.indexOf(f.id):100;
  combat.sort((a,b)=>nlCardGroup(a)-nlCardGroup(b)||priority(a)-priority(b));
  const stats=scores(h), owned=skillSet(h), saves=nlSaves(h);
  const attrKeys=keys(ATTR);
  const attrCells=k=>`<th scope="row">${ATTR[k]}</th><td>${fmt(mod(stats[k]))}</td><td>${fmt(mod(stats[k])+(saves.includes(k)?2:0))}</td>`;
  const attrs=`<table class="nl-attribute-table"><thead><tr>${'<th>Параметр</th><th>Пров.</th><th>Спас.</th>'.repeat(2)}</tr></thead><tbody>${[0,1,2].map(i=>`<tr>${attrCells(attrKeys[i])}${attrCells(attrKeys[i+3])}</tr>`).join('')}</tbody></table>`;
  const skills=`<div class="nl-print-skills">${Object.keys(SKILLS).map(k=>`<div class="nl-print-skill"><span aria-hidden="true">${owned.has(k)?'●':'○'}</span><span>${esc(SKILLS[k][0])}</span><b>${fmt(nlSkillBonus(h,k))}</b></div>`).join('')}</div>`;
  const measurement=document.createElement('div');measurement.className='nl-measure';document.body.append(measurement);
  const face=document.createElement('section'), back=document.createElement('section');
  const left=document.createElement('aside'),right=document.createElement('main');face.append(left,right);
  const backGrid=document.createElement('div');backGrid.className='nl-back-columns';
  const bl=document.createElement('div'),br=document.createElement('div');backGrid.append(bl,br);back.append(backGrid);
  measurement.append(face,back);
  const height=e=>e.getBoundingClientRect().height;
  // 193 mm page, 3.5 mm internal margins and a small safety margin.
  const available=185.5*96/25.4;
  const identity=nlSheetIdentity(h)+nlSheetSection(combat.some(f=>nlCardGroup(f)===0)?'Атака оружием':'Основные действия',nlWeaponCard(h),'nl-group-0 nl-weapon-near-portrait');
  const profiles=['roomy','spacious','regular','compact','tight','micro'];
  const bioText=''; // Layout is independent of typed biography.
  let best=null;
  for(const profile of profiles){
    const modifiers=profile==='micro'?' nl-tight nl-compact':profile==='tight'?' nl-compact':profile==='spacious'?' nl-roomy nl-regular':'';
    face.className=`nl-sheet nl-front nl-${profile}${modifiers}`;back.className=`nl-sheet nl-back nl-${profile}${modifiers}`;
    if(lightResourceList(h).length)face.classList.add('nl-has-resources');
    if(h.name.length+(h.title||'').length>65)face.classList.add('nl-long-name');
    let l=[],r=[...combat],overflow=[];
    const paint=()=>{
      l.sort((a,b)=>combat.indexOf(a)-combat.indexOf(b));r.sort((a,b)=>combat.indexOf(a)-combat.indexOf(b));
      right.innerHTML=nlCombatGroups(h,r,false);
      const split=new Set(l.map(nlCardGroup).filter(k=>r.some(f=>nlCardGroup(f)===k)));
      left.innerHTML=identity+nlCombatGroups(h,l,false,split);
    };
    paint();
    // Move complete lower-priority groups to the left when possible; never split a card.
    for(const key of [3,2,1,0]){
      if(height(right)<=available)break;
      const group=r.filter(f=>nlCardGroup(f)===key);
      if(!group.length||key===0)continue;
      l.push(...group);r=r.filter(f=>!group.includes(f));paint();
      if(height(left)>available){l=l.filter(f=>!group.includes(f));r.push(...group);r.sort((a,b)=>combat.indexOf(a)-combat.indexOf(b));paint();}
    }
    while(height(right)>available&&r.length){
      const f=r.pop();l.unshift(f);paint();
      if(height(left)>available){l=l.filter(c=>c!==f);overflow.unshift(f);paint();}
    }
    // Greedy packing is only the first pass. Try alternative full partitions
    // before putting a combat card on the reverse. Width-specific costs account
    // for line wrapping and section headings; the final candidates are measured.
    if(overflow.length && combat.length<=15){
      const saved={l:[...l],r:[...r],overflow:[...overflow]};
      left.innerHTML=identity;right.innerHTML=nlCombatGroups(h,[],false);
      const baseL=height(left),baseR=height(right),costs=[];
      for(const f of combat){
        left.innerHTML=identity+nlCombatGroups(h,[f],false);
        right.innerHTML=nlCombatGroups(h,[f],false);
        const groupL=left.querySelector('.nl-print-group'),groupR=right.querySelector('.nl-print-group');
        const overheadL=height(groupL.querySelector('h2'))+parseFloat(getComputedStyle(groupL.querySelector('h2')).marginBottom)+parseFloat(getComputedStyle(groupL).marginBottom);
        const overheadR=height(groupR.querySelector('h2'))+parseFloat(getComputedStyle(groupR.querySelector('h2')).marginBottom)+parseFloat(getComputedStyle(groupR).marginBottom);
        costs.push({l:height(left)-baseL-overheadL+4,r:height(right)-overheadR+4,hl:overheadL,hr:overheadR,k:nlCardGroup(f)});
      }
      let partitions=[];
      for(let mask=0;mask<(1<<combat.length);mask++){
        let hl=baseL,hr=baseR,lg=new Set(),rg=new Set(),leftMain=0;
        costs.forEach((v,j)=>{if(mask&(1<<j)){hl+=v.l+(lg.has(v.k)?0:v.hl);lg.add(v.k);if(v.k===0)leftMain++;}else{hr+=v.r+(rg.has(v.k)?0:v.hr);rg.add(v.k);}});
        const splits=[...lg].filter(k=>rg.has(k)).length;
        partitions.push({mask,cost:Math.max(0,hl-available,hr-available)*100+splits*7+leftMain*3+Math.abs(hl-hr)*.02});
      }
      partitions.sort((a,b)=>a.cost-b.cost);
      let found=false;
      for(const {mask} of partitions.slice(0,48)){
        l=combat.filter((_,j)=>mask&(1<<j));r=combat.filter((_,j)=>!(mask&(1<<j)));overflow=[];paint();
        if(height(left)<=available&&height(right)<=available){found=true;break;}
      }
      if(!found){l=saved.l;r=saved.r;overflow=saved.overflow;paint();}
    }
    const frontFits=height(left)<=available&&height(right)<=available;
    const reverseBase=nlSheetSection('Характеристики',attrs)+nlSheetSection('Навыки',skills);
    const auxiliary=other.filter(f=>nlCardGroup(f)!==3);
    const passive=other.filter(f=>nlCardGroup(f)===3);
    const frontOverflow=nlReverseSection('Боевые способности — продолжение',overflow);
    const aux=nlReverseSection('Вспомогательные действия',auxiliary);
    const pass=nlReverseSection('Прочие пассивные',passive);
    const equip=nlSheetSection('Снаряжение',`<p class="nl-equipment">${esc(h.equipment||'')}</p><div class="nl-loot"><b>Находки</b>${h.loot?`<p>${esc(h.loot)}</p>`:''}<div class="nl-writing"><i></i><i></i></div></div>`);
    const bioSection=nlSheetSection('Предыстория','<p class="nl-biography"></p>');
    const notes=nlSheetSection('Заметки','<div class="nl-writing nl-notes"><i></i><i></i></div>');
    // Reading blocks first. All editable/writable content stays together on one half.
    let candidates=[];
    const layoutBack=(al,pl,writeLeft)=>{
      const writing=equip+bioSection+notes;
      bl.innerHTML=reverseBase+(al?aux:'')+(pl?pass:'')+(writeLeft?writing:'');
      br.innerHTML=frontOverflow+(!al?aux:'')+(!pl?pass:'')+(!writeLeft?writing:'');
    };
    for(const al of aux?[true,false]:[false])for(const pl of pass?[true,false]:[false])for(const writeLeft of [false,true]){
      layoutBack(al,pl,writeLeft);
      const col=writeLeft?bl:br;
      const room=Math.max(0,available-height(col));
      const excess=Math.max(0,height(bl)-available,height(br)-available);
      candidates.push({al,pl,writeLeft,room,cost:excess*1000-room+(writeLeft?5:0)});
    }
    candidates.sort((a,b)=>a.cost-b.cost);
    const {al,pl,writeLeft}=candidates[0];layoutBack(al,pl,writeLeft);
    const bio=back.querySelector('.nl-biography'),column=bio.closest('.nl-back-columns > div');
    const baseFits=height(bl)<=available&&height(br)<=available;
    const line=parseFloat(getComputedStyle(bio).lineHeight)||16;
    const room=Math.max(0,available-height(column)-2);
    // Fixed-height biography slot; edits cannot shift the other blocks.
    const noteExtra=Math.min(5,Math.max(0,Math.floor((room-7*line)/(6.5*96/25.4))));
    const slot=Math.max(0,Math.floor((room-noteExtra*6.5*96/25.4)/line)*line);
    bio.style.height=slot+'px';
    const shown=0;
    const approx=Math.floor(slot/line)*Math.floor(column.clientWidth/7.6);
    const score=(frontFits&&baseFits?0:100000)+overflow.length*1000+Math.max(0,450-approx)*.15+profiles.indexOf(profile)*8;
    if(baseFits){
      const note=back.querySelector('.nl-notes');
      const noteColumn=note.closest('.nl-back-columns > div');
      const step=6.5*96/25.4;
      const n=2+Math.floor(Math.max(0,available-height(noteColumn))/step);
      note.innerHTML='<i></i>'.repeat(n);
    }
    const result={html:face.outerHTML+back.outerHTML,score,shown,approx,profile,overflow:overflow.length,frontFits,baseFits};
    if(!best||score<best.score)best=result;
    if(score===profiles.indexOf(profile)*8)break;
  }
  measurement.remove();
  h.printBioCapacity=best.approx;h.printBioFits=true;
  h.printLayoutFits=best.frontFits&&best.baseFits;
  return best.html;
}
// One cached structural layout and one small measurement node for biography edits.
let nlLayoutCache=null;
function nlLayoutKey(h){
  const {bio,bioCustom,storyVariant,printBioCapacity,printBioFits,printLayoutFits,...rest}=h;
  return JSON.stringify(rest);
}
function nlBioMeasure(h,cache){
  const bio=cache.probe, text=h.bio||'';
  bio.textContent=text;
  const fits=()=>bio.scrollHeight<=bio.clientHeight+1;
  h.printBioFits=fits();
  h.printLayoutFits=cache.layoutFits;
  let shown=text;
  if(!h.printBioFits){
    let lo=0,hi=text.length;
    while(lo<hi){const mid=Math.ceil((lo+hi)/2);bio.textContent=nlPrintExcerpt(text,mid);if(fits())lo=mid;else hi=mid-1;}
    shown=lo?nlPrintExcerpt(text,lo):'';
    h.printBioCapacity=shown.length;
  }else{
    const line=parseFloat(getComputedStyle(bio).lineHeight)||16;
    // The counter is approximate; the actual text is always measured.
    h.printBioCapacity=Math.max(text.length,cache.capacity);
  }
  bio.textContent=shown;
  cache.shown=shown;
  return shown;
}
function nlEnsureLayout(h){
  const key=nlLayoutKey(h);
  if(nlLayoutCache?.key===key)return nlLayoutCache;
  nlLayoutCache?.host.remove();
  const html=nlBuildSheet(h);
  const host=document.createElement('div');host.className='nl-measure';host.setAttribute('aria-hidden','true');host.innerHTML=html;document.body.append(host);
  nlLayoutCache={key,host,probe:host.querySelector('.nl-biography'),html,capacity:h.printBioCapacity,layoutFits:h.printLayoutFits,shown:''};
  return nlLayoutCache;
}
sheetHtml=function(h){
  if(!h)return '';
  const cache=nlEnsureLayout(h),shown=nlBioMeasure(h,cache);
  const template=document.createElement('template');template.innerHTML=cache.html;
  template.content.querySelector('.nl-biography').textContent=shown;
  return template.innerHTML;
};
paperTab=function(){const pages=sheetHtml(hero);return `<h2>Лист A4</h2><p>Альбомный формат · лицевая и оборотная стороны</p>${hero.printBioFits===false?'<p class="note">Предыстория не помещается целиком. В печать попадёт только видимый фрагмент. Полный текст сохранён.</p>':''}<button class="btn primary" data-act="print">Печать / PDF</button> <button class="btn" data-act="player-guide">Памятка игрока</button>${hero.printLayoutFits===false?'<p class="note">На двух страницах не помещается весь лист. Сократи длинные поля перед печатью.</p>':''}<div class="nl-preview">${pages}</div>`};
const nlOldAct=act;
let printingGuide = false;
act=function(name){
  if(name==='bio-regenerate' && hero){
    if(hero.bioCustom&&!confirm('Заменить написанную вручную предысторию новой основой?'))return;
    hero.storyVariant=(hero.storyVariant||0)+1;createStory(hero);render();return;
  }
  if(name==='nick' && hero){Object.assign(hero,nlGeneratedName(nick(hero.gender)));render();return;}
  if(name==='player-guide'){
    modalId=null;
    document.getElementById('modal-root').innerHTML=`<div class="overlay" data-modalbg><div class="modal" role="dialog" aria-label="Памятка игрока"><button class="btn modalclose" data-act="modal-close">Закрыть</button><div class="nl-preview">${nlPlayerGuide()}</div><button class="btn primary" data-act="print-guide">Печать памятки</button></div></div>`;
    return;
  }
  if(name==='print-guide'){
    printingGuide=true;
    try{document.getElementById('paper').innerHTML=nlPlayerGuide();window.print();}
    finally{printingGuide=false;document.getElementById('paper').innerHTML=hero?sheetHtml(hero):'';}
    return;
  }
  if(name==='print'||name==='print-spells'){if(!hero)return;const prepared=sheetHtml(hero);if(hero.printLayoutFits===false){showToast('Чарник не помещается на двух страницах. Сократи длинные поля.');return;}if(!hero.printBioFits&&!confirm('Предыстория не помещается полностью. Напечатать доступную часть?'))return;document.body.classList.remove('print-spells-only');document.getElementById('paper').innerHTML=prepared;const title=document.title;document.title=nlCharacterFileName(hero);try{window.print()}finally{document.title=title}return}nlOldAct(name)};
window.addEventListener('beforeprint',()=>{if(hero&&!printingGuide)document.getElementById('paper').innerHTML=sheetHtml(hero)});
// Тест выбирает тот же профиль, что и ручной конструктор; отдельные исходы путей и покровителей.
const NL_GROUPS=[{text:'Встать между опасностью и спутниками, принять бой телом и оружием.',choices:[['Выучка, щит и точный удар.','fighter'],['Неистовый натиск и выносливость.','barbarian'],['Дисциплина тела и быстрые удары.','monk'],['Сойтись вплотную, перехватить и бросить врага.','enchanter',1]]},{text:'Обойти препятствие хитростью, словом и чужими желаниями.',choices:[['Укрытия, ловкие руки и незаметный вход.','rogue'],['Собрать внимание публики и поддержать спутников.','bard'],['Вызвать желание, отвлечь и обернуть его против врага.','enchanter',0],['Неожиданно проявить врождённую силу.','sorcerer']]},{text:'Разобраться в необычной силе и направить её.',choices:[['Выученные формулы и исследование.','wizard'],['Врождённая энергия, которую меняю на ходу.','sorcerer'],['Договор с существом, которое отвечает издалека.','warlock'],['Голос природы и звериные формы.','druid']]},{text:'Защитить убеждения, помочь живому и исследовать неизвестное.',choices:[['Клятва и оружие, защита соседнего союзника.','paladin'],['Вера, лечение и священный свет.','cleric'],['Звери, растения и следы.','druid'],['Знания о магии и осторожное исследование.','wizard']]}];
const NL_SUB_ANS={warlock:['Слышу древний голос и ищу забытую реликвию.','Принимаю силу за будущую услугу властителю пламени.','Отдаю воспоминание за странный фейский дар.'],enchanter:['Понять чужое желание, обмануть чувства и забрать жизненную силу.','Ухватить за пояс, удержать и эффектно бросить.']};
setupView=function(){return `<h1>Перед тестом</h1><div class="panel pad"><p>Шесть последовательных вопросов: подход, умения, специализация, происхождение, прошлое и цель.</p>${optionsSelect('quiz-gender',[['male','Мужской'],['female','Женский']],quiz.gender)}<button class="btn primary" data-act="quiz-start">Начать</button></div>`};
startQuiz=function(){quiz={gender:quiz?.gender||'male',answers:[],step:0};screen='quiz';render()};
function nlQuizQuestion(){const a=quiz.answers;if(quiz.step===0)return {question:'На пути опасность. Какой подход тебе ближе?',choices:NL_GROUPS.map(g=>g.text)};if(quiz.step===1)return {question:'Что будешь отрабатывать перед приключением?',choices:NL_GROUPS[a[0]].choices.map(x=>x[0])};const choice=NL_GROUPS[a[0]].choices[a[1]],cid=choice[1];if(quiz.step===2)return {question:cid==='warlock'?'Как устроены твои отношения с источником силы?':cid==='enchanter'?'Как предпочитаешь повлиять на противника?':'Какой способ станет твоей специализацией?',choices:NL_SUB_ANS[cid]||NL_CLASSES[cid].specializations.map(s=>s.name+' — '+s.abilities[0].text)};if(quiz.step===3)return {question:'Где и среди кого прошла твоя ранняя жизнь?',choices:['Среди обычных городских людей, быстро приспосабливаясь.','В долгоживущем лесном обществе, прислушиваясь к природе.','В каменных мастерских, учась терпению.','В маленьких изобретательных мастерских.','Среди сильных кланов, не привыкших сдаваться.','С необычной огненной кровью и чужими подозрениями.','С наследием драконов и их дыханием.','В тесных хитрых поселениях, где выручает скорость.','Среди исполинов горных дорог.','В подземных городах, привыкая к темноте.']};if(quiz.step===4)return {question:'Чем ты занимался до дороги?',choices:['Служба и охрана.','Исследования и записи.','Подпольные сделки и побеги.','Выступления и работа с публикой.']};return {question:'Что сейчас заставляет тебя идти дальше?',choices:['Найти пропавшего товарища.','Разобраться в долге и старой сделке.','Вернуть своё имя и справедливость.','Защитить место, которое считаю домом.']}}
quizView=function(){const q=nlQuizQuestion();return `<h1>Твой путь</h1><p>Вопрос ${quiz.step+1} из 6</p><h2>${esc(q.question)}</h2>${q.choices.map((t,i)=>`<button class="answer" data-answer="${i}">${esc(t)}</button>`).join('')}<button class="btn" data-act="quiz-back">Назад</button>`};
answerQuiz=function(i){if(!Number.isInteger(i)||i<0||i>=nlQuizQuestion().choices.length)return;quiz.answers[quiz.step]=i;quiz.step++;if(quiz.step===6){completeQuiz();return}render()};
completeQuiz=function(){const a=quiz.answers,c=NL_GROUPS[a[0]].choices[a[1]],race=['human','elf','dwarf','gnome','orc','tiefling','dragonborn','goblin','goliath','drow'][a[3]],bg=['soldier','sage','criminal','entertainer'][a[4]];hero=autoHero(c[1],race,quiz.gender,bg,'quiz',a[2]);hero.quiz={answers:a.slice()};quiz=null;screen='editor';tab='main';render()};
const nlActWithQuiz=act;act=function(name){if(name==='quiz-back'&&quiz){if(quiz.step>0){quiz.step--;quiz.answers=quiz.answers.slice(0,quiz.step)}else screen='quiz-setup';render();return}nlActWithQuiz(name)};
// Финальные адаптации общих старых экранов: только текущая редакция.
const nlFeatsBase=feats;
feats=h=>nlFeatsBase(h).map(f=>({...f,desc:(f.desc||'').replace(/,?\s*без ответных атак\.?/gi,'.'),text:f.text}));
const nlAutoBase=autoHero;
autoHero=function(...args){const h=nlAutoBase(...args);h.element='fire';return h};
const nlMainBase=mainTab;
mainTab=function(){let html=nlMainBase().replace(nlCoreStats(hero),'');if(hero.class==='sorcerer')html=html.replace('</div><h3>Характеристики для D20</h3>',boxLabel('Стихия снаряда','element',optionsSelect('element',[['fire','Огонь'],['cold','Холод']],hero.element||'fire'))+'</div><h3>Характеристики для D20</h3>');return html};
const nlSnapshotBase=nlSnapshot;
nlSnapshot=function(h){return {...nlSnapshotBase(h),...(h.class==='sorcerer'?{element:h.element||'fire'}:{})}};
const nlFromFileBase=fromFile;
fromFile=function(raw){const h=nlFromFileBase(raw);h.element=raw.element==='cold'?'cold':'fire';h.breathElement=Object.hasOwn(breathElements,raw.breathElement)?raw.breathElement:'fire';return h};
const nlChangeBase=handleChange;
handleChange=function(t){if(hero&&t.dataset.field==='breathElement'){hero.breathElement=Object.hasOwn(breathElements,t.value)?t.value:'fire';render();return}if(hero&&t.dataset.field==='element'){hero.element=t.value==='cold'?'cold':'fire';render();return}nlChangeBase(t)};
for(const [id,bg] of Object.entries(BACKGROUNDS)){const guide=BACKGROUND_GUIDE[id];WIKI.push({id:'background:'+id,name:bg.name,category:'Предыстории',sub:bg.desc,body:(guide?guide.who+' '+guide.use+' ':'')+'Навыки: '+bg.skills.map(k=>SKILLS[k][0]).join(', ')+'. Начальные вещи: '+bg.equipment+'.',example:guide?.example||''})}
for(const [name,g] of Object.entries(GEAR_WIKI)){const text=g[1]+' '+g[2];if(/уров|следопыт|полуорк|полурослик|полуэльф|ответн.*атак/i.test(text)||name==='Плеть')continue;WIKI.push({id:'gear:'+name,name,category:'Предметы',sub:g[0],body:g[1],example:g[2]})}
for(const f of WIKI){f.body=(f.body||'').replace(/,?\s*без ответных атак\.?/gi,'.');f.example=f.example||'Брось D20 + готовый бонус. Если результат не меньше Сл — получилось.'}
// Понятные формулировки одинаковы в карточках, справочнике, JSON и печати.
function nlReadable(value){return String(value||'')
 .replace(/(\d+)\s*\/\s*(социальную сцену|сцену|привал|ярость|день|бой|ход)/g,(_,n,period)=>{const span={бой:'за бой',сцену:'за сцену','социальную сцену':'за социальную сцену',привал:'до следующего привала',ярость:'за время ярости',день:'в день',ход:'за ход'}[period];return (n==='1'?'один раз':n+' раза')+' '+span})
 .replace(/(^|[\s,;:(+\/])([ДБР])(?=$|[\s,;:.+)\/])/g,(_,before,token)=>before+({Д:'основное действие',Б:'бонусное действие',Р:'реакция — ответ на указанное событие'}[token]))
 .replace(/к КБ/g,'к классу брони').replace(/КБ/g,'класс брони')
 .replace(/Сл(?=\s|[0-9:])\s*/g,'сложность ').replace(/\b(\d+) кл\./g,'$1 клеток')
 .replace(/СИЛ/g,'Сила').replace(/ЛОВ/g,'Ловкость').replace(/ТЕЛ/g,'Телосложение').replace(/ИНТ/g,'Интеллект').replace(/МДР/g,'Мудрость').replace(/ХАР/g,'Харизма')
 .replace(/D20([+−-]\d+)/g,'D20 $1').replace(/D(\d+)([+−-]\d+)/g,'D$1 $2')
 .replace(/Пассивно:/g,'Действует постоянно:').replace(/Пассивно[.;]/g,'Действует постоянно.').replace(/Без затрат/g,'Без расхода ресурса')
 .replace(/Успешно проваленный врагом спасбросок может дать/g,'Если враг провалил спасбросок, ты можешь получить')
 .replace(/3\/3/g,'полный запас из трёх единиц').replace(/Не более \+1 за собственный ход/g,'За свой ход можно получить не больше одной единицы ресурса')
 .replace(/, 2 клеток,/g,', 2 клетки,').replace(/, 1 клеток,/g,', 1 клетка,')}
const nlTextBeforeReadability=nlText;
nlText=(h,t)=>nlReadable(nlTextBeforeReadability(h,t));
const nlFeatsBeforeReadability=feats;
feats=h=>nlFeatsBeforeReadability(h).map(f=>({...f,name:nlReadable(f.name),desc:nlReadable(f.desc),...(f.text?{text:nlReadable(f.text)}:{})}));
const nlSpellsBeforeReadability=nlSpells;
nlSpells=h=>nlSpellsBeforeReadability(h).map(s=>({...s,meta:nlReadable(s.meta),text:nlReadable(s.text)}));
const nlAbilitiesBeforeReadability=nlAbilities;
nlAbilities=h=>nlAbilitiesBeforeReadability(h).map(f=>({...f,name:nlReadable(f.name),text:nlReadable(f.text)}));
nlResourceHtml=function(h){return lightResourceList(h).map(r=>`<section class="nl-resource"><div class="nl-resource-heading"><b>${esc(r.name)}</b><span class="${r.id==='lust'?'nl-hearts':''}" aria-label="${r.count} отметки ресурса">${nlMarks(r.count,r.id==='lust'?'heart':'circle')}</span></div><small>Восстановление: ${esc(nlReadable(r.restore).replace(/^привал$/,'после короткого или долгого отдыха').replace(/^день$/,'после долгого отдыха'))}</small>${r.desc?`<p>${esc(nlReadable(r.desc))}</p>`:''}</section>`).join('')};
const nlPrintCardsBeforeReadability=nlPrintCards;
nlPrintCards=h=>nlPrintCardsBeforeReadability(h).map(f=>({...f,name:nlReadable(f.name),text:f.name==='История героя'?f.text:nlReadable(f.text)}));


function nlMarks(count, shape='square') {
  return `<span class="nl-marks" aria-label="Отметки: ${count}">${Array.from({length:count},()=>shape==='heart'?'<svg class="nl-mark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21 3 12C-2 6 6 0 12 6 18 0 26 6 21 12Z"/></svg>':`<i class="nl-mark nl-mark-${shape}" aria-hidden="true"></i>`).join('')}</span>`;
}
function nlFormula(text) {
  return esc(text).replace(/\[[^\]\n]+\]/g, formula=>`<strong>${formula}</strong>`);
}
function nlPrintExcerpt(text='', limit) {
  if (text.length<=limit) return text;
  const cut=text.slice(0,limit);
  return (cut.replace(/\s+\S*$/u,'') || cut)+'…';
}
const nlGroupNames = ['Основные действия','Бонусные действия','Эффекты атак и заклинаний','Пассивные способности','Вспомогательные действия'];
storyTab = function() {
  sheetHtml(hero);
  return `<h2>Предыстория героя</h2><p>Кем герой был раньше и чем занимается сейчас. Повод для общего приключения вы придумаете вместе с мастером.</p><button class="btn" data-act="bio-regenerate">Сгенерировать основу</button><div class="nl-bio-editor">${field('Предыстория','bio',hero.bio,'textarea')}<p id="nl-bio-status" class="small" aria-live="polite">${nlBioStatus(hero)}</p></div><h2>Снаряжение</h2>${field('Что взято с собой','equipment',hero.equipment,'textarea')}${field('Добыча и находки','loot',hero.loot||'','textarea')}`;
};
function nlBioStatus(h){
  return `${(h.bio||'').length} / ≈${h.printBioCapacity} символов${h.printBioFits?'':' · На листе помещается только часть. Полный текст сохранится.'}`;
}
let nlBioTimer;
document.addEventListener('input',event=>{
  if(!hero || event.target.dataset.field!=='bio')return;
  hero.bio=event.target.value;hero.bioCustom=true;
  const current=hero;
  const status=document.getElementById('nl-bio-status');
  if(status)status.textContent=`${hero.bio.length} символов · проверка вместимости…`;
  clearTimeout(nlBioTimer);
  nlBioTimer=setTimeout(()=>{
    if(hero!==current)return;
    const status=document.getElementById('nl-bio-status');
    if(!status)return;
    nlBioMeasure(current,nlEnsureLayout(current));status.textContent=nlBioStatus(current);
  },120);
});
// A blur must not replace the textarea or swallow the next button click.
const nlChangeBeforeBio=handleChange;
handleChange=function(t){if(hero&&t.dataset.field==='bio'){hero.bio=t.value;hero.bioCustom=true;return;}return nlChangeBeforeBio(t);};

function nlCardGroup(f) {
  const meta=(f.text||f.desc).split('\n')[0];
  return /^Вне боя/.test(meta)?4:/^Пассив/.test(meta)?3:/^Эффект|^Основное действие: атака/.test(meta)?2:/^Бонусное/.test(meta)?1:0;
}
const nlGroupIcons = [
  'M4 20l5-5m-2-2 4 4M9 15 18 5l3-1-1 3-10 10',
  'M13 2 4 14h7l-1 8 10-12h-7z',
  'M12 2v20M2 12h20M5 5l14 14m0-14L5 19',
  'M12 2 21 5v6c0 5-4 9-9 11-5-2-9-6-9-11V5z',
  'M12 6c-3-3-7-3-10-2v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-3-1-7-1-10 2zm0 0v15'
];
function nlReverseSection(title,cards) {
  return cards.length?`<div class="nl-print-group"><h2>${title}</h2>${cards.map(card=>nlCard(card)).join('')}</div>`:'';
}
function nlGroupedCards(cards) {
  return nlGroupNames.map((name,key)=>{
    const group=cards.filter(card=>nlCardGroup(card)===key);
    return group.length?`<div class="nl-print-group"><h2><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${nlGroupIcons[key]}"/></svg>${name}</h2>${group.map(card=>nlCard(card,key)).join('')}</div>`:'';
  }).join('');
}
nlCard = (f,group) => {
  const [raw,...lines]=(f.text||f.desc).split('\n');
  const redundant=['Основное действие','Бонусное действие','Эффект основной атаки','Пассивная'][group];
  const meta=raw.replace(/ · Без ограничений/u,'').split(' · ').filter((part,i)=>i!==0||part!==redundant).join(' · ');
  const legacy=raw.match(/(1|2|3) раз(?:а)? (?:за (?:(?:социальную )?сцену|бой)|до (?:привала|долгого отдыха))/u);
  const uses=f.limit ? (f.limit.independent ? f.limit.count : 0) : legacy ? Number(legacy[1]) : 0;
  let body;
  if(f.id==='wizard-0'){
    const split=lines.findIndex(line=>line==='Огненный снаряд');
    const frost=lines.findIndex(line=>line==='Морозный луч');
    const option=ls=>`<div class="nl-option"><b>${esc(ls[0])}</b>${ls.slice(1).map(l=>`<div>${nlFormula(l)}</div>`).join('')}</div>`;
    body=nlFormula(lines.slice(0,split).join(' '))+`<div class="nl-options">${option(lines.slice(split,frost))}${option(lines.slice(frost))}</div>`;
  } else body=lines.filter(Boolean).map(line=>/^(Мирное животное:|Волк:|Медведь:)/u.test(line)?`<div class="nl-ability-option"><b>${nlFormula(line)}</b></div>`:nlFormula(line)).join('<br>');
  return `<article class="nl-card" data-ability-id="${esc(f.id||'')}"><div class="nl-card-head"><b>${esc(f.name)}</b>${uses?nlMarks(uses):''}</div>${meta?`<div class="nl-card-meta">${esc(meta)}</div>`:''}<div class="nl-card-body">${body}</div></article>`;
};
function nlPlayerGuide() {
  const rules=[
    ['Твой ход','Одно основное действие, одно бонусное действие и перемещение в пределах скорости. Пассивные способности применяются по условиям карточки. «Бесплатно» означает, что ресурс не тратится. Указанное действие всё равно нужно.'],
    ['Попадание и урон','Брось D20 и прибавь указанный модификатор. Результат не ниже КБ попадает. Брось урон по второй формуле. Натуральная 20 попадает и становится критом. Натуральная 1 промахивается. При крите удвой только основные кубики урона атаки. Числовые прибавки и дополнительные кубики не удваиваются. Половину урона округляй вверх.'],
    ['Проверки и спасброски','Брось D20 и прибавь подходящее число из чарника. Результат не ниже сложности означает успех. ● означает владение навыком, ○ — отсутствие владения. С преимуществом брось два D20 и возьми больший, с помехой — меньший. Преимущество и помеха отменяют друг друга.'],
    ['Привал и долгий отдых','Привал занимает 10 минут в безопасном месте, максимум два за сутки. Восстанови четверть максимальных HP с округлением вверх и одну обычную ячейку. Долгий отдых возвращает все HP и ячейки. Другие ресурсы восстанавливаются по тексту карточки.'],
    ['Сброс отметок','Раз за ход — в начале своего хода. Раз или два за бой — в начале нового боя. Раз за сцену — в новой значимой ситуации. До привала — после короткого или долгого отдыха. До долгого отдыха — после долгого отдыха.'],
    ['Заклинания и временные HP','За свой ход можно применить одно платное заклинание, включая Пакт. Бесплатное заклинание требует указанного действия. Временные HP разных способностей складываются. Повтор той же способности обновляет её запас и срок.']
  ];
  return `<section class="nl-sheet nl-back nl-guide"><h1>Памятка игрока</h1><div class="nl-guide-grid">${rules.map(([name,body])=>`<section><h2>${name}</h2><p>${esc(body)}</p></section>`).join('')}</div></section>`;
}

for(const article of WIKI){article.body=nlReadable(article.body);article.sub=nlReadable(article.sub);article.example=nlReadable(article.example)}
function nlChosenSkills(h, choices) {
  return [...new Set(choices)].filter(k=>Object.hasOwn(SKILLS,k)&&!nlFixedSkill(h,k)).slice(0,nlSkillCap(h));
}
function nlFixedSkill(h,k){return skillSet({...h,skills:[]}).has(k)}
const NL_EXTRA_SKILL_PRIORITIES = {
  fighter: {
    soldier: ['investigation','survival','insight'],
    outlander: ['athletics','investigation','insight']
  },
  barbarian: {
    soldier: ['intimidation','animal','nature'],
    outlander: ['athletics','animal','nature']
  },
  rogue: {
    urchin: ['stealth','sleight','insight'],
    criminal: ['deception','stealth','insight']
  }
};
function nlFillSkills(h, choices) {
  const selected = nlChosenSkills(h, choices);
  if (selected.length === nlSkillCap(h)) return selected;

  const priorities = h.race === 'elf' ? NL_EXTRA_SKILL_PRIORITIES[h.class]?.[h.background] || [] : [];
  const profile = [...new Set([nlKey(h), ...CLASSES[h.class].primary])];
  const skills = Object.keys(SKILLS);
  const preferred = profile.flatMap(stat => skills.filter(k => SKILLS[k][1] === stat));
  return nlChosenSkills(h, [...selected, ...priorities, ...nlSkills(h), ...preferred, ...skills]);
}
function nlSkillEditor(h){const recommended=nlSkills(h);return `<h3>Навыки героя</h3><p>Все 18 навыков можно применять с указанным бонусом. Галочка означает владение: оно добавляет +2, уже включённые в число. Выбери ${nlSkillCap(h)} дополнительных владения; полученные от расы и предыстории не расходуют этот лимит.</p><p class="small muted">Выбрано дополнительных владений: ${h.skills.length} из ${nlSkillCap(h)}. Пометка «классовый» — рекомендация для этого класса.</p><div class="nl-skill-grid">${Object.keys(SKILLS).map(k=>{const fixed=nlFixedSkill(h,k),owned=skillSet(h).has(k);return `<label class="nl-skill-choice"><input type="checkbox" data-nl-skill="${k}" ${owned?'checked':''} ${fixed?'disabled':''}><span>${esc(SKILLS[k][0])}<small>${fixed?((BACKGROUNDS[h.background].skills||[]).includes(k)?'Предыстория':'Раса'):recommended.includes(k)?'Классовый':'Можно выбрать'}</small></span><b>${fmt(nlSkillBonus(h,k))}</b></label>`}).join('')}</div>`}
const nlMainBeforeSkills=mainTab;
mainTab=function(){const extra=hero.race==='dragonborn'?boxLabel('Стихия дыхания','breathElement',optionsSelect('breathElement',[['fire','Огонь'],['cold','Холод'],['lightning','Молния'],['acid','Кислота']],hero.breathElement||'fire')):'';const druid=hero.class==='druid'?boxLabel('Оружие друида','stance',optionsSelect('stance',[['shield','Посох'],['sickle','Серп']],hero.stance)):'';return nlMainBeforeSkills().replace('</div><h3>Характеристики для D20</h3>',extra+druid+'</div><h3>Характеристики для D20</h3>').replace(/<h3>Классовые навыки<\/h3>[\s\S]*?(?=<h3>Снаряжение<\/h3>)/,nlSkillEditor(hero))};
suggestSkills=h=>nlFillSkills(h,nlSkills(h));
const nlImportBeforeSkills=fromFile;
fromFile=function(raw){const h=nlImportBeforeSkills({...raw,skills:[]});h.skills=Array.isArray(raw.skills)?nlChosenSkills(h,raw.skills):suggestSkills(h);return h};
render();
