-- Transactional, capability-authenticated room API. No account needed.
-- Private tables have RLS and no client grants. Every room command locks its row.
-- Names and cards only; no email addresses or learning profiles are collected.
begin;
create schema if not exists memory_private;
revoke all on schema memory_private from public;
create table if not exists memory_private.topics(id text primary key, cards jsonb not null);
create table if not exists memory_private.rooms(
 code text primary key, state jsonb not null, tokens jsonb not null,
 updated_at timestamptz not null default now()
);
alter table memory_private.topics enable row level security;
alter table memory_private.rooms enable row level security;
revoke all on all tables in schema memory_private from public,anon,authenticated;

create or replace function memory_private.execute(command text,input jsonb,credential text)
returns jsonb language plpgsql security definer set search_path='' as $function$
declare
 r memory_private.rooms%rowtype;
 s jsonb; player jsonb; players jsonb; cards jsonb; deck jsonb;
 v_code text; player_id text; secret text; player_name text;
 actor integer; current_turn integer; idx integer; matches jsonb; reveals jsonb;
 now_ms bigint := floor(extract(epoch from clock_timestamp())*1000);
 alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
 visible jsonb; output jsonb; action_changed boolean := false;
 n integer; attempt integer;
begin
 if input is null or jsonb_typeof(input)<>'object' or octet_length(input::text)>4096 or length(credential)>100 then
   raise exception 'Please try that again.';
 end if;
 if command not in ('create','join','get','start','flip','replay','skip') then raise exception 'Please try that again.'; end if;
 if command in ('create','join') then
   player_name:=btrim(regexp_replace(coalesce(input->>'name',''),'[[:cntrl:]]','','g'));
   if length(player_name)<1 or length(player_name)>24 then raise exception 'Please use a name with 1 to 24 characters.'; end if;
 end if;
 if command='create' then
   -- Serialise room allocation and bound anonymous resource use.
   perform pg_advisory_xact_lock(81220261215);
   delete from memory_private.rooms where updated_at<now()-interval '6 hours';
   if (select count(*) from memory_private.rooms)>=2000 then raise exception 'All our game tables are busy. Please try again soon.'; end if;
   select t.cards into cards from memory_private.topics t where t.id=input->>'topicId';
   if cards is null then raise exception 'Choose a topic for your game.'; end if;
   for attempt in 1..100 loop
     v_code:='';for n in 1..4 loop v_code:=v_code||substr(alphabet,1+floor(random()*length(alphabet))::int,1);end loop;
     exit when not exists(select 1 from memory_private.rooms x where x.code=v_code);
   end loop;
   player_id:=gen_random_uuid()::text;secret:=gen_random_uuid()::text||gen_random_uuid()::text;
   player:=jsonb_build_object('id',player_id,'name',player_name,'score',0);
   s:=jsonb_build_object('code',v_code,'topicId',input->>'topicId','status','lobby','hostId',player_id,'players',jsonb_build_array(player),'deck','[]'::jsonb,'matched','[]'::jsonb,'revealed','[]'::jsonb,'turn',0,'round',0,'hideAt',null,'updatedAt',now_ms);
   insert into memory_private.rooms values(v_code,s,jsonb_build_object(player_id,encode(sha256(convert_to(secret,'UTF8')),'hex')),now());
 else
   v_code:=upper(coalesce(input->>'code',''));
   if v_code !~ '^[A-HJ-NP-Z2-9]{4}$' then raise exception 'Check your four-character room code.';end if;
   select x.* into r from memory_private.rooms x where x.code=v_code for update;
   if not found or r.updated_at<now()-interval '6 hours' then raise exception 'That room has closed. Check the code or create a new game.';end if;
   s:=r.state;
   select (p.ordinality-1)::int into actor from jsonb_array_elements(s->'players') with ordinality p(value,ordinality)
    where r.tokens->>(p.value->>'id')=encode(sha256(convert_to(credential,'UTF8')),'hex');
   if command='join' and actor is not null then
     player_id:=s->'players'->actor->>'id';secret:=credential;
   elsif command='join' then
     if s->>'status'<>'lobby' then raise exception 'This game has already started. Ask the host for the next game.';end if;
     if jsonb_array_length(s->'players')>=12 then raise exception 'This room is full. There is space for 12 players.';end if;
     if exists(select 1 from jsonb_array_elements(s->'players') p where lower(p->>'name')=lower(player_name)) then raise exception 'That name is taken. Add an initial or choose a nickname.';end if;
     player_id:=gen_random_uuid()::text;secret:=gen_random_uuid()::text||gen_random_uuid()::text;
     player:=jsonb_build_object('id',player_id,'name',player_name,'score',0);
     s:=jsonb_set(s,'{players}',(s->'players')||jsonb_build_array(player));
     r.tokens:=r.tokens||jsonb_build_object(player_id,encode(sha256(convert_to(secret,'UTF8')),'hex'));
     action_changed:=true;
   elsif actor is null then raise exception 'Please join this room again.';
   end if;
   -- Resolve a missed pair by server time; no host timer is needed.
   if (s->>'hideAt')::bigint is not null and (s->>'hideAt')::bigint<=now_ms then
     s:=s||jsonb_build_object('revealed','[]'::jsonb,'hideAt',null,'turn',((s->>'turn')::int+1)%jsonb_array_length(s->'players'));
     action_changed:=true;
   end if;
   if command in ('start','replay','skip') then
     if s->'players'->actor->>'id'<>s->>'hostId' then raise exception 'Your host will help with that.';end if;
   end if;
   if command in ('start','replay') then
     if command='start' and s->>'status'<>'lobby' or command='replay' and s->>'status'<>'finished' then raise exception 'Please wait for this round to finish.';end if;
     select t.cards into cards from memory_private.topics t where t.id=s->>'topicId';
     select jsonb_agg(d.id order by random()) into deck from (select value as id from jsonb_array_elements(cards) union all select value from jsonb_array_elements(cards)) d;
     select jsonb_agg(jsonb_set(p,'{score}','0'::jsonb)) into players from jsonb_array_elements(s->'players') p;
     s:=s||jsonb_build_object('deck',deck,'players',players,'matched','[]'::jsonb,'revealed','[]'::jsonb,'hideAt',null,'turn',0,'status','playing','round',(s->>'round')::int+1);
     action_changed:=true;
   elsif command='skip' then
     if s->>'status'<>'playing' or jsonb_array_length(s->'revealed')>0 then raise exception 'Finish this pair before skipping.';end if;
     s:=jsonb_set(s,'{turn}',to_jsonb(((s->>'turn')::int+1)%jsonb_array_length(s->'players')));action_changed:=true;
   elsif command='flip' then
     if s->>'status'<>'playing' then raise exception 'This round is not playing yet.';end if;
     if (input->>'round')::int is distinct from (s->>'round')::int then raise exception 'A new round has started. Try again.';end if;
     current_turn:=(s->>'turn')::int;
     if actor<>current_turn then raise exception 'Wait for your turn. You’ll be up soon!';end if;
     if (s->>'hideAt')::bigint is not null then raise exception 'Take a moment to look at both pictures.';end if;
     if jsonb_typeof(input->'index')<>'number' or coalesce(input->>'index','') !~ '^\d+$' then raise exception 'Choose a card on the board.';end if;
     idx:=(input->>'index')::int;
     if idx<0 or idx>=jsonb_array_length(s->'deck') then raise exception 'Choose a card on the board.';end if;
     matches:=s->'matched';reveals:=s->'revealed';
     if not matches @> jsonb_build_array(idx) and not reveals @> jsonb_build_array(idx) then
       reveals:=reveals||jsonb_build_array(idx);s:=jsonb_set(s,'{revealed}',reveals);
       if jsonb_array_length(reveals)=2 then
         if s->'deck'->((reveals->>0)::int)=s->'deck'->((reveals->>1)::int) then
           matches:=matches||reveals;s:=s||jsonb_build_object('matched',matches,'revealed','[]'::jsonb);
           s:=jsonb_set(s,array['players',current_turn::text,'score'],to_jsonb((s->'players'->current_turn->>'score')::int+1));
           if jsonb_array_length(matches)=jsonb_array_length(s->'deck') then s:=jsonb_set(s,'{status}','"finished"'::jsonb);end if;
         else s:=jsonb_set(s,'{hideAt}',to_jsonb(now_ms+1100));end if;
       end if;
       action_changed:=true;
     end if;
   end if;
   if action_changed then
     s:=jsonb_set(s,'{updatedAt}',to_jsonb(now_ms));
     update memory_private.rooms x set state=s,tokens=r.tokens,updated_at=now() where x.code=v_code;
   end if;
 end if;
 -- A client sees only face-up pictures. Other players' credentials never leave storage.
 select coalesce(jsonb_agg(case when (s->'matched') @> jsonb_build_array(d.ordinality-1) or (s->'revealed') @> jsonb_build_array(d.ordinality-1) then d.value else 'null'::jsonb end order by d.ordinality),'[]'::jsonb)
  into visible from jsonb_array_elements(s->'deck') with ordinality d(value,ordinality);
 output:=jsonb_build_object('room',jsonb_set(s,'{deck}',visible));
 if command in ('create','join') then output:=output||jsonb_build_object('playerId',player_id,'token',secret);end if;
 return output;
