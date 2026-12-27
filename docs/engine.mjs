export const ABILITIES = ['str','dex','con','int','wis','cha'];
export const ABILITY_NAMES = ['Сила','Ловкость','Телосложение','Интеллект','Мудрость','Харизма'];
export const DIE_SIDES = [4,6,8,10,12,20,100];
export const uid = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const clamp = (n,min,max) => Math.min(max,Math.max(min,n));
export const mod = score => Math.floor((score-10)/2);
export const signed = n => n >= 0 ? `+${n}` : `${n}`;
export function randomInt(sides, rng = globalThis.crypto) {
  if (!Number.isInteger(sides) || sides < 1 || sides > 1000000) throw new Error('Недопустимый кубик');
  const max = 2 ** 32, limit = max - max % sides, a = new Uint32Array(1);
  do { rng.getRandomValues(a); } while (a[0] >= limit);
  return a[0] % sides + 1;
}
export function rollDice(sides, count=1, bonus=0, mode='normal', rng=globalThis.crypto) {
  if (!DIE_SIDES.includes(sides) || !Number.isInteger(count) || count<1 || count>20 || !Number.isInteger(bonus)) throw new Error('Проверь параметры броска');
  if (mode!=='normal' && (sides!==20 || count!==1)) throw new Error('Преимущество/помеха применяются к одному d20');
  const values = Array.from({length: mode==='normal'?count:2},()=>randomInt(sides,rng));
  const kept = mode==='adv'?[Math.max(...values)]:mode==='dis'?[Math.min(...values)]:values;
  return {id:uid(),time:new Date().toISOString(),sides,count,bonus,mode,values,kept,total:kept.reduce((a,b)=>a+b,0)+bonus};
}
export function newCharacter(name='Путник') {
  return {name,ancestry:'Не выбрано',className:'Следопыт',level:1,ac:14,hit:12,maxHit:12,tempHit:0,speed:30,xp:0,coins:15,stats:{str:12,dex:16,con:14,int:10,wis:13,cha:8},conditions:[],resources:[],items:[],notes:'',portrait:''};
}
export function createCampaign(demo=true) {
  const character=newCharacter(demo?'Эйден':'Новый персонаж');
  if(demo){character.ancestry='Полуэльф';character.items=[{id:uid(),name:'Длинный лук',qty:1,description:'Оружие',weight:2},{id:uid(),name:'Стрелы',qty:20,description:'Боеприпасы',weight:0.05},{id:uid(),name:'Походный набор',qty:1,description:'Снаряжение',weight:15}];character.resources=[{id:uid(),name:'Кости хитов',current:1,max:1}];}
  return {version:1,id:uid(),demo,name:demo?'Сумеречный тракт':'Новая кампания',character,day:1,time:'19:20',location:demo?'Старая сторожевая башня':'Начало пути',edition:'5e · редакция 2024',messages:demo?[{role:'gm',text:'Ветер гонит сухие листья по Старому тракту. У полуразрушенной сторожевой башни мерцает тусклый фонарь. Из-за стены слышится скрежет камня.\n\nТвой спутник, Торн, останавливается и поднимает руку. «Кажется, мы здесь не одни».',time:'19:20'}]:[],journal:demo?[{id:uid(),day:1,time:'19:20',title:'У старой башни',text:'Эйден и Торн подошли к заброшенному дозору.',type:'scene'}]:[],rolls:[],quests:demo?[{id:uid(),title:'Тайна пустой башни',text:'Выяснить, почему дозор покинул башню.',done:false}]:[],npcs:demo?[{id:uid(),name:'Торн',kind:'Дварф · спутник',notes:'Следопыт, держится рядом. Осторожен к руинам.',relation:'Союзник',token:'🛡️'}]:[],assets:[],transactions:[],world:demo?[{id:uid(),name:'Старая башня',description:'Полуразрушенный дозор на Старом тракте.',x:62,y:46},{id:uid(),name:'Тракт',description:'Дорога к западным поселениям.',x:27,y:68}]:[],tokens:demo?[{id:'hero',name:'Эйден',icon:'🏹',team:'ally',x:3,y:7,initiative:15,hp:12,maxHp:12},{id:'thorn',name:'Торн',icon:'🛡️',team:'ally',x:4,y:7,initiative:11,hp:18,maxHp:18},{id:'foe',name:'Неизвестный',icon:'?',team:'enemy',x:8,y:3,initiative:7,hp:null,maxHp:null}]:[{id:'hero',name:character.name,icon:'⚔️',team:'ally',x:4,y:6,initiative:0,hp:character.hit,maxHp:character.maxHit}],combat:{active:false,round:0,turn:0,order:[],used:{action:false,bonus:false,reaction:false,movement:0}},canon:'',gmMemory:'',settings:{endpoint:'',modelMode:'fast'},checkpoints:[],changes:[]};
}
export function syncHero(s){const t=s.tokens.find(t=>t.id==='hero');if(t){t.name=s.character.name;t.hp=s.character.hit;t.maxHp=s.character.maxHit;}}
export function logChange(s,title,details){s.changes.unshift({id:uid(),at:new Date().toISOString(),title,details});s.changes=s.changes.slice(0,200);}
export function logJournal(s,title,text,type='event'){s.journal.unshift({id:uid(),day:s.day,time:s.time,title,text,type});}
export function adjustHP(s,delta){const c=s.character;let rest=Number(delta);if(!Number.isFinite(rest))throw Error('Неверное здоровье');const before=c.hit;if(rest<0&&c.tempHit>0){const absorbed=Math.min(c.tempHit,-rest);c.tempHit-=absorbed;rest+=absorbed;}c.hit=clamp(c.hit+rest,0,c.maxHit);syncHero(s);logChange(s,'Здоровье',`${before} → ${c.hit} ОЗ`);return c.hit;}
export function adjustCoins(s,delta,reason='Операция') { const c=s.character;const n=Number(delta);if(!Number.isFinite(n))throw Error('Неверная сумма');if(c.coins+n<0)throw Error('Недостаточно средств');c.coins=Math.round((c.coins+n)*100)/100;s.transactions.unshift({id:uid(),day:s.day,time:s.time,amount:n,reason,balance:c.coins});logChange(s,'Золото',`${signed(n)} зм · ${reason}`);return c.coins; }
export function startCombat(s){const order=[...s.tokens].sort((a,b)=>b.initiative-a.initiative).map(t=>t.id);if(!order.length)throw Error('Добавь участников');s.combat={active:true,round:1,turn:0,order,used:{action:false,bonus:false,reaction:false,movement:0}};logJournal(s,'Бой начался','Инициатива определена.','combat');}
export function nextTurn(s){const c=s.combat;if(!c.active)return;c.turn++;if(c.turn>=c.order.length){c.turn=0;c.round++;}c.used={action:false,bonus:false,reaction:false,movement:0};}
export function moveToken(s,id,x,y){const token=s.tokens.find(t=>t.id===id);if(!token)throw Error('Фигурка не найдена');if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>11||y<0||y>9)throw Error('За пределами поля');if(s.tokens.some(t=>t.id!==id&&t.x===x&&t.y===y))throw Error('Клетка занята');const cost=Math.max(Math.abs(token.x-x),Math.abs(token.y-y))*5;if(id==='hero'&&s.combat.active){if(s.combat.order[s.combat.turn]!==id)throw Error('Сейчас не ход героя');if(s.combat.used.movement+cost>s.character.speed)throw Error('Недостаточно перемещения');s.combat.used.movement+=cost;}token.x=x;token.y=y;return cost;}
export function snapshot(s){const copy=structuredClone(s);copy.checkpoints=[];return copy;}
export function checkpoint(s,name){s.checkpoints.unshift({id:uid(),name,time:new Date().toISOString(),state:snapshot(s)});s.checkpoints=s.checkpoints.slice(0,10);}
export function restoreCheckpoint(s,id){const c=s.checkpoints.find(a=>a.id===id);if(!c)throw Error('Сохранение не найдено');return {...structuredClone(c.state),checkpoints:s.checkpoints};}
export function validateCampaign(s){if(!s||s.version!==1||!s.character||!Array.isArray(s.messages)||!Array.isArray(s.journal)||!Array.isArray(s.tokens))throw Error('Это не сохранение Chronicle версии 1');const base=createCampaign(false);const result={...base,...s,character:{...base.character,...s.character,stats:{...base.character.stats,...s.character.stats}}};for(const key of ['quests','npcs','assets','transactions','world','rolls','changes','checkpoints'])if(!Array.isArray(result[key]))throw Error('Поврежден раздел '+key);
for(const key of ['conditions','items','resources'])if(!Array.isArray(result.character[key]))throw Error('Поврежден лист');
for(const list of [result.journal,result.tokens,result.messages,result.quests,result.npcs,result.world,result.assets,result.transactions,result.checkpoints,result.character.items,result.character.resources])if(list.some(v=>!v||typeof v!=='object'))throw Error('Повреждена запись');
if(typeof result.character.name!=='string'||!result.combat?.used||!Array.isArray(result.combat.order))throw Error('Повреждено сохранение');
syncHero(result);return result;}
// Only known, constrained mutations are accepted from the GM. Every change can be reviewed and is logged.
export function applyUpdates(s,updates){if(!Array.isArray(updates))return [];const applied=[];for(const u of updates.slice(0,25)){if(!u||typeof u!=='object')continue;try{switch(u.type){
case 'sheet':{
 const c=s.character,k=u.field,v=u.value,stat=ABILITIES.includes(k);
 const bounds=stat?[1,40]:Object.hasOwn({level:1,xp:1,maxHit:1,tempHit:1,ac:1,speed:1},k)?({level:[1,20],xp:[0,1e9],maxHit:[1,1e5],tempHit:[0,1e5],ac:[0,100],speed:[0,1000]})[k]:null;
 if(k==='notes'&&typeof v==='string'&&v.length<=20000)c.notes=v;
 else if(bounds&&Number.isInteger(v)&&v>=bounds[0]&&v<=bounds[1]){(stat?c.stats:c)[k]=v;c.hit=Math.min(c.hit,c.maxHit)}
 else throw Error('Недопустимое изменение листа');
 logChange(s,'Лист персонажа',k+' → '+v);break}
case 'pool':{
 if(typeof u.name!=='string'||!u.name.trim()||![u.current,u.max].every(Number.isInteger)||u.current<0||u.current>u.max||u.max>100000)throw Error('Неверные границы ресурса');
 const a=s.character.resources,r=a.find(x=>x.name===u.name),data={name:u.name,current:u.current,max:u.max};
 if(r)Object.assign(r,data);else a.push({id:uid(),...data});break}
case 'hp': if(!Number.isFinite(u.delta)||Math.abs(u.delta)>1000)throw Error('Неверное ОЗ');adjustHP(s,u.delta);break;case 'coins': if(!Number.isFinite(u.delta))throw Error('Неверная сумма');adjustCoins(s,u.delta,String(u.reason||'Мастер'));break;case 'location':if(typeof u.value!=='string')throw Error('Неверная локация');s.location=u.value.slice(0,180);logChange(s,'Место',s.location);break;case 'time':if(Number.isInteger(u.day)&&u.day>=s.day)s.day=u.day;if(typeof u.time==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(u.time))s.time=u.time;break;case 'condition':if(typeof u.value!=='string')throw Error('Неверное состояние');if(u.remove)s.character.conditions=s.character.conditions.filter(x=>x!==u.value);else if(!s.character.conditions.includes(u.value))s.character.conditions.push(u.value.slice(0,120));break;case 'item':{if(typeof u.name!=='string'||!Number.isInteger(u.delta)||Math.abs(u.delta)>10000)throw Error('Неверный предмет');let item=s.character.items.find(i=>i.name.toLowerCase()===u.name.toLowerCase());if(!item&&u.delta>0){item={id:uid(),name:u.name.slice(0,120),qty:0,description:String(u.description||''),weight:0};s.character.items.push(item);}if(!item||item.qty+u.delta<0)throw Error('Предмет отсутствует');item.qty+=u.delta;if(item.qty===0)s.character.items=s.character.items.filter(i=>i!==item);logChange(s,'Инвентарь',`${u.name}: ${signed(u.delta)}`);break;}case 'resource':{const r=s.character.resources.find(r=>r.name===u.name);if(!r||!Number.isInteger(u.delta)||r.current+u.delta<0||r.current+u.delta>r.max)throw Error('Ресурс не найден');r.current=clamp(r.current+u.delta,0,r.max);break;}case 'journal':if(typeof u.title==='string'&&typeof u.text==='string')logJournal(s,u.title.slice(0,160),u.text.slice(0,3000));else throw Error('Неверная заметка');break;case 'npc':{if(typeof u.name!=='string')throw Error('Неверный NPC');const npc=s.npcs.find(n=>n.name===u.name);const fields={kind:String(u.kind||''),notes:String(u.notes||''),relation:String(u.relation||'Неизвестно')};if(npc)Object.assign(npc,Object.fromEntries(Object.entries(fields).filter(([k])=>u[k]!=null)));else s.npcs.push({id:uid(),name:u.name.slice(0,120),...fields,token:'👤'});break;}case 'quest':{if(typeof u.title!=='string')throw Error('Неверное задание');const q=s.quests.find(q=>q.title===u.title);if(q){if(typeof u.done==="boolean")q.done=u.done;if(u.text)q.text=String(u.text);}else s.quests.push({id:uid(),title:u.title,text:String(u.text||''),done:!!u.done});break;}default:throw Error('Неизвестное изменение');}applied.push({update:u,ok:true});}catch(e){applied.push({update:u,ok:false,error:e.message});}}syncHero(s);return applied;}

