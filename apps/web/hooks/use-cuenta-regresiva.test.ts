import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCuentaRegresiva } from "./use-cuenta-regresiva";

const avanzar = (milisegundos: number) => act(() => vi.advanceTimersByTime(milisegundos));

describe("useCuentaRegresiva", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "performance", "Date"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("counts the seconds down and stops at zero", () => {
    const { result } = renderHook(() => useCuentaRegresiva(3));
    expect(result.current).toBe(3);

    avanzar(1000);
    expect(result.current).toBe(2);

    avanzar(10_000);
    expect(result.current).toBe(0);
  });

  it("starts over from the server's new figure", () => {
    const { result, rerender } = renderHook(({ segundos }) => useCuentaRegresiva(segundos), { initialProps: { segundos: 100 } });
    avanzar(5000);
    expect(result.current).toBe(95);

    rerender({ segundos: 60 });
    expect(result.current).toBe(60);
    avanzar(2000);
    expect(result.current).toBe(58);
  });

  it("does not move when the browser's clock does", () => {
    const { result } = renderHook(() => useCuentaRegresiva(100));

    act(() => vi.setSystemTime(new Date(2030, 0, 1)));
    avanzar(1000);

    expect(result.current).toBe(99);
  });
});
