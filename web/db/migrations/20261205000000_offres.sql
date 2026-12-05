-- migrate:up
-- Offres (docs/plan-offres-app.md, docs/here-offres-tarifs.md). Une offre par événement :
--   gratuit, essentiel, premium (particuliers, payés par événement) ;
--   pro_starter, pro (abonnement mensuel du compte, repris par chaque événement créé pendant l'abonnement).
-- Les événements qui existent déjà passent en premium (décision du 05/12/2026) ; les nouveaux, en gratuit par défaut.
CREATE TYPE event_plan AS ENUM ('gratuit', 'essentiel', 'premium', 'pro_starter', 'pro');

ALTER TABLE events ADD COLUMN plan event_plan NOT NULL DEFAULT 'premium';
ALTER TABLE events ALTER COLUMN plan SET DEFAULT 'gratuit';
-- Limite d'invités relevée par l'équipe (devis au-delà de l'offre) ; NULL : limite de l'offre.
ALTER TABLE events ADD COLUMN guest_limit_override integer CHECK (guest_limit_override > 0);
-- Générations de cartes par l'IA (studio et éditeur), comptées pour les offres qui les limitent.
ALTER TABLE events ADD COLUMN ai_generations integer NOT NULL DEFAULT 0 CHECK (ai_generations >= 0);

-- Abonnement des professionnels : actif tant que subscription_until est dans le futur.
ALTER TABLE users ADD COLUMN subscription_plan event_plan CHECK (subscription_plan IN ('pro_starter', 'pro'));
ALTER TABLE users ADD COLUMN subscription_until timestamptz;
-- Date de création de l'événement gratuit du compte (un seul par compte, même s'il est supprimé ensuite).
ALTER TABLE users ADD COLUMN free_event_at timestamptz;

-- Crédits d'événement : un événement Essentiel ou Premium acheté (paiement encaissé par l'équipe),
-- ajouté au compte dans le portail admin et consommé à la création d'un événement.
CREATE TABLE event_credits (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  plan        event_plan NOT NULL CHECK (plan IN ('essentiel', 'premium')),
  granted_by  uuid REFERENCES users (id) ON DELETE SET NULL,
  note        text,                                   -- référence du paiement, par exemple
  created_at  timestamptz NOT NULL DEFAULT now(),
  used_at     timestamptz,                            -- NULL : crédit disponible
  event_id    uuid REFERENCES events (id) ON DELETE SET NULL
);
CREATE INDEX event_credits_available ON event_credits (user_id) WHERE used_at IS NULL;

-- migrate:down
DROP TABLE event_credits;
ALTER TABLE users DROP COLUMN free_event_at;
ALTER TABLE users DROP COLUMN subscription_until;
ALTER TABLE users DROP COLUMN subscription_plan;
ALTER TABLE events DROP COLUMN ai_generations;
ALTER TABLE events DROP COLUMN guest_limit_override;
ALTER TABLE events DROP COLUMN plan;
DROP TYPE event_plan;
