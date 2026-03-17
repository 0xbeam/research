import { describe, it, expect } from "vitest";
import { getNextPosition } from "@/store/window-store";
import type { Window } from "@/store/window-store";

function makeWindow(id: string, x: number, y: number, w: number, h: number): Window {
  return {
    id,
    title: id,
    description: "",
    messages: [],
    layout: { x, y, w, h },
    code: null,
    files: {},
    iframeVersion: 0,
  };
}

describe("getNextPosition", () => {
  it("returns origin for empty grid", () => {
    expect(getNextPosition([], [])).toEqual({ x: 0, y: 0 });
  });

  it("returns origin when no windows match the dashboard", () => {
    const windows = [makeWindow("w1", 0, 0, 4, 3)];
    expect(getNextPosition(windows, ["other"])).toEqual({ x: 0, y: 0 });
  });

  it("places next window to the right when space is available", () => {
    const windows = [makeWindow("w1", 0, 0, 4, 3)];
    expect(getNextPosition(windows, ["w1"])).toEqual({ x: 4, y: 0 });
  });

  it("places to the right of the last window in a full row", () => {
    const windows = [
      makeWindow("w1", 0, 0, 4, 3),
      makeWindow("w2", 4, 0, 4, 3),
      makeWindow("w3", 8, 0, 4, 3),
    ];
    expect(getNextPosition(windows, ["w1", "w2", "w3"])).toEqual({ x: 12, y: 0 });
  });

  it("places next to rightmost window on the last row", () => {
    const windows = [
      makeWindow("w1", 0, 0, 4, 3),
      makeWindow("w2", 4, 0, 4, 3),
    ];
    expect(getNextPosition(windows, ["w1", "w2"])).toEqual({ x: 8, y: 0 });
  });

  it("only considers windows in the given dashboard", () => {
    const windows = [
      makeWindow("w1", 0, 0, 4, 3),
      makeWindow("w2", 4, 0, 4, 3),
    ];
    expect(getNextPosition(windows, ["w1"])).toEqual({ x: 4, y: 0 });
  });
});