export function searchDocuments(docs,query,limit=20){
 const aliases={монах:'monk',концентрац:'concentration',инициатив:'initiative',дракон:'dragon',гоблин:'goblin',огненн:'fire',шар:'ball',невидим:'invisible',скрытност:'stealth',заклинан:'spell',отдых:'rest',оружи:'weapon',волк:'wolf',вампир:'vampire',спасброс:'saving throw',преимущ:'advantage',помех:'disadvantage',атака:'attack',урон:'damage',зель:'potion',магическ:'magic',предмет:'item',класс:'class',изгнан:'banishment',эльф:'elf',жрец:'cleric',волшебник:'wizard',плут:'rogue',паладин:'paladin',воин:'fighter',бард:'bard',следопыт:'ranger'};
 query=query.replace(/огненн[а-я]*\s+шар[а-я]*/gi,'fireball');const terms=[...new Set(query.toLowerCase().match(/[\p{L}\d'-]{2,}/gu))].filter(w=>!['как','что','мне','мой','для','при','или','на','от','the','and','это','можно'].includes(w)).slice(0,14).map(w=>[w,...Object.entries(aliases).filter(([k])=>w.startsWith(k)).map(x=>x[1])]);
 const out=[];
 for(const d of docs)for(const p of d.pages){
 const t=p.text.toLowerCase(),title=String(p.page).toLowerCase();let score=0,pos=t.length;
 for(const group of terms){const w=group.find(w=>t.includes(w)||title.includes(w));if(!w)continue;
 score+=10+(title===w?60:title.includes(w)?20:0);if(t.includes(w))pos=Math.min(pos,t.indexOf(w))}
 if(score&&['core-3','core-11','core-12'].includes(d.id))score+=2;if(score)out.push({doc:d.title,source:d.source||'',page:p.page,text:p.text.slice(Math.max(0,(pos===t.length?0:pos)-120),Math.max(0,(pos===t.length?0:pos)-120)+900),score,full:p.text})
 }
 return out.sort((a,b)=>b.score-a.score).slice(0,limit)
}