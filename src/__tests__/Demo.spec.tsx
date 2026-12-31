import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, it, expect, vi } from "vitest";
import Demo from "@/components/Demo";

describe("Video walkthrough", () => {
  afterEach(() => vi.unstubAllGlobals());

  function launch() {
    fireEvent.click(screen.getByRole("button", { name: /watch demo/i }));
    return screen.getByLabelText(/how to redact/i);
  }

  it("loads the showcase only after a click", () => {
    render(<Demo />);
    expect(document.querySelector("video")).toBeNull();
    const player = launch();
    expect(player).toHaveAttribute("controls");
    expect((player as HTMLVideoElement).muted).toBe(false);
    expect(player).toHaveAttribute("playsinline");
    expect(screen.getByText("Photo Privacy Scrubber demo")).toBeInTheDocument();
    expect(player).toHaveAttribute("src", import.meta.env.BASE_URL + "walkthrough/showcase.mp4");
  });

  it.each([
    { matches: true, autoplay: false },
    { matches: false, autoplay: true },
  ])("sets autoplay to $autoplay when reduced motion is $matches", ({ matches, autoplay }) => {
    const matchMedia = vi.fn().mockReturnValue({ matches });
    vi.stubGlobal("matchMedia", matchMedia);
    render(<Demo />);
    const player = launch() as HTMLVideoElement;
    expect(matchMedia).toHaveBeenCalledWith("(prefers-reduced-motion: reduce)");
    expect(player.autoplay).toBe(autoplay);
  });

  it("removes the player on close", () => {
    render(<Demo />);
    const player = launch();
    fireEvent.click(screen.getByRole("button", { name: /close/i }));
    expect(player).not.toBeInTheDocument();
  });

  it("provides a readable alternative if playback fails", () => {
    render(<Demo />);
    fireEvent.error(launch());
    expect(screen.getByRole("status")).toHaveTextContent(/unavailable/i);
    const steps = document.querySelector("details");
    expect(steps).toHaveAttribute("open");
    expect(steps).toHaveTextContent(/Deep Scan.*Hide boxes.*Show boxes.*Blur Strength.*Edge Softness.*detection card/i);
    expect(steps).toHaveTextContent(/Crowd mode.*Select area.*Reveal inside.*Redact inside.*Clear area.*Download.*without the detection boxes or cards/i);
  });

  it("respects the busy state", () => {
    render(<Demo disabled />);
    expect(screen.getByRole("button", { name: /watch demo/i })).toBeDisabled();
  });
});
