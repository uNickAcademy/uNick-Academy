import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {startRound} from '../../public/games/engine.mjs';
const topics=JSON.parse(await readFile(new URL('../../public/games/topics.json',import.meta.url),'utf8'));
const food=topics.find(t=>t.id==='food');assert(food.archived);assert.equal(food.cards.length,64);
const expected={'fruit-vegetables':29,'food-and-drinks':35};
const sources=[];
for(const [id,count] of Object.entries(expected)){
 const topic=topics.find(t=>t.id===id);assert.equal(topic.cards.length,count);assert(!topic.archived);
 sources.push(...topic.cards.map(c=>c.src));
 const room=startRound({players:[{id:'teacher',score:0}]},topic);assert.equal(room.deck.length,count*2);
 for(const c of topic.cards)assert.equal(room.deck.filter(id=>id===c.id).length,2);
}
assert.equal(new Set(sources).size,64);assert.deepEqual([...sources].sort(),food.cards.map(c=>c.src).sort());
assert.equal(topics.filter(t=>!t.archived).length,30);
assert.equal(topics.filter(t=>!t.archived).reduce((sum,t)=>sum+t.cards.length,0),562);
console.log('PASS: two non-overlapping food topics, exact 29/35 pair counts, all 64 originals retained, every board doubles its own pictures, 30 active topics / 562 pictures, old Food available only for compatibility.');
