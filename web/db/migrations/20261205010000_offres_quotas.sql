-- migrate:up
-- Quota mensuel de l'abonnement Pro Starter (3 événements par mois civil) : compteur du mois en cours,
-- remis à zéro au premier événement d'un nouveau mois. Un événement supprimé reste compté.
ALTER TABLE users ADD COLUMN month_events integer NOT NULL DEFAULT 0 CHECK (month_events >= 0);
ALTER TABLE users ADD COLUMN month_events_since date;

-- migrate:down
ALTER TABLE users DROP COLUMN month_events_since;
ALTER TABLE users DROP COLUMN month_events;
