insert into user_meta (user_id, key, value) select id, 'state', '"NW"'::jsonb from users on conflict do nothing;
