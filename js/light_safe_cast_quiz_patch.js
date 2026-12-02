'use strict';
// Локальная надстройка: явно показываем существующие бесплатные магические атаки
// и заменяем очевидную развилку классов на ситуационный тест. Баланс не меняем.
(function(){
  const originalReadable=nlReadable;
  nlReadable=function(value){return originalReadable(value).replace(/Бесплатная основное действие/g,'Основное действие, бесплатно');};
  const freeName = cls => cls==='warlock'?'Мистический заряд':(cls==='sorcerer'?'Стихийный снаряд':cls==='wizard'?'Боевой заговор':'');
  function activeFreeAttack(h){
    const name=freeName(h?.class);
    return name?nlAbilities(h).find(a=>a.name===name):null;
  }
  function freePanel(h){
    const attack=activeFreeAttack(h);
    if(!attack)return '';
    const elementHint=h.class==='sorcerer'
      ?'<p class="nl-free-hint">Выбранная стихия: <b>'+(h.element==='cold'?'холод':'огонь')+'</b>. Сейчас она меняет тип урона, но не его величину; тип важен при сопротивлении или иммунитете врага. Выбор можно поменять выше.</p>'
      :h.class==='wizard'?'<p class="nl-free-hint">За одно действие выбери огненный снаряд или морозный луч — обе атаки доступны без ячеек.</p>'
      :'<p class="nl-free-hint">Мистический заряд не требует ячеек Пакта и доступен каждый ход.</p>';
    return '<section class="nl-free-attack" aria-live="polite"><h3>Бесплатная боевая магия</h3><p class="nl-free-label">Не тратит ячейки, доступна при каждом свободном основном действии</p><b>'+esc(attack.name)+'</b><p>'+esc(attack.text)+'</p>'+elementHint+'</section>';
  }
  const mainBefore=mainTab;
  mainTab=function(){
    const html=mainBefore();
    return html.replace('<h3>Ресурсы</h3>',freePanel(hero)+'<h3>Ресурсы</h3>');
  };
  const magicBefore=magicTab;
  magicTab=function(){
    const html=magicBefore(),attack=activeFreeAttack(hero);
    if(!attack)return html;
    // Дубликат подробной карточки убираем, а выше располагаем выделенную
    // карточку того же умения, построенную из того же источника правил.
    const f=feats(hero).find(a=>a.name===attack.name);
    return html.replace(f?nlCard(f):'<unreachable>','').replace('<h2>Умения и магия</h2>','<h2>Умения и магия</h2>'+freePanel(hero));
  };
  const QUIZ_SCENES=[
    {question:'В трактире вы нашли человека, который знает тайный вход в особняк. Он явно не желает разговаривать. Что предпримешь?',choices:[
      ['Подсяду, закажу выпить и увлеку интересной историей.',{bard:4,cleric:1}],
      ['Выясню, чего он хочет, и сделаю так, чтобы секретом он поделился добровольно.',{lust:4,rogue:1}],
      ['Проверю его вещи и попробую вытащить полезное письмо.',{rogue:4,monk:1}],
      ['Поговорю с ним за углом: иногда одной крепкой хватки достаточно.',{brother:4,barbarian:1}],
      ['Предложу честную помощь, а взамен попрошу сведения.',{paladin:2,cleric:3}],
      ['Прислушаюсь к шёпоту покровителя: вдруг он знает чужие слабости.',{warlock:4,wizard:1}],
      ['Расспрошу ворон у окна: они могли видеть путь внутрь.',{druid:4,cleric:1}],
      ['Поищу следы магии на вещах гостя и в его словах.',{wizard:4,sorcerer:1}]
    ]},
    {question:'У дверей особняка стоит огромный стражник. Входить он не разрешает. Как откроешь путь группе?',choices:[
      ['Прикрою остальных, если придётся пробиваться силой.',{fighter:4,paladin:1}],
      ['Ворвавшись вперёд, смету его с дороги.',{barbarian:4,fighter:1}],
      ['Переберусь по стене и окажусь за его спиной.',{monk:4,rogue:1}],
      ['Привлеку внимание так, чтобы он сам оставил пост.',{lust:4,bard:1}],
      ['Подойду вплотную, обезоружу и зафиксирую.',{brother:4,fighter:1}],
      ['Воспользуюсь магическим отвлечением, пока товарищи проходят.',{sorcerer:3,wizard:2}],
      ['Покажу, что действую по справедливости, и попытаюсь убедить его.',{paladin:3,bard:2}],
      ['Сочту правильным помочь группе обойти стражника без драки.',{cleric:3,druid:2}]
    ]},
    {question:'Внутри начинается драка. Вооружённый противник бросается прямо на тебя. Твои действия?',choices:[
      ['Приму атаку и отвечу точным ударом.',{fighter:4,paladin:1}],
      ['С яростью ударю первым и заставлю его отступить.',{barbarian:4,fighter:1}],
      ['Уйду с линии удара и воспользуюсь открывшимся моментом.',{rogue:3,monk:3}],
      ['Собью его с ног стремительным приёмом.',{monk:4,brother:1}],
      ['Огражу союзника и при необходимости подлечу его.',{cleric:4,paladin:2}],
      ['Остановлю врага магией или изменю поле боя.',{wizard:3,druid:2,sorcerer:1}],
      ['Договорюсь с тайной силой о небольшом преимуществе.',{warlock:4,sorcerer:1}],
      ['Заставлю врага растеряться, а затем украду часть его сил.',{lust:4,bard:1}],
      ['Схвачу за уязвимое место и заставлю выронить оружие.',{brother:4,barbarian:1}]
    ]},
    {question:'Хозяин особняка окружён охраной. Он предлагает уйти, пока вы живы. Как перехватить инициативу?',choices:[
      ['Найду его слабость и заставлю заключить сделку на наших условиях.',{lust:4,warlock:2}],
      ['Изображу уверенность и разговорю его перед публикой.',{bard:4,rogue:1}],
      ['Устрою столь наглую выходку, что он потеряет самообладание.',{brother:4,barbarian:1}],
      ['Заманю охрану в выгодную позицию и дам знак спутникам.',{fighter:3,rogue:2}],
      ['Потребую честного решения и предложу мирный выход.',{paladin:3,cleric:2}],
      ['Найду способ нарушить защитные чары зала.',{wizard:4,sorcerer:2}],
      ['Пусть корни сада мешают стражникам пройти!',{druid:4,wizard:1}],
      ['Сделаю рискованный трюк с врождённой магией.',{sorcerer:4,bard:1}]
    ]},
    {question:'Позже спутники описывают твой стиль приключений. Какая фраза звучит как лучший комплимент?',choices:[
      ['«Этот гад уговорит даже виселицу не затягивать петлю».',{lust:4,bard:2}],
      ['«Он тебя сначала побьёт, а потом ещё и опозорит».',{brother:4,barbarian:2}],
      ['«Не пойму, как он оказался за спиной у стражника».',{rogue:3,monk:3}],
      ['«С таким рядом можно не бояться за товарищей».',{fighter:2,paladin:3,cleric:3}],
      ['«Разобрался в загадке, пока остальные спорили».',{wizard:3,druid:2}],
      ['«Не знаю, что он колдует, но это запрещено в приличном обществе».',{sorcerer:3,warlock:3}],
      ['«Даже звери и деревья встали на его сторону».',{druid:4,cleric:1}],
      ['«Его рассказ убедил бы и нашу собственную команду».',{bard:4,paladin:1}]
    ]}
  ];
  const CLASS_IDS=['fighter','barbarian','rogue','monk','paladin','bard','cleric','druid','wizard','sorcerer','warlock','lust','brother'];
  function quizResult(a){
    const points=Object.fromEntries(CLASS_IDS.map(k=>[k,0]));
    for(let j=0;j<QUIZ_SCENES.length;j++){
      const choice=QUIZ_SCENES[j].choices[a[j]];
      if(choice)for(const [cid,w] of Object.entries(choice[1]))points[cid]=(points[cid]||0)+w;
    }
    const winner=CLASS_IDS.slice().sort((x,y)=>points[y]-points[x])[0];
    return {classId:winner==='lust'||winner==='brother'?'enchanter':winner,subclass:winner==='brother'?1:0,points,winner};
  }
  function question(){
    const a=quiz.answers,step=quiz.step;
    if(step<QUIZ_SCENES.length){const q=QUIZ_SCENES[step];return {...q,choices:q.choices.map(c=>c[0])};}
    if(step===5)return {question:'Где и среди кого прошла твоя ранняя жизнь?',choices:['В обычном человеческом городе.','Среди лесных эльфов.','В каменных мастерских дворфов.','В маленьких изобретательных мастерских гномов.','Среди суровых орочьих кланов.','Среди тифлингов, которым не все доверяют.','Среди потомков драконов.','В хитрых гоблинских поселениях.','В краю горных великанов.','В подземном обществе дроу.']};
    if(step===6)return {question:'Чем ты занимался до дороги?',choices:['Служба и охрана.','Исследования и записи.','Подпольные сделки и побеги.','Выступления и работа с публикой.']};
    return {question:'Что сейчас заставляет тебя идти дальше?',choices:['Найти пропавшего товарища.','Разобраться в долге и старой сделке.','Вернуть своё имя и справедливость.','Защитить место, которое считаю домом.']};
  }
  nlQuizQuestion=question;
  setupView=function(){return '<h1>Перед тестом</h1><div class="panel pad"><p>Восемь вопросов: приключение, стиль решений, раса, прошлое и цель. Ответы влияют на подбор класса; выбирать по одному очевидному варианту недостаточно.</p>'+optionsSelect('quiz-gender',[['male','Мужской'],['female','Женский']],quiz.gender)+'<button class="btn primary" data-act="quiz-start">Начать</button></div>';};
  startQuiz=function(){quiz={gender:quiz?.gender||'male',answers:[],step:0};screen='quiz';render();};
  quizView=function(){const q=question();return '<div class="nl-quiz-head"><h1>Твой путь</h1><span>Вопрос '+(quiz.step+1)+' из 8</span></div><div class="nl-quiz-meter"><span style="width:'+Math.round(quiz.step/8*100)+'%"></span></div><div class="panel pad"><h2>'+esc(q.question)+'</h2>'+q.choices.map((t,i)=>'<button class="answer" data-answer="'+i+'">'+esc(t)+'</button>').join('')+'<button class="btn" data-act="quiz-back">← Назад</button></div>';};
  const renderQuestion = quizView;
  quizView = function() {
    if (quiz.step < 8) return renderQuestion();
    const recommended = quizResult(quiz.answers).classId;
    return '<h1>Рекомендация: '+esc(CLASSES[recommended].name)+'</h1><p>Выбери специализацию самостоятельно.</p>'+
      NL_CLASSES[recommended].specializations.map((path,i) => '<button class="answer" data-answer="'+i+'">'+esc(path.name)+'</button>').join('')+
      '<button class="btn" data-act="quiz-back">← Назад</button>';
  };
  answerQuiz = function(i) {
    if (quiz.step === 8) {
      const cid = quizResult(quiz.answers).classId;
      if (Number.isInteger(i) && NL_CLASSES[cid].specializations[i]) completeQuiz(i);
      return;
    }
    if (!Number.isInteger(i) || i < 0 || i >= question().choices.length) return;
    quiz.answers[quiz.step++] = i;
    render();
  };
  completeQuiz=function(sub){
    const a=quiz.answers,res=quizResult(a),race=['human','elf','dwarf','gnome','orc','tiefling','dragonborn','goblin','goliath','drow'][a[5]],bg=['soldier','sage','criminal','entertainer'][a[6]];
    hero=autoHero(res.classId,race,quiz.gender,bg,'quiz',sub);
    const goals=['Найти пропавшего товарища.','Разобраться в старом долге.','Вернуть своё имя.','Защитить родной дом.'];
    hero.bio+=' Главная цель: '+goals[a[7]];
    hero.quiz={answers:a.slice(),result:res.winner};
    quiz=null;screen='editor';tab='main';render();
  };
  // Чистые функции для автоматических тестов, не меняют персонажей и ресурсы.
  window.DnDLightPatchQA={quizResult,scenes:QUIZ_SCENES,freeName};
  render();
})();
