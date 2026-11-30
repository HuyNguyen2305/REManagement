-- Emails are compared lowercased (invites, sign-in); make stored ones match.
UPDATE "users" SET "email" = lower("email") WHERE "email" <> lower("email");
