begin;
create schema if not exists signals_private;
revoke all on schema signals_private from public;
create table if not exists signals_private.words(id text primary key,domain text not null,data jsonb not null);
create table if not exists signals_private.rooms(code text primary key,state jsonb not null,tokens jsonb not null,updated_at timestamptz not null default now());
alter table signals_private.words enable row level security;
alter table signals_private.rooms enable row level security;
revoke all on all tables in schema signals_private from public,anon,authenticated;
create policy signals_words_no_direct on signals_private.words for all to anon,authenticated using(false) with check(false);
create policy signals_rooms_no_direct on signals_private.rooms for all to anon,authenticated using(false) with check(false);

create function signals_private.forms(word_value text) returns text[]
language plpgsql immutable set search_path='' as $$
declare result text[]:=array[word_value,word_value||'s',word_value||'es',word_value||'ed',word_value||'d',word_value||'ing',word_value||'ly',word_value||'er',word_value||'ers'];
begin
 if word_value ~ 'y$' then result:=result||array[left(word_value,-1)||'ies',left(word_value,-1)||'ied'];end if;
 if word_value ~ 'e$' then result:=result||array[left(word_value,-1)||'ing',left(word_value,-1)||'er',left(word_value,-1)||'ers'];end if;
 if word_value ~ '[aeiou][bcdfghjklmnpqrstvwxz]$' then result:=result||array[word_value||right(word_value,1)||'ing',word_value||right(word_value,1)||'ed'];end if;
 return result;
end;
$$;

create function signals_private.remaining(s jsonb,side integer) returns integer
language sql immutable set search_path='' as $$
 select count(*)::int from jsonb_array_elements(s->'keys'->side) with ordinality k(value,position)
 where k.value='"g"'::jsonb and not (s->'found') @> jsonb_build_array(k.position-1);
$$;