exception
 when raise_exception then return jsonb_build_object('error',true,'status',400,'message',sqlerrm);
 when invalid_text_representation or numeric_value_out_of_range then return jsonb_build_object('error',true,'status',400,'message','Choose a card on the board.');
end;
$function$;
revoke all on function memory_private.execute(text,jsonb,text) from public;
grant usage on schema memory_private to anon,authenticated;
grant execute on function memory_private.execute(text,jsonb,text) to anon,authenticated;
create or replace function public.memory_command(command text,input jsonb,credential text default '')
returns jsonb language sql security invoker set search_path='' as $function$
 select memory_private.execute(command,input,credential);
$function$;
revoke all on function public.memory_command(text,jsonb,text) from public;
grant execute on function public.memory_command(text,jsonb,text) to anon,authenticated;
insert into memory_private.topics values ('actions','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012", "013", "014", "015", "016", "017", "018", "019", "020", "021", "022", "023", "024", "025", "026", "027", "028", "029", "030", "031", "032"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('animals','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012", "013", "014", "015", "016", "017", "018", "019", "020", "021", "022", "023", "024"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('body-parts','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012", "013", "014", "015", "016", "017", "018", "019", "020", "021", "022", "023", "024"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('christmas','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012", "013", "014", "015", "016", "017", "018", "019", "020"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('family','["001", "002", "003", "004", "005", "006", "007", "008"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('feelings','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('toys','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012", "013", "014", "015", "016"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('classroom-language','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012", "013", "014", "015", "016", "017", "018", "019", "020", "021", "022", "023", "024"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('classroom-objects','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012", "013", "014", "015", "016"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('clothes','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012", "013", "014", "015", "016", "017", "018", "019", "020", "021", "022", "023", "024", "025", "026", "027", "028", "029", "030", "031", "032", "033", "034", "035", "036"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('daily-routines','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('describing-words','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012", "013", "014", "015", "016", "017", "018", "019", "020", "021", "022", "023", "024"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('directions','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('everyday-objects','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012", "013", "014", "015", "016", "017", "018", "019", "020", "021", "022", "023", "024"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('food','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012", "013", "014", "015", "016", "017", "018", "019", "020", "021", "022", "023", "024", "025", "026", "027", "028", "029", "030", "031", "032", "033", "034", "035", "036", "037", "038", "039", "040", "041", "042", "043", "044", "045", "046", "047", "048", "049", "050", "051", "052", "053", "054", "055", "056", "057", "058", "059", "060", "061", "062", "063", "064"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('free-time-activities','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('furniture','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012", "013", "014", "015", "016"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('home','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012", "013", "014", "015", "016"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('home-objects','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('kitchen-objects','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012", "013", "014", "015", "016"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('nature','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012", "013", "014", "015", "016", "017", "018", "019", "020", "021", "022", "023", "024", "025", "026", "027", "028", "029", "030", "031", "032"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('places-in-a-town','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012", "013", "014", "015", "016"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('prepositions-of-place','["001", "002", "003", "004", "005", "006", "007", "008"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('pronouns','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012", "013", "014", "015", "016", "017", "018"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('quantities','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('question-words','["001", "002", "003", "004", "005", "006", "007", "008"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('sports','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012", "013", "014", "015", "016", "017", "018", "019", "020"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('transport','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012", "013", "014", "015", "016"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
insert into memory_private.topics values ('weather','["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012"]'::jsonb) on conflict(id) do update set cards=excluded.cards;
commit;
