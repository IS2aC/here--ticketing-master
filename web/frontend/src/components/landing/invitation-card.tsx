// Cartes d'invitation de démonstration (HTML), dans les modèles de la charte :
// Cérémonie (ivoire et or), Rendez-vous (rouge Here), Hommage (pierre, sans rouge ni slash).
// Le sceau Here! en pied de carte est identique sur chaque modèle (monochrome pour l'hommage).

type Model = "ceremonie" | "rendez-vous" | "hommage";

const QR_SIZE = 21;

/** Modules d'un faux QR code, tirés au hasard (graine fixe) hors des trois repères d'angle. */
function qrCells(seed: number): string {
  let s = seed;
  const n = QR_SIZE;
  const cells: string[] = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      s = (s * 16807) % 2147483647;
      const corner = (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
      if (!corner && s / 2147483647 < 0.48) cells.push(`M${x} ${y}h1v1h-1z`);
    }
  }
  return cells.join("");
}

/** Motif décoratif façon QR code (pas un vrai code : la carte est un exemple). */
function FakeQr({ seed }: { seed: number }) {
  const n = QR_SIZE;
  const cells = qrCells(seed);
  const eye = (x: number, y: number) => `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`;
  return (
    <svg viewBox={`-1 -1 ${n + 2} ${n + 2}`} aria-hidden="true" shapeRendering="crispEdges">
      <rect x="-1" y="-1" width={n + 2} height={n + 2} fill="#fff" />
      <path d={`${eye(0, 0)}${eye(n - 7, 0)}${eye(0, n - 7)}`} fill="currentColor" fillRule="evenodd" />
      <path d={cells} fill="currentColor" />
    </svg>
  );
}

function Seal({ guest, detail, code, mono = false, seed }: { guest: string; detail: string; code: string; mono?: boolean; seed: number }) {
  return (
    <div className={`lp-seal${mono ? " mono" : ""}`}>
      <span className="lp-seal-qr">
        <FakeQr seed={seed} />
      </span>
      <span className="lp-seal-txt">
        <small>Invitation personnelle</small>
        <b>{guest}</b>
        <em>{detail}</em>
      </span>
      <span className="lp-seal-mark">
        <i aria-hidden="true">!</i>
        <small>{code}</small>
      </span>
    </div>
  );
}

export function InvitationCard({ model }: { model: Model }) {
  if (model === "ceremonie") {
    return (
      <div className="lp-inv lp-inv--ceremonie" aria-label="Exemple de carte Cérémonie : mariage d'Aya et Koffi">
        <div className="lp-inv-body">
          <small>Mariage</small>
          <p className="lp-inv-names">
            Aya <span>&amp;</span> Koffi
          </p>
          <p className="lp-inv-line">ont la joie de vous inviter à leur union</p>
          <p className="lp-inv-when">Samedi 13 décembre · 15 h</p>
          <p className="lp-inv-where">Paroisse Saint-Jacques, Cocody</p>
        </div>
        <Seal guest="M. et Mme Konan" detail="2 personnes · Table 12" code="INV-AK26-0142" seed={11} />
      </div>
    );
  }
  if (model === "rendez-vous") {
    return (
      <div className="lp-inv lp-inv--rdv" aria-label="Exemple de carte Rendez-vous : les 30 ans d'Awa">
        <div className="lp-inv-body">
          <small>Anniversaire</small>
          <p className="lp-inv-big">
            Awa
            <br />a 30 ans
          </p>
          <p className="lp-inv-when">Vendredi 20 février · 20 h</p>
          <p className="lp-inv-where">Rooftop du Plateau</p>
        </div>
        <Seal guest="Mlle Fatou Diallo" detail="1 personne · Invitée" code="INV-AW30-0057" seed={29} />
      </div>
    );
  }
  return (
    <div className="lp-inv lp-inv--hommage" aria-label="Exemple de carte Hommage">
      <div className="lp-inv-body">
        <small>Hommage</small>
        <p className="lp-inv-line">La famille Kouassi vous invite à la célébration de la vie de</p>
        <p className="lp-inv-names">Jean-Marc Kouassi</p>
        <p className="lp-inv-when">Samedi 7 mars · 9 h</p>
        <p className="lp-inv-where">Église Sainte-Thérèse, Marcory</p>
      </div>
      <Seal guest="Famille N'Guessan" detail="3 personnes" code="INV-JK26-0210" mono seed={47} />
    </div>
  );
}
