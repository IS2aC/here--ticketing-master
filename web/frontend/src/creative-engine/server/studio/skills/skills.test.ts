import { describe, expect, it } from "vitest";
import { LAYOUTS } from "../contracts.ts";
import { eventSkill, getSkill, parseSkill, SKILL_IDS } from "./registry.ts";
import { forDirector, forPlanner, forPromptArchitect, SKILL_BUDGET } from "./selector.ts";

describe("registre des skills", () => {
  it.each(SKILL_IDS)("%s : en-tête cohérent, règles et anti-patterns présents", (id) => {
    const skill = getSkill(id);
    expect(skill.category).toBe(id.split("/")[0]);
    expect(skill.version).toBeGreaterThanOrEqual(1);
    expect(skill.rules.length).toBeGreaterThan(10);
    expect(skill.antiPatterns.length).toBeGreaterThan(5);
  });

  it("refuse une fiche dont l'en-tête ne correspond pas", () => {
    expect(() => parseSkill("events/mariage", "---\nid: events/dot\n---\n## Règles\nx")).toThrow(/annonce « events\/dot »/);
  });

  it("refuse un identifiant hors de la liste, même s'il ressemble à un chemin", () => {
    expect(() => getSkill("../../../../etc/passwd" as never)).toThrow(/Skill inconnue/);
  });

  it("associe les types de Here! aux skills V2, et reprend la fiche V1 sinon", () => {
    expect(eventSkill("funerailles").id).toBe("events/hommage");
    expect(eventSkill("concert_prive").id).toBe("events/concert");
    const bapteme = eventSkill("bapteme");
    expect(bapteme.id).toBe("events-v1/bapteme");
    expect(bapteme.rules.length).toBeGreaterThan(20);
  });
});

describe("sélection des skills", () => {
  it("donne à l'Art Director l'événement, la qualité et tout le catalogue de styles", () => {
    const { skills, text } = forDirector("mariage");
    expect(skills[0]?.id).toBe("events/mariage");
    expect(skills.filter((s) => s.category === "art-direction")).toHaveLength(8);
    expect(text.length).toBeLessThanOrEqual(SKILL_BUDGET);
  });

  it.each(LAYOUTS)("Design Planner (%s) : 4 à 8 skills, styles du concept seulement", (layout) => {
    const { skills, text } = forPlanner("dot", ["art-direction/african-contemporary", "art-direction/quiet-luxury"], layout);
    expect(skills.length).toBeGreaterThanOrEqual(4);
    expect(skills.length).toBeLessThanOrEqual(8);
    expect(skills.filter((s) => s.category === "art-direction").map((s) => s.id)).toEqual([
      "art-direction/african-contemporary",
      "art-direction/quiet-luxury",
    ]);
    expect(text.length).toBeLessThanOrEqual(SKILL_BUDGET);
  });

  it("ignore un style inventé par un agent", () => {
    const { skills } = forPromptArchitect("mariage", ["art-direction/inexistant"]);
    expect(skills.map((s) => s.id)).toEqual(["events/mariage", "quality/anti-patterns"]);
  });
});
