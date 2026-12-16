begin;
create schema shopping_private;
revoke all on schema shopping_private from public;
create table shopping_private.items(id text primary key,data jsonb not null);
create table shopping_private.rooms(code text primary key,state jsonb not null,tokens jsonb not null,updated_at timestamptz not null default now());
alter table shopping_private.items enable row level security;
alter table shopping_private.rooms enable row level security;
revoke all on all tables in schema shopping_private from public,anon,authenticated;
create policy shopping_items_no_direct on shopping_private.items for all to anon,authenticated using(false) with check(false);
create policy shopping_rooms_no_direct on shopping_private.rooms for all to anon,authenticated using(false) with check(false);
create function shopping_private.new_round(s jsonb) returns jsonb language plpgsql set search_path='' as $$
declare picked jsonb;deck jsonb;players jsonb;n integer:=jsonb_array_length(s->'players');
begin
 if n<2 or n>6 then raise exception 'Gather 2 to 6 players before starting.';end if;
 select jsonb_agg(x.id) into picked from(select i.id from shopping_private.items i where not coalesce(s->'stock','[]'::jsonb) @> to_jsonb(i.id) order by random() limit 48)x;
 if jsonb_array_length(picked)<>48 then raise exception 'The shop needs a moment. Please try again.';end if;
 select jsonb_agg(v order by random()) into deck from jsonb_array_elements(picked)v;
 select jsonb_agg(p.value||jsonb_build_object('style',p.ordinality-1,'list',(select jsonb_agg(x.value order by x.ordinality) from jsonb_array_elements(picked) with ordinality x(value,ordinality) where x.ordinality between (p.ordinality-1)*8+1 and p.ordinality*8),'collected','[]'::jsonb) order by p.ordinality) into players from jsonb_array_elements(s->'players') with ordinality p(value,ordinality);
 return s||jsonb_build_object('players',players,'deck',deck,'stock',(select jsonb_agg(v order by v) from jsonb_array_elements(picked)v),'taken','[]'::jsonb,'revealed',null,'resolveAt',null,'lastMove',null,'winnerId',null,'status','playing','turn',coalesce((s->>'round')::int,0)%n,'turnSerial',0,'round',coalesce((s->>'round')::int,0)+1);
end;$$;
create function shopping_private.snapshot(s jsonb,viewer integer,now_ms bigint) returns jsonb language sql immutable set search_path='' as $$
 select (s-'deck')||jsonb_build_object('viewer',viewer,'serverNow',now_ms,'deck',coalesce((select jsonb_agg(case when (s->'taken') @> jsonb_build_array(x.ordinality-1) or (s->>'revealed')::int=x.ordinality-1 then x.value else 'null'::jsonb end order by x.ordinality) from jsonb_array_elements(coalesce(s->'deck','[]'::jsonb)) with ordinality x(value,ordinality)),'[]'::jsonb));
