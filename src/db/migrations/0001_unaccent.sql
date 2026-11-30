-- Accent-insensitive search (step 6): "nguyen" finds "Nguyễn", "den" finds "đèn". See src/lib/search.ts.
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA extensions;
