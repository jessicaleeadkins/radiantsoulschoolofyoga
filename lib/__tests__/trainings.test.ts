import {
  activeTrainings,
  ceHoursLabel,
  hasTuitionSettings,
  makeTrainingCode,
  pickTraining,
  requiredMinutes,
  trainingLabel,
  type Training,
} from "@/lib/trainings";

const t = (code: string, extra: Partial<Training> = {}): Training => ({
  code,
  name: `${code} name`,
  shortName: `${code} short`,
  kind: "ce",
  pacing: "self_paced",
  hours: null,
  ceHours: null,
  priceCents: null,
  memberPercent: null,
  description: "",
  openForSignup: false,
  archived: false,
  sort: 0,
  ...extra,
});

describe("trainings", () => {
  const list = [t("200HR", { hours: 200, kind: "ytt" }), t("300HR", { hours: 300 }), t("OLD", { archived: true }), t("CE-1", { hours: 1.5 })];

  it("makes a code from the short name, unique and in the allowed shape", () => {
    expect(makeTrainingCode("Trauma-informed yoga", [])).toBe("TRAUMA-INFORMED-YOGA");
    expect(makeTrainingCode("Prénatal", [])).toBe("PRENATAL");
    expect(makeTrainingCode("Yin", ["YIN"])).toBe("YIN-2");
    expect(makeTrainingCode("Yin", ["YIN", "yin-2"])).toBe("YIN-3");
    expect(makeTrainingCode("!!!", [])).toBe("COURSE");
    expect(makeTrainingCode("A", [])).toBe("A-1");
    expect(makeTrainingCode("A very long name for a course indeed", [])).toBe("A-VERY-LONG-NAME-FOR");
    expect(/^[A-Z0-9][A-Z0-9-]{1,23}$/.test(makeTrainingCode("A very long name for a course indeed", ["A-VERY-LONG-NAME-FOR"]))).toBe(true);
  });

  it("picks the asked training, else the first active one", () => {
    expect(pickTraining(list, "300HR")?.code).toBe("300HR");
    expect(pickTraining(list, "NOPE")?.code).toBe("200HR");
    expect(pickTraining(list, "OLD")?.code).toBe("OLD");
    expect(pickTraining([], "200HR")).toBeNull();
    expect(activeTrainings(list).map((x) => x.code)).toEqual(["200HR", "300HR", "CE-1"]);
  });

  it("names trainings and their hours", () => {
    expect(trainingLabel(list, "300HR")).toBe("300HR name");
    expect(trainingLabel(list, "300HR", true)).toBe("300HR short");
    expect(trainingLabel(list, "GONE")).toBe("GONE");
    expect(trainingLabel(list, null)).toBe("");
    expect(requiredMinutes(list[0])).toBe(12000);
    expect(requiredMinutes(list[3])).toBe(90);
    expect(requiredMinutes(null)).toBe(0);
    expect(ceHoursLabel(15)).toBe("15 CE hours");
    expect(ceHoursLabel(1)).toBe("1 CE hour");
    expect(ceHoursLabel(null)).toBe("");
    expect(hasTuitionSettings("200HR")).toBe(true);
    expect(hasTuitionSettings("CE-1")).toBe(false);
  });
});

describe("hours categories per training", () => {
  it("reads each training's category from its own field", async () => {
    const { categoryField, pickedCategory } = await import("@/lib/trainings");
    const id = "00000000-0000-0000-0000-000000000001";
    expect(categoryField("200HR")).toBe("categoryId200");
    expect(categoryField("CE-1")).toBe("categoryId_CE-1");
    expect(pickedCategory({ categoryId300: id }, "300HR")).toBe(id);
    expect(pickedCategory({ "categoryId_CE-1": id }, "CE-1")).toBe(id);
    expect(pickedCategory({ categoryId200: "" }, "200HR")).toBeNull();
    expect(pickedCategory({ categoryId200: "nope" }, "200HR")).toBeNull();
    expect(pickedCategory(null, "200HR")).toBeNull();
    expect(pickedCategory({}, undefined)).toBeNull();
  });
});
