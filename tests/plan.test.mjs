import test from 'node:test';
import assert from 'node:assert/strict';
import {parseStream,status,callback} from '../login.mjs';
import {applyUpdates,createCampaign,searchDocuments} from '../docs/engine.mjs';
import {parseRules} from '../docs/rules.mjs';
test('plan rejects unsolicited callback',async()=>{await assert.rejects(callback(new URLSearchParams()));assert.equal(status().signedIn,false)});
test('require completed stream',async()=>{
 const parts=['data: {"type":"response.output_text.de','lta","delta":"Hi"}\n\n'];
 await assert.rejects(parseStream(parts));
 assert.equal(await parseStream([...parts,'data: {"type":"response.completed"}\n\n']),'Hi')
});
test('sheet updates validated',()=>{
 const s=createCampaign(),r=applyUpdates(s,[{type:'sheet',field:'dex',value:18},{type:'sheet',field:'maxHit',value:10},{type:'pool',name:'focus',current:3,max:4},{type:'sheet',field:'level',value:50},{type:'sheet',field:'coins',value:99}]);
 assert.equal(s.character.stats.dex,18); assert.equal(s.character.hit,10); assert.equal(s.character.resources.at(-1).current,3); assert.equal(r.filter(x=>x.ok).length,3)
});
test('Russian queries match English rules',()=>assert.equal(searchDocuments([parseRules('## Monk\nClass',3)],'монах')[0].page,'Monk'));