create function signals_private.new_round(s jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare board jsonb; key_a jsonb; key_b jsonb;
begin
 -- Three or four words from each domain; avoid the previous board on replay.
 select jsonb_agg(chosen.data order by random()) into board from (
  select ranked.data from (
   select w.data,row_number() over(partition by w.domain order by random()) as priority
   from signals_private.words w where not exists(
    select 1 from jsonb_array_elements(coalesce(s->'board','[]'::jsonb)) old where old->>'id'=w.id)
  ) ranked order by ranked.priority,random() limit 25
 ) chosen;
 if jsonb_array_length(board)<>25 then raise exception 'The word deck needs a moment. Please try again.';end if;
 -- Each key: 9 agents, 3 dangers, 13 neutrals. Three agents overlap.
 select jsonb_agg(p.a order by p.position),jsonb_agg(p.b order by p.position) into key_a,key_b from (
  select template.a,template.b,row_number() over(order by random()) as position
  from (values('g','g',3),('g','d',1),('g','n',5),('d','g',1),('d','d',1),('d','n',1),('n','g',5),('n','d',1),('n','n',7)) template(a,b,amount)
  cross join lateral generate_series(1,template.amount)
 ) p;
 return s||jsonb_build_object('status','playing','phase','clue','board',board,'keys',jsonb_build_array(key_a,key_b),'found','[]'::jsonb,'misses','[[],[]]'::jsonb,'clues','[]'::jsonb,'guessesThisTurn',0,'turnsLeft',(s->>'turnLimit')::int,'clueBy',coalesce((s->>'round')::int,0)%2,'round',coalesce((s->>'round')::int,0)+1,'outcome',null,'lastGuess',null);
end;
$$;

create function signals_private.snapshot(s jsonb,viewer integer) returns jsonb
language plpgsql immutable set search_path='' as $$
declare board jsonb; finished boolean:=s->>'status' in ('won','lost'); studying boolean:=s->>'status'='briefing';result jsonb;
begin
 select coalesce(jsonb_agg(case when finished or studying then w else jsonb_build_object('id',w->>'id','word',w->>'word') end),'[]'::jsonb) into board from jsonb_array_elements(coalesce(s->'board','[]'::jsonb)) w;
 result:=s-'keys'-'board';
 result:=result||jsonb_build_object('board',board,'viewer',viewer,'myKey',case when s->>'status' in ('playing','won','lost') then s->'keys'->viewer else null end,'myRemaining',case when s->>'status' in ('playing','won','lost') then signals_private.remaining(s,viewer) else 9 end);
 if finished then result:=result||jsonb_build_object('reviewKeys',s->'keys');end if;
 return result;
end;
$$;

create function signals_private.execute(command text,input jsonb,credential text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 r signals_private.rooms%rowtype;s jsonb;code_value text;player_name text;player_id text;secret text;
 actor integer;cluer integer;guesser integer;idx integer;role text;clue_word text;clue_count integer;
 letters constant text:='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';n integer;attempt integer;changed boolean:=false;
 now_ms bigint:=floor(extract(epoch from clock_timestamp())*1000);history jsonb;entry jsonb;board_word text;stem text;clue_stem text;
begin
 if input is null or jsonb_typeof(input)<>'object' or octet_length(input::text)>4096 or credential is null or length(credential)>100 then raise exception 'Please try that again.';end if;
 if command is null or command not in ('create','join','get','start','clue','guess','end','replay','finish','ready') then raise exception 'Please try that again.';end if;
 if command in ('create','join') then
  player_name:=btrim(regexp_replace(coalesce(input->>'name',''),'[[:cntrl:]]','','g'));
  if length(player_name)<1 or length(player_name)>24 then raise exception 'Use a first name or nickname with 1 to 24 characters.';end if;
 end if;
 if command='create' then
  perform pg_advisory_xact_lock(81220261216);
  delete from signals_private.rooms where updated_at<now()-interval '6 hours';
  if (select count(*) from signals_private.rooms)>=2000 then raise exception 'Our mission tables are busy. Please try again shortly.';end if;
  if coalesce(input->>'turnLimit','') not in ('9','11') then raise exception 'Choose a nine-turn mission or an eleven-turn practice round.';end if;
  for attempt in 1..100 loop
   code_value:='';for n in 1..4 loop code_value:=code_value||substr(letters,1+floor(random()*length(letters))::int,1);end loop;
   exit when not exists(select 1 from signals_private.rooms room where room.code=code_value);
  end loop;
  player_id:=gen_random_uuid()::text;secret:=gen_random_uuid()::text||gen_random_uuid()::text;
  s:=jsonb_build_object('code',code_value,'hostId',player_id,'players',jsonb_build_array(jsonb_build_object('id',player_id,'name',player_name)),'status','lobby','round',0,'version',1,'turnLimit',(input->>'turnLimit')::int,'updatedAt',now_ms);
  insert into signals_private.rooms values(code_value,s,jsonb_build_object(player_id,encode(sha256(convert_to(secret,'UTF8')),'hex')),now());
  return jsonb_build_object('room',signals_private.snapshot(s,0),'playerId',player_id,'token',secret);
 end if;
 code_value:=upper(coalesce(input->>'code',''));
 if code_value !~ '^[A-HJ-NP-Z2-9]{4}$' then raise exception 'Check the four-character room code.';end if;
 select room.* into r from signals_private.rooms room where room.code=code_value for update;
 if not found or r.updated_at<now()-interval '6 hours' then raise exception 'This room has closed. Create a fresh mission together.';end if;
 s:=r.state;
 select (p.ordinality-1)::int into actor from jsonb_array_elements(s->'players') with ordinality p(value,ordinality) where r.tokens->>(p.value->>'id')=encode(sha256(convert_to(credential,'UTF8')),'hex');
 if command='join' and actor is not null then
  return jsonb_build_object('room',signals_private.snapshot(s,actor),'playerId',s->'players'->actor->>'id','token',credential);
 elsif command='join' then
  if s->>'status'<>'lobby' then raise exception 'This mission has started. Ask your partner to finish it first.';end if;
  if jsonb_array_length(s->'players')>=2 then raise exception 'Both places are taken in this two-player room.';end if;
  if exists(select 1 from jsonb_array_elements(s->'players') p where lower(p->>'name')=lower(player_name)) then raise exception 'Your partner is using that name. Add an initial or choose a nickname.';end if;
  player_id:=gen_random_uuid()::text;secret:=gen_random_uuid()::text||gen_random_uuid()::text;
  actor:=jsonb_array_length(s->'players');s:=jsonb_set(s,'{players}',(s->'players')||jsonb_build_array(jsonb_build_object('id',player_id,'name',player_name)));
  r.tokens:=r.tokens||jsonb_build_object(player_id,encode(sha256(convert_to(secret,'UTF8')),'hex'));changed:=true;
 elsif actor is null then raise exception 'Join this room on this browser to continue.';
 end if;
 if command in ('start','replay','finish') and s->'players'->actor->>'id'<>s->>'hostId' then raise exception 'Only your host can do that.';end if;
 if command in ('start','replay') then
  if jsonb_array_length(s->'players')<>2 then raise exception 'Invite your partner before starting the mission.';end if;
  if command='start' and s->>'status'<>'lobby' or command='replay' and s->>'status' not in ('won','lost') then raise exception 'Finish this mission before starting another.';end if;
  s:=signals_private.new_round(s)-'ready';
  -- New clients opt into vocabulary preparation; older clients keep their flow.
  if input->'preflight'='true'::jsonb then
   s:=s||jsonb_build_object('status','briefing','phase','vocabulary','ready','[false,false]'::jsonb);
  end if;
  changed:=true;
 elsif command='ready' then
  if (input->>'round')::int is distinct from (s->>'round')::int then raise exception 'A fresh round has started. Check these words first.';end if;
  if s->>'status'='playing' and s->'ready'->actor='true'::jsonb then
   return jsonb_build_object('room',signals_private.snapshot(s,actor));
  end if;
  if s->>'status'<>'briefing' then raise exception 'Your vocabulary check is not open. Refresh this page to continue.';end if;
  if s->'ready'->actor='true'::jsonb then
   return jsonb_build_object('room',signals_private.snapshot(s,actor));
  end if;
  s:=jsonb_set(s,array['ready',actor::text],'true'::jsonb);
  if s->'ready'='[true,true]'::jsonb then s:=s||jsonb_build_object('status','playing','phase','clue');end if;
  changed:=true;
 elsif command in ('clue','guess','end','finish') then
  if s->>'status'<>'playing' then raise exception 'This round has finished. Your host can start another.';end if;
  if (input->>'round')::int is distinct from (s->>'round')::int then raise exception 'A fresh round has started. Try again.';end if;
  cluer:=(s->>'clueBy')::int;guesser:=1-cluer;
  if command='clue' then
   if actor<>cluer or s->>'phase'<>'clue' then raise exception 'It is your partner’s turn. Your move will come next.';end if;
   clue_word:=lower(btrim(coalesce(input->>'word','')));
   if length(clue_word)>28 or clue_word !~ '^[a-z]+([-''][a-z]+)*$' then raise exception 'Give one English word, without spaces or numbers.';end if;
   if coalesce(input->>'count','') !~ '^[0-9]$' then raise exception 'Choose a number from zero to nine.';end if;clue_count:=(input->>'count')::int;
   for board_word in select w.value->>'id' from jsonb_array_elements(s->'board') with ordinality w(value,position) where not (s->'found') @> jsonb_build_array(w.position-1) loop
    if signals_private.forms(board_word) && signals_private.forms(clue_word) then raise exception 'That clue repeats a word on the board or a common form of it. Try an association.';end if;
   end loop;
   entry:=jsonb_build_object('word',clue_word,'count',clue_count,'by',actor,'guesses','[]'::jsonb);
   s:=s||jsonb_build_object('phase','guess','guessesThisTurn',0,'clues',(s->'clues')||jsonb_build_array(entry),'lastGuess',null);changed:=true;
  elsif command='guess' then
   if s->>'phase'<>'sudden' and (s->>'phase'<>'guess' or actor<>guesser) then raise exception 'Wait for your partner’s clue before choosing a word.';end if;
   if jsonb_typeof(input->'index')<>'number' or coalesce(input->>'index','') !~ '^\d+$' then raise exception 'Choose a word from the board.';end if;
   idx:=(input->>'index')::int;if idx<0 or idx>24 then raise exception 'Choose a word from the board.';end if;
   if (s->'found') @> jsonb_build_array(idx) then return jsonb_build_object('room',signals_private.snapshot(s,actor));end if;
   if s->>'phase'='sudden' then cluer:=1-actor;end if;
   if (s->'misses'->cluer) @> jsonb_build_array(idx) then raise exception 'That word has already been ruled out for your guesses.';end if;
   role:=s->'keys'->cluer->>idx;
   s:=s||jsonb_build_object('guessesThisTurn',(s->>'guessesThisTurn')::int+1,'lastGuess',jsonb_build_object('index',idx,'result',role,'by',actor));
   if jsonb_array_length(s->'clues')>0 then
    history:=s->'clues';n:=jsonb_array_length(history)-1;entry:=history->n;
    entry:=jsonb_set(entry,'{guesses}',(entry->'guesses')||jsonb_build_array(jsonb_build_object('index',idx,'result',role,'by',actor)));
    s:=jsonb_set(s,array['clues',n::text],entry);
   end if;
   if role='g' then
    s:=jsonb_set(s,'{found}',(s->'found')||jsonb_build_array(idx));
    if jsonb_array_length(s->'found')=15 then s:=s||jsonb_build_object('status','won','outcome','complete');end if;
   elsif role='d' then s:=s||jsonb_build_object('status','lost','outcome','danger');
   elsif s->>'phase'='sudden' then s:=s||jsonb_build_object('status','lost','outcome','final-miss');
   else
    s:=jsonb_set(s,array['misses',cluer::text],(s->'misses'->cluer)||jsonb_build_array(idx));
    s:=s||jsonb_build_object('turnsLeft',(s->>'turnsLeft')::int-1,'phase','clue','guessesThisTurn',0);
    cluer:=1-cluer;if signals_private.remaining(s,cluer)=0 then cluer:=1-cluer;end if;
    s:=jsonb_set(s,'{clueBy}',to_jsonb(cluer));
    if (s->>'turnsLeft')::int=0 then s:=jsonb_set(s,'{phase}','"sudden"'::jsonb);end if;
   end if;changed:=true;
  elsif command='end' then
   if s->>'phase'<>'guess' or actor<>guesser or (s->>'guessesThisTurn')::int<1 then raise exception 'Make at least one guess before ending your turn.';end if;
   s:=s||jsonb_build_object('turnsLeft',(s->>'turnsLeft')::int-1,'phase','clue','guessesThisTurn',0);
   cluer:=1-cluer;if signals_private.remaining(s,cluer)=0 then cluer:=1-cluer;end if;
   s:=jsonb_set(s,'{clueBy}',to_jsonb(cluer));
   if (s->>'turnsLeft')::int=0 then s:=jsonb_set(s,'{phase}','"sudden"'::jsonb);end if;changed:=true;
  elsif command='finish' then s:=s||jsonb_build_object('status','lost','outcome','ended');changed:=true;
  end if;
 end if;
 if changed then
  s:=s||jsonb_build_object('version',(s->>'version')::int+1,'updatedAt',now_ms);
  update signals_private.rooms room set state=s,tokens=r.tokens,updated_at=now() where room.code=code_value;
 end if;
 if command='join' then return jsonb_build_object('room',signals_private.snapshot(s,actor),'playerId',player_id,'token',secret);end if;
 return jsonb_build_object('room',signals_private.snapshot(s,actor));
exception
 when raise_exception then return jsonb_build_object('error',true,'status',400,'message',sqlerrm);
 when invalid_text_representation or numeric_value_out_of_range then return jsonb_build_object('error',true,'status',400,'message','Check your move and try again.');
end;
$$;
revoke all on all functions in schema signals_private from public,anon,authenticated;
grant usage on schema signals_private to anon,authenticated;
grant execute on function signals_private.execute(text,jsonb,text) to anon,authenticated;
create function public.signals_command(command text,input jsonb,credential text default '') returns jsonb
language sql security invoker set search_path='' as $$select signals_private.execute(command,input,credential);$$;
revoke all on function public.signals_command(text,jsonb,text) from public;
grant execute on function public.signals_command(text,jsonb,text) to anon,authenticated;
commit;
