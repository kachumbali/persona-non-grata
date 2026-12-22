import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IntroScreen } from "./components/IntroScreen";

function mockMotion(reduced: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockReturnValue({
      matches: reduced,
      media: "(prefers-reduced-motion: reduce)",
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  );
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("opening title animation", () => {
  it("shows the game and chapter before reaching the menu", () => {
    vi.useFakeTimers();
    mockMotion(false);
    render(<IntroScreen onComplete={() => {}} />);

    expect(screen.getByRole("heading", { name: "Persona Non Grata" })).toBeInTheDocument();
    expect(screen.getByText("Chapter 1", { exact: true })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Skip intro" })).toBeInTheDocument();
  });

  it("finishes automatically after five seconds, and can be skipped", () => {
    vi.useFakeTimers();
    mockMotion(false);
    const onComplete = vi.fn();
    render(<IntroScreen onComplete={onComplete} />);

    act(() => vi.advanceTimersByTime(4999));
    expect(onComplete).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("skips immediately from the visible button", () => {
    vi.useFakeTimers();
    mockMotion(false);
    const onComplete = vi.fn();
    render(<IntroScreen onComplete={onComplete} />);

    fireEvent.click(screen.getByRole("button", { name: "Skip intro" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("does not auto-advance when reduced motion is requested", () => {
    vi.useFakeTimers();
    mockMotion(true);
    const onComplete = vi.fn();
    render(<IntroScreen onComplete={onComplete} />);

    act(() => vi.advanceTimersByTime(6000));
    expect(onComplete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Continue to menu" }));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
});
