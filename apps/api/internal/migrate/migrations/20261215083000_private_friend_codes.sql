-- Older Word Slide development identities used UUIDs as friend codes. The
-- platform contract exposes only an opaque, manually shareable XXXX-XXXX code.
UPDATE "Player"
SET "friendCode" = UPPER(SUBSTRING(MD5("id") FROM 1 FOR 4) || '-' || SUBSTRING(MD5("id") FROM 5 FOR 4))
WHERE "friendCode" !~ '^[A-Z0-9]{4}-[A-Z0-9]{4}$';
