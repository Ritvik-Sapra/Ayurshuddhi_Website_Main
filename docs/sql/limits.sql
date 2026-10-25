-- Length limits on contact_messages, mirroring packages/shared/src/schemas/limits.ts.
--
-- Run once in the Supabase SQL editor (Database > SQL Editor). Not applied by the app.
--
-- Each constraint is added NOT VALID first: it applies to every new or updated row at once, but
-- the rows already in the table are not scanned, so an old long message cannot block the change.
-- The VALIDATE statements below are separate on purpose. Run them after checking that no old row
-- is over a limit (this should return no rows):
--
--   select id from contact_messages
--   where char_length(name) > 80 or char_length(email) > 254 or char_length(phone) > 20
--      or char_length(subject) > 120 or char_length(message) > 1000;
--
-- If it returns rows, shorten or delete them (or leave the constraint NOT VALID: new rows are
-- still protected), then run the VALIDATE statements.

begin;

-- The message limit drops from 2000 to 1000: replace the old constraint of the same name.
alter table contact_messages drop constraint if exists contact_messages_message_check;
alter table contact_messages drop constraint if exists contact_messages_name_check;
alter table contact_messages drop constraint if exists contact_messages_email_check;
alter table contact_messages drop constraint if exists contact_messages_subject_check;
alter table contact_messages drop constraint if exists contact_messages_phone_check;

alter table contact_messages
  add constraint contact_messages_name_check check (char_length(name) <= 80) not valid;
alter table contact_messages
  add constraint contact_messages_email_check check (char_length(email) <= 254) not valid;
alter table contact_messages
  add constraint contact_messages_subject_check check (char_length(subject) <= 120) not valid;
alter table contact_messages
  add constraint contact_messages_phone_check check (char_length(phone) <= 20) not valid;
alter table contact_messages
  add constraint contact_messages_message_check check (char_length(message) <= 1000) not valid;

commit;

-- Second step: scan the existing rows.
alter table contact_messages validate constraint contact_messages_name_check;
alter table contact_messages validate constraint contact_messages_email_check;
alter table contact_messages validate constraint contact_messages_subject_check;
alter table contact_messages validate constraint contact_messages_phone_check;
alter table contact_messages validate constraint contact_messages_message_check;
