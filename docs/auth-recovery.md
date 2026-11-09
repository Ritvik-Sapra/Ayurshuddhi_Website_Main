# Password recovery deployment

Apply `docs/sql/password-recovery-grants.sql` before deploying the web application. The app's database role needs SELECT, INSERT, UPDATE and DELETE on the recovery table. Browser-facing Supabase roles must have no grants.

Configure the Supabase recovery email template to link to the web application's
`{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`.
The confirmation page consumes the link only after the user presses Continue.
OAuth callbacks cannot issue a password recovery grant. A grant is tied to the
verified user and a private browser cookie, expires after ten minutes, and is
consumed when Auth accepts a password change.
