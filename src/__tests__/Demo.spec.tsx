import { fireEvent, render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import Demo from "@/components/Demo";

describe("Video walkthrough", () => {
  function launch() {
    fireEvent.click(screen.getByRole("button", { name: /watch demo/i }));
    return screen.getByLabelText(/how to redact/i);
  }

  it("loads the local video only after a click", () => {
    render(<Demo />);
    expect(document.querySelector("video")).toBeNull();
    const player = launch();
    expect(player).toHaveAttribute("controls");
    expect(player).toHaveAttribute("src", import.meta.env.BASE_URL + "walkthrough/photo-privacy.mp4");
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
    expect(document.querySelector("details")).toHaveAttribute("open");
  });

  it("respects the busy state", () => {
    render(<Demo disabled />);
    expect(screen.getByRole("button", { name: /watch demo/i })).toBeDisabled();
  });
});
