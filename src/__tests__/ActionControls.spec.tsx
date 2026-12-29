import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import ActionControls from "@/components/ActionControls";

describe("ActionControls", () => {
  it("fires callbacks on click", () => {
    const onRefresh = vi.fn();
    const onDownload = vi.fn();
    render(
      <ActionControls
        busy={false}
        onClickRefreshHandler={onRefresh}
        onClickDownloadHandler={onDownload}
      />
    );

    const refreshBtn = screen.getByLabelText(/refresh|scrub image/i);
    const downloadBtn = screen.getByLabelText(/download/i);

    fireEvent.click(refreshBtn);
    fireEvent.click(downloadBtn);

    expect(onRefresh).toHaveBeenCalled();
    expect(onDownload).toHaveBeenCalled();
  });

  it("disables buttons when busy and shows spinner", () => {
    render(
      <ActionControls
        busy
        onClickRefreshHandler={vi.fn()}
        onClickDownloadHandler={vi.fn()}
      />
    );

    const scrubBtn = screen.getByLabelText(/scrub image/i);
    expect(scrubBtn.querySelector(".spinner-border")).toBeTruthy();
    expect(scrubBtn).toBeDisabled();
    expect(screen.getByLabelText(/download/i)).toBeDisabled();
  });

  it("keeps both actions disabled during processing even if disabled is false", () => {
    render(<ActionControls busy disabled={false} onClickRefreshHandler={vi.fn()} onClickDownloadHandler={vi.fn()} />);
    expect(screen.getByLabelText(/scrub image/i)).toBeDisabled();
    expect(screen.getByLabelText(/download/i)).toBeDisabled();
  });
});
