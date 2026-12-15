"""Convert original editorial copy to a reproducible word bank and SQL seed."""
import json,re
from collections import Counter
from pathlib import Path
SOURCE=Path(__file__).resolve().parent
ROOT=SOURCE.parents[1]/'public/games/signals'
entries=[];domain=None
for line in (SOURCE/'words-source.txt').read_text().splitlines():
    if not line.strip():continue
    if line.startswith('# '):domain=line[2:];continue
    parts=line.split('|');assert len(parts)==5,(parts[0],len(parts))
    word,meaning,example,second,second_example=parts
    assert re.fullmatch('[a-z]+',word),word
    senses=[{'meaning':meaning,'example':example}]
    if second:senses.append({'meaning':second,'example':second_example})
    assert all(s['meaning'] and s['example'] for s in senses),word
    entries.append({'id':word,'word':word.upper(),'domain':domain,'senses':senses})
assert len({e['id'] for e in entries})==len(entries)
counts=Counter(e['domain'] for e in entries);assert len(counts)==8 and all(n>=20 for n in counts.values()),counts
assert sum(len(e['senses'])>1 for e in entries)>=len(entries)*.7
(ROOT/'deck-info.json').write_text(json.dumps({'wordCount':len(entries),'multipleMeanings':sum(len(e['senses'])>1 for e in entries)},indent=2)+'\n')
(SOURCE/'words.json').write_text(json.dumps(entries,indent=2,ensure_ascii=False)+'\n')
sql='begin;\n'
for e in entries:
    data=json.dumps(e,ensure_ascii=False).replace("'","''")
    sql+="insert into signals_private.words(id,domain,data) values ('%s','%s','%s'::jsonb) on conflict(id) do update set domain=excluded.domain,data=excluded.data;\n"%(e['id'],e['domain'],data)
sql+='commit;\n';(SOURCE/'deck.sql').write_text(sql)
print(len(entries),'words;',sum(len(e['senses'])>1 for e in entries),'with multiple senses;',dict(counts))
