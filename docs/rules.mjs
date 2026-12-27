export const sections=["animals.md","character-creation.md","character-origins.md","classes.md","equipment.md","feats.md","gameplay-toolbox.md","magic-items.md","monsters-A-Z.md","monsters.md","playing-the-game.md","rules-glossary.md","spells.md"];
const names=['Животные','Создание героя','Происхождение','Классы','Снаряжение','Черты','Мастеру','Магические предметы','Монстры А–Я','Бестиарий','Основы игры','Словарь','Заклинания'];
export function parseRules(text,i){
 let pages=[],title=names[i],buf='';
 function flush(){if(buf.trim())pages.push({page:title,text:buf.trim()});buf=''}
 for(let line of text.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,' ').replace(/[ \t]+/g,' ').split('\n')){
 if(/^#{1,4} /.test(line)){flush();title=line.replace(/^#+ /,'').replace(/[*_]/g,'').trim()}
 if(buf.length>3500)flush();buf+=line+'\n'
 }
 flush();return {id:'core-'+i,title:'SRD · '+names[i],pages,source:'SRD 5.2.1'}
}
export async function core(){
 const data=await Promise.allSettled(sections.map(async (file,i)=>{
 const r=await fetch('./rules/'+file);if(!r.ok)throw Error(file);return parseRules(await r.text(),i)
 }));return data.filter(x=>x.status==='fulfilled').map(x=>x.value)
}