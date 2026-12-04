import { describe, expect, it } from "vitest";
import { createQueue, retryWhileBusy } from "./imageQueue.ts";

describe("file d'attente des images", () => {
  it("une tâche à la fois, dans l'ordre, même si l'une échoue", async () => {
    const run = createQueue();
    const log: string[] = [];
    let active = 0;
    const task = (name: string, fail = false) => async () => {
      active++;
      expect(active).toBe(1);
      log.push(`début ${name}`);
      await new Promise((r) => setTimeout(r, 5));
      log.push(`fin ${name}`);
      active--;
      if (fail) throw new Error(name);
      return name;
    };
    const results = await Promise.allSettled([run(task("a")), run(task("b", true)), run(task("c"))]);
    expect(results.map((r) => r.status)).toEqual(["fulfilled", "rejected", "fulfilled"]);
    expect(log).toEqual(["début a", "fin a", "début b", "fin b", "début c", "fin c"]);
  });

  it("une tâche annulée pendant l'attente ne démarre pas", async () => {
    const run = createQueue();
    const controller = new AbortController();
    let started = false;
    const first = run(() => new Promise((r) => setTimeout(r, 10)));
    const second = run(async () => (started = true), controller.signal);
    controller.abort();
    await first;
    await expect(second).rejects.toBeDefined();
    expect(started).toBe(false);
  });

  it("réessaie tant que le service est occupé, puis rend le dernier résultat", async () => {
    const replies = ["busy", "busy", "ok"];
    let calls = 0;
    const result = await retryWhileBusy(async () => replies[calls++]!, (r) => r === "busy", undefined, [1, 1, 1]);
    expect([result, calls]).toEqual(["ok", 3]);
    calls = 0;
    expect(await retryWhileBusy(async () => (calls++, "busy"), (r) => r === "busy", undefined, [1, 1])).toBe("busy");
    expect(calls).toBe(3);
  });
});
