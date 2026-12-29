
create table public.deop_posts (
 id uuid primary key default gen_random_uuid(),
 owner_hash text not null check (owner_hash ~ '^[a-f0-9]{64}$'),
 name text not null check (char_length(name) between 1 and 60),
 kind text not null check (kind in ('message','memory','vision')),
 category text not null check (
  (kind='message' and category in ('Appreciation','New Year Wish','Team Spirit','Shout-out')) or
  (kind='memory' and category in ('Team Moments','Milestones','Events','Behind the Scenes')) or
  (kind='vision' and category in ('Innovation','Learning & Growth','Team Culture','Customer Impact','Personal Goal'))
 ),
 title text not null check (char_length(title) between 1 and 100),
 body text not null check (char_length(body) between 1 and 800),
 photo text check (photo is null or (kind='memory' and length(photo)<=2796250 and photo ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$')),
 created bigint not null default (extract(epoch from clock_timestamp())*1000)::bigint
);
create index deop_posts_created_idx on public.deop_posts(created desc);
create index deop_posts_owner_created_idx on public.deop_posts(owner_hash, created desc);
create table public.deop_reactions (
 post_id uuid not null references public.deop_posts(id) on delete cascade,
 owner_hash text not null check (owner_hash ~ '^[a-f0-9]{64}$'),
 primary key(post_id,owner_hash)
);
alter table public.deop_posts enable row level security;
alter table public.deop_reactions enable row level security;
revoke all on public.deop_posts,public.deop_reactions from public,anon,authenticated;
grant select,insert,delete on public.deop_posts,public.deop_reactions to service_role;
create function public.deop_board_list(p_owner text) returns jsonb
language sql stable security invoker set search_path = '' as $$
 select coalesce(jsonb_agg(to_jsonb(t) order by t.created desc),'[]'::jsonb) from (
 select p.id,p.name,p.kind,p.category,p.title,p.body,(p.photo is not null) as has_photo,p.created,
 (select count(*) from public.deop_reactions r where r.post_id=p.id) as likes,
 exists(select 1 from public.deop_reactions r where r.post_id=p.id and r.owner_hash=p_owner) as liked,
 p.owner_hash=p_owner as mine
 from public.deop_posts p order by p.created desc limit 300
 ) t
$$;
revoke all on function public.deop_board_list(text) from public,anon,authenticated;
grant execute on function public.deop_board_list(text) to service_role;
