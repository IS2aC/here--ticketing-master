-- migrate:up
-- Studio de cartes V2 (Creative Engine V2, ADR-005) : jobs durables. Next crée, lit et annule par l'API ; le
-- worker du studio (même image que le frontend) réclame les jobs par l'API, qui seule touche la base.
--   status : cycle de vie ; stage : étape en cours, pour la progression affichée.
--   lease_until : bail du worker, prolongé à chaque battement. Un job dont le bail expire est marqué en échec
--   (pas de reprise automatique : les appels déjà faits ont pu être facturés).
CREATE TABLE card_studio_jobs (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id          uuid NOT NULL REFERENCES events (id) ON DELETE CASCADE,
  user_id           uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  mode              text NOT NULL CHECK (mode IN ('express', 'studio')),
  brief             jsonb NOT NULL,          -- faits de l'événement (figés à la demande) et intention
  status            text NOT NULL DEFAULT 'queued'
                    CHECK (status IN ('queued', 'running', 'completed', 'failed', 'cancelled')),
  stage             text CHECK (stage IN ('directing', 'planning', 'generating', 'composing', 'reviewing')),
  cancel_requested  boolean NOT NULL DEFAULT false,
  lease_until       timestamptz,
  usage             jsonb NOT NULL DEFAULT '{"llm": 0, "images": 0}',
  result            jsonb,                   -- qualité, cartes (méta et documents), échecs publics
  error             text,                    -- message public d'un échec
  created_at        timestamptz NOT NULL DEFAULT now(),
  started_at        timestamptz,
  finished_at       timestamptz
);

-- Un seul job actif par organisateur (ADR-001, décision 9).
CREATE UNIQUE INDEX card_studio_jobs_one_active ON card_studio_jobs (user_id)
  WHERE status IN ('queued', 'running');
CREATE INDEX card_studio_jobs_queue ON card_studio_jobs (created_at) WHERE status = 'queued';
CREATE INDEX card_studio_jobs_event ON card_studio_jobs (event_id, created_at DESC);

-- Fichiers d'un job : aperçus des cartes et images générées, servis à l'organisateur, recopiés dans
-- card_design_assets quand il choisit une carte (par l'éditeur, avec leur empreinte).
CREATE TABLE card_studio_files (
  job_id        uuid NOT NULL REFERENCES card_studio_jobs (id) ON DELETE CASCADE,
  name          text NOT NULL CHECK (name ~ '^[a-z0-9][a-z0-9.-]{0,95}$'),
  content_type  text NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
  content       bytea NOT NULL,
  PRIMARY KEY (job_id, name)
);

-- migrate:down
DROP TABLE IF EXISTS card_studio_files;
DROP TABLE IF EXISTS card_studio_jobs;
