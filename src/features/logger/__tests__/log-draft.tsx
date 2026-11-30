import { act, renderHook } from "@testing-library/react-native";
import { _generateItem } from "@/testing/log-item";
import type { LogItem } from "@/features/logs";
import { finalizeDraft } from "../finalize-draft";
import type { LogDraft } from "../finalize-draft";
import { LogDraftProvider, useLogDraft } from "../log-draft";

const DAY = "2026-10-02";

const BERLIN = { latitude: 52.52, longitude: 13.405, name: "Mitte, Berlin" };
const HAMBURG = { latitude: 53.551, longitude: 9.993, name: "Hamburg" };

const createDraft = (overrides: Partial<LogDraft> = {}): LogDraft => ({
  ..._generateItem({ dateTime: `${DAY}T12:00:00`, message: "" }),
  rating: null,
  sleep: { quality: null },
  ...overrides,
});

const entriesOnDay = (count: number): LogItem[] => [
  // Another day never counts.
  _generateItem({ dateTime: "2026-10-01T12:00:00" }),
  ...Array.from({ length: count }, (_, index) =>
    _generateItem({ dateTime: `${DAY}T0${index + 1}:00:00` })
  ),
];

describe("finalizeDraft()", () => {
  test("stores an unrated draft as neutral and keeps the draft unchanged", () => {
    const draft = createDraft();

    const { item, hasRating } = finalizeDraft(draft, []);

    expect(item.rating).toBe("neutral");
    expect(hasRating).toBe(false);
    expect(draft.rating).toBeNull();
  });

  test("keeps the picked rating", () => {
    const { item, hasRating } = finalizeDraft(
      createDraft({ rating: "very_good" }),
      []
    );

    expect(item.rating).toBe("very_good");
    expect(hasRating).toBe(true);
  });

  test("keeps a null sleep quality", () => {
    const { item } = finalizeDraft(createDraft(), []);

    expect(item.sleep.quality).toBeNull();
  });

  test.each([
    { count: 0, closeTo: "back" },
    { count: 1, closeTo: "calendar" },
    { count: 2, closeTo: "back" },
  ])(
    "closes to $closeTo with $count other entries that day",
    ({ count, closeTo }) => {
      expect(finalizeDraft(createDraft(), entriesOnDay(count)).closeTo).toBe(
        closeTo
      );
    }
  );

  test("does not count the edited entry itself", () => {
    const draft = createDraft();
    const stored = _generateItem({ id: draft.id, dateTime: draft.dateTime });

    expect(finalizeDraft(draft, [stored, ...entriesOnDay(1)]).closeTo).toBe(
      "calendar"
    );
  });

  test("an edit stores a new day only with a new time", () => {
    // Stored day differs from the day the entry is shown on.
    const stored = _generateItem({
      date: "2026-10-03",
      dateTime: `${DAY}T12:00:00`,
    });
    const draft = createDraft({ ...stored, date: DAY });

    expect(finalizeDraft(draft, [stored]).item.date).toBe("2026-10-03");
    expect(
      finalizeDraft({ ...draft, dateTime: `${DAY}T13:00:00` }, [stored]).item
        .date
    ).toBe(DAY);
  });
});

const renderDraft = (initialDraft: LogDraft) =>
  renderHook(() => useLogDraft(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <LogDraftProvider initialDraft={initialDraft}>
        {children}
      </LogDraftProvider>
    ),
  });

