"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";

// Questions fréquentes, avec des réponses écrites d'avance (pas d'IA sur la page publique).
const ANSWERS: Record<string, string> = {
  "Mes invités doivent-ils installer une application ?":
    "Non. Chaque invité reçoit sa carte sur WhatsApp et répond sur une page web, depuis son téléphone. Rien à installer, rien à créer.",
  "Comment importer ma liste d'invités ?":
    "Avec un fichier Excel ou CSV : le nom, le numéro WhatsApp et, si vous le souhaitez, la table et le nombre de personnes. Here! vous signale les numéros à vérifier avant l'envoi.",
  "Qui voit les réponses de mes invités ?":
    "Vous seul, depuis votre tableau de bord. Dans les listes, les numéros de téléphone sont masqués.",
  "Comment se passe l'accueil le jour J ?":
    "Chaque carte porte un QR code personnel. Vos agents le scannent à l'entrée avec un téléphone : Here! indique tout de suite si l'invité est attendu et combien de personnes entrent.",
};

const FALLBACK =
  "Merci pour votre question. Créez votre compte : depuis votre tableau de bord, « Une question ? » vous met en relation avec l'équipe Here!.";

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<{ me: boolean; t: string }[]>([]);
  const [text, setText] = useState("");
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (body.current) body.current.scrollTop = body.current.scrollHeight;
  }, [msgs]);

  const ask = (question: string) => {
    if (!question.trim()) return;
    setMsgs((m) => [...m, { me: true, t: question }, { me: false, t: ANSWERS[question] ?? FALLBACK }]);
    setText("");
  };

  return (
    <>
      <div className={`lp-chat-panel${open ? " open" : ""}`} role="dialog" aria-label="Questions sur Here!" inert={!open}>
        <div className="lp-chat-head">
          <b>Une question ?</b>
          <span>Les réponses aux questions les plus fréquentes.</span>
        </div>
        <div className="lp-chat-body" ref={body} aria-live="polite">
          <div className="lp-msg">Bonjour ! Que souhaitez-vous savoir sur Here! ?</div>
          {msgs.length === 0 && (
            <div className="lp-chat-suggest">
              {Object.keys(ANSWERS).map((question) => (
                <button key={question} type="button" onClick={() => ask(question)}>
                  {question}
                </button>
              ))}
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={`lp-msg${m.me ? " me" : ""}`}>
              {m.t}
            </div>
          ))}
        </div>
        <form
          className="lp-chat-input"
          onSubmit={(e) => {
            e.preventDefault();
            ask(text);
          }}
        >
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Votre question" aria-label="Votre question" />
          <button type="submit" className={text.trim() ? "ready" : ""} aria-label="Envoyer">
            <Icon name="envoyer" width={20} height={20} />
          </button>
        </form>
      </div>
      <button
        type="button"
        className="lp-chat-fab"
        aria-expanded={open}
        aria-label={open ? "Fermer les questions" : "Poser une question"}
        onClick={() => setOpen((o) => !o)}
      >
        <span>{open ? <Icon name="decline" width={22} height={22} /> : <Icon name="message" width={22} height={22} />}</span>
      </button>
    </>
  );
}