$$;
create function shopping_private.execute(command text,input jsonb,credential text) returns jsonb language plpgsql security definer set search_path='' as $$
declare r shopping_private.rooms%rowtype;s jsonb;v_code text;player_name text;player_id text;secret text;actor integer;idx integer;turn_value integer;id_value text;hit boolean;changed boolean:=false;now_ms bigint:=floor(extract(epoch from clock_timestamp())*1000);alphabet constant text:='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';n integer;attempt integer;
begin
 if input is null or jsonb_typeof(input)<>'object' or octet_length(input::text)>4096 or credential is null or length(credential)>100 or command is null or command not in ('create','join','get','start','flip','replay','skip') then raise exception 'Please try that again.';end if;
 if command in ('create','join') then player_name:=btrim(regexp_replace(coalesce(input->>'name',''),'[[:cntrl:]]','','g'));if length(player_name)<1 or length(player_name)>24 then raise exception 'Use a first name or nickname with 1 to 24 characters.';end if;end if;
 if command='create' then
  perform pg_advisory_xact_lock(81220261216);
  delete from shopping_private.rooms where updated_at<now()-interval '6 hours';
  if (select count(*) from shopping_private.rooms)>=2000 then raise exception 'Our shops are busy. Please try again shortly.';end if;
  for attempt in 1..100 loop v_code:='';for n in 1..4 loop v_code:=v_code||substr(alphabet,1+floor(random()*length(alphabet))::int,1);end loop;exit when not exists(select 1 from shopping_private.rooms x where x.code=v_code);end loop;
  player_id:=gen_random_uuid()::text;secret:=gen_random_uuid()::text||gen_random_uuid()::text;
  s:=jsonb_build_object('code',v_code,'hostId',player_id,'players',jsonb_build_array(jsonb_build_object('id',player_id,'name',player_name,'style',0,'list','[]'::jsonb,'collected','[]'::jsonb)),'status','lobby','round',0,'version',1,'deck','[]'::jsonb,'stock','[]'::jsonb,'taken','[]'::jsonb,'revealed',null,'resolveAt',null,'turn',0,'turnSerial',0,'winnerId',null,'lastMove',null);
  insert into shopping_private.rooms values(v_code,s,jsonb_build_object(player_id,encode(sha256(convert_to(secret,'UTF8')),'hex')),now());
  return jsonb_build_object('room',shopping_private.snapshot(s,0,now_ms),'playerId',player_id,'token',secret);
 end if;
 v_code:=upper(coalesce(input->>'code',''));if v_code !~ '^[A-HJ-NP-Z2-9]{4}$' then raise exception 'Check your four-character room code.';end if;
 select x.* into r from shopping_private.rooms x where x.code=v_code for update;
 if not found or r.updated_at<now()-interval '6 hours' then raise exception 'This shop has closed. Create a fresh game together.';end if;s:=r.state;
 select (p.ordinality-1)::int into actor from jsonb_array_elements(s->'players') with ordinality p(value,ordinality) where r.tokens->>(p.value->>'id')=encode(sha256(convert_to(credential,'UTF8')),'hex');
 if command='join' and actor is not null then return jsonb_build_object('room',shopping_private.snapshot(s,actor,now_ms),'playerId',s->'players'->actor->>'id','token',credential);
 elsif command='join' then
  if s->>'status'<>'lobby' then raise exception 'This shopping trip has started. Join the next round.';end if;
  if jsonb_array_length(s->'players')>=6 then raise exception 'This shop is full. There is room for 6 players.';end if;
  if exists(select 1 from jsonb_array_elements(s->'players')p where lower(p->>'name')=lower(player_name)) then raise exception 'That name is taken. Add an initial or choose a nickname.';end if;
  player_id:=gen_random_uuid()::text;secret:=gen_random_uuid()::text||gen_random_uuid()::text;actor:=jsonb_array_length(s->'players');
  s:=jsonb_set(s,'{players}',(s->'players')||jsonb_build_array(jsonb_build_object('id',player_id,'name',player_name,'style',actor,'list','[]'::jsonb,'collected','[]'::jsonb)));r.tokens:=r.tokens||jsonb_build_object(player_id,encode(sha256(convert_to(secret,'UTF8')),'hex'));changed:=true;
 elsif actor is null then raise exception 'Join this room on this browser to continue.';end if;
 if s->>'status'='playing' and (s->>'resolveAt')::bigint is not null and (s->>'resolveAt')::bigint<=now_ms then s:=s||jsonb_build_object('revealed',null,'resolveAt',null,'turn',((s->>'turn')::int+1)%jsonb_array_length(s->'players'),'turnSerial',(s->>'turnSerial')::int+1);changed:=true;end if;
 if command in ('start','replay','skip') and s->'players'->actor->>'id'<>s->>'hostId' then raise exception 'Your host can help with that.';end if;
 if command in ('start','replay') then
  if command='start' and s->>'status'<>'lobby' or command='replay' and s->>'status'<>'finished' then raise exception 'Finish this shopping trip before starting another.';end if;
  s:=shopping_private.new_round(s);changed:=true;
 elsif command in ('flip','skip') then
  if s->>'status'<>'playing' then raise exception 'This shopping round is not playing yet.';end if;
  if (input->>'round')::int is distinct from (s->>'round')::int or (input->>'turnSerial')::int is distinct from (s->>'turnSerial')::int then raise exception 'The next turn has started. Take another look.';end if;
  turn_value:=(s->>'turn')::int;
  if command='skip' then
   if (s->>'resolveAt')::bigint is not null then raise exception 'Let this card finish before skipping a turn.';end if;
   s:=s||jsonb_build_object('turn',(turn_value+1)%jsonb_array_length(s->'players'),'turnSerial',(s->>'turnSerial')::int+1);changed:=true;
  else
   if actor<>turn_value then raise exception 'Wait for your turn. Your basket will have its moment.';end if;
   if jsonb_typeof(input->'index')<>'number' or coalesce(input->>'index','') !~ '^\d+$' then raise exception 'Choose a card from the shop.';end if;idx:=(input->>'index')::int;
   if idx<0 or idx>47 then raise exception 'Choose a card from the shop.';end if;
   if (s->>'resolveAt')::bigint is not null then
    if (s->>'revealed')::int<>idx then raise exception 'Take a moment to look at this item.';end if;
   elsif not (s->'taken') @> jsonb_build_array(idx) then
    id_value:=s->'deck'->>idx;hit:=(s->'players'->actor->'list') @> to_jsonb(id_value);
    s:=s||jsonb_build_object('revealed',idx,'resolveAt',now_ms+1300,'lastMove',jsonb_build_object('index',idx,'id',id_value,'by',actor,'hit',hit));
    if hit then
     s:=jsonb_set(s,array['players',actor::text,'collected'],(s->'players'->actor->'collected')||jsonb_build_array(id_value));s:=jsonb_set(s,'{taken}',(s->'taken')||jsonb_build_array(idx));
     if jsonb_array_length(s->'players'->actor->'collected')=8 then s:=s||jsonb_build_object('status','finished','winnerId',s->'players'->actor->>'id','resolveAt',null);end if;
    end if;changed:=true;
   end if;
  end if;
 end if;
 if changed then s:=jsonb_set(s,'{version}',to_jsonb((s->>'version')::int+1));update shopping_private.rooms x set state=s,tokens=r.tokens,updated_at=now() where x.code=v_code;end if;
 if command='join' then return jsonb_build_object('room',shopping_private.snapshot(s,actor,now_ms),'playerId',player_id,'token',secret);end if;
 return jsonb_build_object('room',shopping_private.snapshot(s,actor,now_ms));
exception when raise_exception then return jsonb_build_object('error',true,'status',400,'message',sqlerrm);
 when invalid_text_representation or numeric_value_out_of_range then return jsonb_build_object('error',true,'status',400,'message','Check your move and try again.');
end;$$;
revoke all on all functions in schema shopping_private from public,anon,authenticated;
grant usage on schema shopping_private to anon,authenticated;
grant execute on function shopping_private.execute(text,jsonb,text) to anon,authenticated;
create function public.shopping_command(command text,input jsonb,credential text default '') returns jsonb language sql security invoker set search_path='' as $$ select shopping_private.execute(command,input,credential); $$;
revoke all on function public.shopping_command(text,jsonb,text) from public;
grant execute on function public.shopping_command(text,jsonb,text) to anon,authenticated;
commit;
