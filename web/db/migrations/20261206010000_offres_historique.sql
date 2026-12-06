-- migrate:up
-- Historique des offres activées par l'équipe Here! (portail admin) : qui a fait quoi, quand, pour quel compte.
CREATE TABLE plan_changes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,   -- compte concerné
  event_id    uuid REFERENCES events (id) ON DELETE SET NULL,          -- événement concerné, s'il y en a un
  staff_id    uuid REFERENCES users (id) ON DELETE SET NULL,           -- membre de l'équipe
  summary     text NOT NULL,                                            -- ce qui a changé, en clair
  note        text,                                                     -- référence du paiement, par exemple
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX plan_changes_user_idx ON plan_changes (user_id, created_at DESC);

-- migrate:down
DROP TABLE plan_changes;
