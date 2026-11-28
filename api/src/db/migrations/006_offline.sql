alter table answers add column client_id uuid;
create unique index answers_user_client_id on answers (user_id, client_id);
