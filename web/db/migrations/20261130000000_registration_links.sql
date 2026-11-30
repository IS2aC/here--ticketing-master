-- migrate:up
-- Lien d'inscription : l'organisateur partage un lien par catégorie (« Famille de la mariée », « Collègues »…).
-- Chaque personne qui l'ouvre donne son nom, son numéro WhatsApp et sa réponse ; sa demande attend la
-- validation de l'organisateur. Validée, elle devient un invité de la catégorie du lien.
CREATE TABLE registration_links (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id     uuid NOT NULL REFERENCES events (id) ON DELETE CASCADE,
  category_id  uuid NOT NULL,
  token        text NOT NULL UNIQUE,         -- dans l'adresse /inscription/<jeton> ; long et aléatoire
  created_at   timestamptz NOT NULL DEFAULT now(),
  revoked_at   timestamptz,                   -- lien désactivé : le formulaire est fermé
  FOREIGN KEY (category_id, event_id) REFERENCES guest_categories (id, event_id) ON DELETE CASCADE
);

-- Un seul lien actif par catégorie : en créer un nouveau désactive l'ancien.
CREATE UNIQUE INDEX registration_links_active_idx ON registration_links (category_id) WHERE revoked_at IS NULL;
CREATE INDEX registration_links_event_id_idx ON registration_links (event_id);

CREATE TYPE registration_status AS ENUM ('pending', 'approved', 'rejected');

CREATE TABLE registration_requests (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id      uuid NOT NULL REFERENCES registration_links (id) ON DELETE CASCADE,
  event_id     uuid NOT NULL REFERENCES events (id) ON DELETE CASCADE,
  last_name    text,
  first_names  text,
  display_name text NOT NULL,
  phone        text NOT NULL,                 -- normalisé (+225…)
  attending    boolean NOT NULL,              -- « Je viens » / « Je ne viens pas »
  seats        integer NOT NULL DEFAULT 1 CHECK (seats BETWEEN 1 AND 20),
  message      text,
  status       registration_status NOT NULL DEFAULT 'pending',
  guest_id     uuid REFERENCES guests (id) ON DELETE SET NULL, -- l'invité créé à la validation
  created_at   timestamptz NOT NULL DEFAULT now(),
  decided_at   timestamptz
);

-- Une demande en attente par numéro et par événement.
CREATE UNIQUE INDEX registration_requests_pending_idx ON registration_requests (event_id, phone) WHERE status = 'pending';
CREATE INDEX registration_requests_event_status_idx ON registration_requests (event_id, status);

-- migrate:down
DROP TABLE registration_requests;
DROP TYPE registration_status;
DROP TABLE registration_links;
