"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { askVisitorAssistant, type VisitorMessage } from "./actions";

// Questions fréquentes, avec des réponses écrites d'avance. Toute autre question part à l'assistant du support.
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

// Assistant absent ou indisponible.
const FALLBACK =
  "Je n'ai pas de réponse toute prête à cette question. Créez votre compte : depuis votre tableau de bord, « Une question ? » vous met en relation avec l'équipe Here!.";
// L'assistant passe la main à l'équipe.
const TEAM =
  "Pour en parler avec l'équipe Here!, créez votre compte : « Une question ? », dans votre tableau de bord, vous met en relation avec elle.";

/** Même question à la casse, aux accents et à la ponctuation près. */
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const PRESET = new Map(Object.entries(ANSWERS).map(([q, a]) => [normalize(q), a]));

type Msg = { me: boolean; t: string; ai?: boolean };

const OPEN_CHAT = "here:ouvrir-questions";

/** Bouton qui ouvre la bulle « Une question ? ». */
export function OpenChatButton({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_CHAT))}>
      {children}
    </button>
  );
}

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [pending, startTransition] = useTransition();
  const body = useRef<HTMLDivElement>(null);

  // D'autres boutons de la page (FAQ, pied de page) ouvrent la bulle avec l'événement OPEN_CHAT.
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_CHAT, show);
    return () => window.removeEventListener(OPEN_CHAT, show);
  }, []);

  useEffect(() => {
    if (body.current) body.current.scrollTop = body.current.scrollHeight;
  }, [msgs, pending]);

  const ask = (raw: string) => {
    const question = raw.trim();
    if (!question || pending) return;
    setText("");
    const preset = PRESET.get(normalize(question));
    if (preset) {
      setMsgs((m) => [...m, { me: true, t: question }, { me: false, t: preset }]);
      return;
    }
    const next = [...msgs, { me: true, t: question }];
    setMsgs(next);
    // L'assistant reçoit toute la discussion, réponses toutes prêtes comprises.
    const history: VisitorMessage[] = next.map((m) => ({ role: m.me ? "user" : "assistant", content: m.t }));
    startTransition(async () => {
      const answer = await askVisitorAssistant(history);
      const replies: Msg[] = [];
      if (answer.reply) replies.push({ me: false, t: answer.reply, ai: true });
      if (answer.escalate) replies.push({ me: false, t: TEAM });
      if (!answer.reply && !answer.escalate) replies.push({ me: false, t: answer.message ?? FALLBACK });
      setMsgs((m) => [...m, ...replies]);
    });
  };

  return (
    <>
      <div className={`lp-chat-panel${open ? " open" : ""}`} role="dialog" aria-label="Questions sur Here!" inert={!open}>
        <div className="lp-chat-head">
          <b>Une question ?</b>
          <span>Choisissez une question ou écrivez la vôtre.</span>
        </div>
        <div className="lp-chat-body" ref={body} aria-live="polite" aria-busy={pending}>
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
              {m.ai ? <small className="lp-msg-from">Assistant Here!</small> : null}
              {m.t}
            </div>
          ))}
          {pending ? (
            <div className="lp-msg lp-msg-typing" role="status">
              <span className="lp-typing" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="lp-sr">L&apos;assistant écrit…</span>
            </div>
          ) : null}
        </div>
        <form
          className="lp-chat-input"
          onSubmit={(e) => {
            e.preventDefault();
            ask(text);
          }}
        >
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Votre question"
            aria-label="Votre question"
            maxLength={1000}
          />
          <button type="submit" className={text.trim() && !pending ? "ready" : ""} disabled={pending} aria-label="Envoyer">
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
