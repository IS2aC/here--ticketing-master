-- migrate:up
-- Invités retirés après l'envoi de leur invitation : ils restent comptés dans la limite d'invités de l'offre
-- (sinon on pourrait inviter 25 personnes en Gratuit, les retirer, puis en inviter 25 autres).
ALTER TABLE events ADD COLUMN removed_invited integer NOT NULL DEFAULT 0 CHECK (removed_invited >= 0);

-- migrate:down
ALTER TABLE events DROP COLUMN removed_invited;
