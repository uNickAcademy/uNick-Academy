"""Build the shop from existing illustration crops; record every inclusion/exclusion."""
import json,re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
topics=json.loads((ROOT/'public/games/topics.json').read_text())
whole={'food-and-drinks','fruit-vegetables','toys','classroom-objects','clothes','everyday-objects','furniture','home-objects','kitchen-objects'}
selected={'christmas':{'001','002','003','004','005','006','007','008','009','016','017','018','019','020'},'home':{'003','004','005'},'transport':{'005','006'},'nature':{'013','017','018','019','022','023','024','028','029','030','032'}}
items=[];audit=[];seen={}
for t in topics:
 for c in t['cards']:
  identity=t['id']+'-'+c['id'];key=re.sub(r'[^a-z0-9]+','-',c['alt'].lower()).strip('-')
  include=t['id'] in whole or c['id'] in selected.get(t['id'],set())
  if t.get('archived'):include=False
  reason='A retail item from the original flashcards.' if include else 'Not a shop item, or an archived duplicate topic.'
  if include and key in seen:include=False;reason='Same object already included as '+seen[key]
  if include:
   seen[key]=identity
   items.append({'id':identity,'name':c['alt'],'src':'/games/'+c['src'],'department':t['title']})
  audit.append({'topic':t['id'],'sourceId':c['id'],'name':c['alt'],'included':include,'reason':reason})
assert len(items)>=96 and len({i['id'] for i in items})==len(items)
assert all((ROOT/'public'/i['src'].lstrip('/')).is_file() for i in items)
(ROOT/'public/games/shopping/catalogue.json').write_text(json.dumps(items,indent=2,ensure_ascii=False)+'\n')
(ROOT/'docs/SHOPPING_CATALOGUE_AUDIT.json').write_text(json.dumps(audit,indent=2,ensure_ascii=False)+'\n')
sql='begin;\n'
for i in items:
 d=json.dumps(i,ensure_ascii=False).replace("'","''")
 sql+="insert into shopping_private.items(id,data) values ('%s','%s'::jsonb) on conflict(id) do update set data=excluded.data;\n"%(i['id'],d)
(ROOT/'scripts/shopping/catalogue.sql').write_text(sql+'commit;\n')
print(len(items),'unique shop items; all source files verified.')
