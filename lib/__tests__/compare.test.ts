import { describe, expect, it } from "vitest";
import { addItem, formatSpecValue, MAX_COMPARE, parseIds, parseStored, removeItem, visibleRows } from "../compare";
import type { CompareItem, SpecRow } from "../compare";

const item = (id: number): CompareItem => ({ id, slug: `p-${id}`, productName: `Product ${id}` });

describe("addItem", () => {
  it("appends a new product", () => {
    const result = addItem([item(1)], item(2));
    expect(result.ok).toBe(true);
    expect(result.items.map((x) => x.id)).toEqual([1, 2]);
  });

  it("refuses a product that is already in the list", () => {
    const list = [item(1)];
    const result = addItem(list, item(1));
    expect(result).toEqual({ ok: false, reason: "duplicate", items: list });
  });

  it(`refuses a ${MAX_COMPARE + 1}th product and leaves the list unchanged`, () => {
    const full = [1, 2, 3, 4].map(item);
    const result = addItem(full, item(5));
    expect(result.ok).toBe(false);
    expect(result.ok === false && result.reason).toBe("full");
    expect(result.items).toBe(full);
  });

  it("never mutates the list it was given", () => {
    const list = [item(1)];
    addItem(list, item(2));
    removeItem(list, 1);
    expect(list).toEqual([item(1)]);
  });
});

describe("parseIds", () => {
  it("keeps the order, drops junk and duplicates", () => {
    expect(parseIds("3, 1,abc,-2,3,1.5,7")).toEqual([3, 1, 7]);
  });

  it("caps the list at the maximum", () => {
    expect(parseIds("1,2,3,4,5,6")).toHaveLength(MAX_COMPARE);
  });

  it("returns an empty list for a missing parameter", () => {
    expect(parseIds(null)).toEqual([]);
  });
});

describe("parseStored", () => {
  it("restores a valid list", () => {
    expect(parseStored(JSON.stringify([item(1), item(2)]))).toEqual([item(1), item(2)]);
  });

  it.each([["not json"], ['{"id":1}'], ['[{"id":"1"}]'], [null]])("gives an empty list for %s", (raw) => {
    expect(parseStored(raw)).toEqual([]);
  });
});

describe("visibleRows / formatSpecValue", () => {
  const rows: SpecRow[] = [
    { specTemplateId: 1, specKey: "socket", values: ["AM5", "AM5"], different: false },
    { specTemplateId: 2, specKey: "cores", unit: "nhân", values: ["6", null], different: true },
  ];

  it("filters to the rows that differ only when asked", () => {
    expect(visibleRows(rows, false)).toHaveLength(2);
    expect(visibleRows(rows, true).map((r) => r.specKey)).toEqual(["cores"]);
  });

  it("adds the unit and shows a dash for a missing value", () => {
    expect(formatSpecValue("6", "nhân")).toBe("6 nhân");
    expect(formatSpecValue("AM5", null)).toBe("AM5");
    expect(formatSpecValue(null, "nhân")).toBe("—");
  });
});
