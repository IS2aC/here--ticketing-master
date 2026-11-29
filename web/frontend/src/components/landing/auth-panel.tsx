"use client";

import { useEffect, useState, type ReactNode } from "react";
import { LoginForm } from "@/app/(auth)/connexion/form";
import { RegisterForm } from "@/app/(auth)/inscription/form";

type Tab = "inscription" | "connexion";

// Formulaire de la landing : créer un compte ou se connecter, sans quitter la page.
// Mêmes formulaires (et mêmes actions serveur) que /inscription et /connexion.
export function AuthPanel({ google }: { google: ReactNode }) {
  const [tab, setTab] = useState<Tab>("inscription");

  // Un lien vers #se-connecter ouvre directement l'onglet de connexion.
  useEffect(() => {
    const sync = () => {
      if (window.location.hash === "#se-connecter") setTab("connexion");
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const tabs: { id: Tab; label: string }[] = [
    { id: "inscription", label: "Créer un compte" },
    { id: "connexion", label: "Se connecter" },
  ];

  // Les liens « Se connecter » / « Créer un compte » des formulaires changent d'onglet au lieu de quitter la page.
  const onClickCapture = (event: React.MouseEvent) => {
    const link = (event.target as HTMLElement).closest("a");
    const href = link?.getAttribute("href");
    if (href !== "/connexion" && href !== "/inscription") return;
    event.preventDefault();
    setTab(href === "/connexion" ? "connexion" : "inscription");
  };

  return (
    <div className="lp-form" id="se-connecter" onClickCapture={onClickCapture}>
      <div className="lp-form-tabs" role="tablist" aria-label="Accès à Here!">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`lp-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`lp-panel-${t.id}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <p className="lp-form-intro">
        {tab === "inscription"
          ? "Ensuite, créez votre premier événement et importez votre liste d'invités."
          : "Retrouvez vos événements, vos invités et leurs réponses."}
      </p>
      {google}
      <div role="tabpanel" id="lp-panel-inscription" aria-labelledby="lp-tab-inscription" hidden={tab !== "inscription"}>
        <RegisterForm />
      </div>
      <div role="tabpanel" id="lp-panel-connexion" aria-labelledby="lp-tab-connexion" hidden={tab !== "connexion"}>
        <LoginForm />
      </div>
    </div>
  );
}
