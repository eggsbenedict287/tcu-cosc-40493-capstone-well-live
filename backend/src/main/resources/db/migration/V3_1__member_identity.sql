ALTER TABLE members ADD COLUMN username VARCHAR(30) UNIQUE;
ALTER TABLE members ADD COLUMN anonymous_handle UUID DEFAULT gen_random_uuid() NOT NULL UNIQUE;
ALTER TABLE members ADD COLUMN display_mode VARCHAR(12) DEFAULT 'ANONYMOUS' NOT NULL;
ALTER TABLE members ADD COLUMN display_name VARCHAR(160);
ALTER TABLE members ADD COLUMN display_name_key VARCHAR(240) UNIQUE;
ALTER TABLE members ADD CONSTRAINT member_display_choice CHECK (
    (display_mode = 'ANONYMOUS' AND display_name IS NULL AND display_name_key IS NULL) OR
    (display_mode = 'NAMED' AND display_name IS NOT NULL AND display_name_key IS NOT NULL)
);