describe("useLogDraft()", () => {
  test("setDateTime moves the day with the time", async () => {
    const hook = await renderDraft(createDraft());

    await act(() => {
      hook.result.current.setDateTime("2026-09-30T23:30:00");
    });

    expect(hook.result.current.draft).toEqual(
      expect.objectContaining({
        dateTime: "2026-09-30T23:30:00",
        date: "2026-09-30",
      })
    );
  });

  test("commit includes a rating set in the same event", async () => {
    const hook = await renderDraft(createDraft());

    let committed: ReturnType<typeof finalizeDraft> | undefined;
    await act(() => {
      hook.result.current.setRating("bad");
      committed = hook.result.current.commit([]);
    });

    expect(committed?.item.rating).toBe("bad");
  });

  test("an edit keeps fields it does not touch", async () => {
    const hook = await renderDraft(
      createDraft({ sleep: { quality: "very_good" } })
    );

    await act(() => {
      hook.result.current.typeMessage("After edit");
      hook.result.current.flushMessage();
    });

    expect(hook.result.current.draft).toEqual(
      expect.objectContaining({
        message: "After edit",
        sleep: { quality: "very_good" },
      })
    );
    expect(hook.result.current.isDirty).toBe(true);
  });

  test("typed note reaches commit before a flush", async () => {
    const hook = await renderDraft(createDraft());

    await act(() => {
      hook.result.current.typeMessage("Half");
      hook.result.current.typeMessage("Half typed");
    });

    expect(hook.result.current.isDirty).toBe(true);
    expect(hook.result.current.hasContent).toBe(true);
    expect(hook.result.current.commit([]).item.message).toBe("Half typed");
  });

  test("clearing the typed note clears content", async () => {
    const hook = await renderDraft(createDraft());

    await act(() => {
      hook.result.current.typeMessage("a");
    });
    await act(() => {
      hook.result.current.typeMessage("");
    });

    expect(hook.result.current.hasContent).toBe(false);
  });

  test("emotions and photos count as content", async () => {
    const hook = await renderDraft(createDraft());
    expect(hook.result.current.hasContent).toBe(false);

    await act(() => {
      hook.result.current.setEmotions(["accomplished"]);
    });
    expect(hook.result.current.hasContent).toBe(true);

    await act(() => {
      hook.result.current.discard();
    });
    expect(hook.result.current.hasContent).toBe(false);
    expect(hook.result.current.isDirty).toBe(false);

    await act(() => {
      hook.result.current.setPhotos([
        {
          id: "photo-1",
          fileName: "photo-1.jpg",
          width: 1,
          height: 1,
          createdAt: `${DAY}T10:00:00.000Z`,
          source: "library",
        },
      ]);
    });
    expect(hook.result.current.hasContent).toBe(true);
  });

  test("a sleep quality counts as content and clears with null", async () => {
    const hook = await renderDraft(createDraft());

    await act(() => {
      hook.result.current.setSleepQuality("good");
    });
    expect(hook.result.current.draft.sleep.quality).toBe("good");
    expect(hook.result.current.hasContent).toBe(true);

    let committed: ReturnType<typeof finalizeDraft> | undefined;
    await act(() => {
      hook.result.current.setSleepQuality(null);
      committed = hook.result.current.commit([]);
    });
    expect(committed?.item.sleep.quality).toBeNull();
    expect(hook.result.current.hasContent).toBe(false);
  });

  test("a passive location fills the draft without making it dirty", async () => {
    const hook = await renderDraft(createDraft());

    await act(() => {
      hook.result.current.prefillLocation(BERLIN);
    });

    expect(hook.result.current.draft.location).toEqual(BERLIN);
    expect(hook.result.current.isDirty).toBe(false);
    expect(hook.result.current.commit([]).item.location).toEqual(BERLIN);
  });

  test("Apple Health sleep fills an empty quality and keeps the draft clean", async () => {
    const hook = await renderDraft(createDraft());

    await act(() => {
      hook.result.current.prefillSleepQuality("good");
    });

    expect(hook.result.current.draft.sleep.quality).toBe("good");
    expect(hook.result.current.isDirty).toBe(false);
    expect(hook.result.current.commit([]).item.sleep.quality).toBe("good");
  });

  test("Apple Health sleep never replaces a picked quality", async () => {
    const hook = await renderDraft(createDraft());

    await act(() => {
      hook.result.current.setSleepQuality("bad");
      hook.result.current.prefillSleepQuality("good");
    });

    expect(hook.result.current.draft.sleep.quality).toBe("bad");
  });

  test("Apple Health sleep replaces an earlier prefill and drops without making the draft dirty", async () => {
    const hook = await renderDraft(createDraft());

    await act(() => {
      hook.result.current.prefillSleepQuality("good");
      hook.result.current.prefillSleepQuality("bad");
    });
    expect(hook.result.current.draft.sleep.quality).toBe("bad");

    await act(() => {
      hook.result.current.dropPrefilledSleepQuality();
    });
    expect(hook.result.current.draft.sleep.quality).toBeNull();
    expect(hook.result.current.isDirty).toBe(false);
  });

  test("dropping Apple Health sleep keeps a picked or stored quality", async () => {
    const stored = await renderDraft(
      createDraft({ sleep: { quality: "bad" } })
    );
    await act(() => {
      stored.result.current.prefillSleepQuality("good");
      stored.result.current.dropPrefilledSleepQuality();
    });
    expect(stored.result.current.draft.sleep.quality).toBe("bad");

    const picked = await renderDraft(createDraft());
    await act(() => {
      picked.result.current.prefillSleepQuality("good");
      picked.result.current.setSleepQuality("very_good");
      picked.result.current.dropPrefilledSleepQuality();
    });
    expect(picked.result.current.draft.sleep.quality).toBe("very_good");
  });

  test("a passive location never replaces the user's pick", async () => {
    const hook = await renderDraft(createDraft());

    await act(() => {
      hook.result.current.setLocation(HAMBURG);
      hook.result.current.prefillLocation(BERLIN);
    });
    expect(hook.result.current.draft.location).toEqual(HAMBURG);

    await act(() => {
      hook.result.current.setLocation(undefined);
      hook.result.current.prefillLocation(BERLIN);
    });
    expect(hook.result.current.draft.location).toBeUndefined();
    expect(hook.result.current.isDirty).toBe(true);
  });

  test("a passive location keeps the stored location of an edit", async () => {
    const hook = await renderDraft(createDraft({ location: HAMBURG }));

    await act(() => {
      hook.result.current.prefillLocation(BERLIN);
    });

    expect(hook.result.current.draft.location).toEqual(HAMBURG);
  });

  test("dropping a passive location keeps a picked one", async () => {
    const hook = await renderDraft(createDraft());

    await act(() => {
      hook.result.current.prefillLocation(BERLIN);
      hook.result.current.dropPrefilledLocation();
    });
    expect(hook.result.current.draft.location).toBeUndefined();
    expect(hook.result.current.isDirty).toBe(false);

    await act(() => {
      hook.result.current.setLocation(HAMBURG);
      hook.result.current.dropPrefilledLocation();
    });
    expect(hook.result.current.draft.location).toEqual(HAMBURG);
  });

  test("dropping keeps the stored location of an edit", async () => {
    const hook = await renderDraft(createDraft({ location: HAMBURG }));

    await act(() => {
      hook.result.current.dropPrefilledLocation();
    });

    expect(hook.result.current.draft.location).toEqual(HAMBURG);
  });
});
