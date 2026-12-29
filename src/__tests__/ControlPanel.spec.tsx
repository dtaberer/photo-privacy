import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import ControlPanel from "../components/ControlPanel";

describe("ControlPanel", () => {
  it("renders and updates slider values", () => {
    const setBlur = vi.fn();
    const setThresh = vi.fn();
    const setFeather = vi.fn();

    render(
      <ControlPanel
        controlName="Facial Redaction"
        count={3}
        blurVal={40}
        setBlurVal={setBlur}
        confVal={0.05}
        setThreshVal={setThresh}
        featherVal={7}
        setFeatherVal={setFeather}
        busy={false}
      />
    );

    expect(screen.getByText("Facial Redaction")).toBeTruthy();
    expect(screen.getByText(/40\s*px/)).toBeInTheDocument();
    expect(screen.getByText(/5\s*%/)).toBeInTheDocument();
    expect(screen.getByText(/7\S*px/)).toBeInTheDocument();

    const sliders = screen.getAllByRole("slider") as HTMLInputElement[];
    expect(sliders.length).toBeGreaterThanOrEqual(3);
    const [blurSlider, filterSlider, featherSlider] = sliders;

    fireEvent.change(blurSlider!, { target: { value: "41" } });
    expect(setBlur).toHaveBeenCalledWith(41);

    fireEvent.change(filterSlider!, { target: { value: "6" } });
    expect(setThresh).toHaveBeenCalledWith(0.06);

    fireEvent.change(featherSlider!, { target: { value: "8" } });
    expect(setFeather).toHaveBeenCalledWith(8);
  });

  it("steps values, honours limits and restores the panel defaults", () => {
    const setBlurVal = vi.fn();
    const setThreshVal = vi.fn();
    const setFeatherVal = vi.fn();
    render(<ControlPanel controlName="Facial Redaction"
      defaults={{ BLUR_DENSITY: 40, CONFIDENCE_THRESHOLD: 0.35, FEATHER_PX: 1 }}
      blurVal={80} confVal={0.42} featherVal={0}
      {...{ setBlurVal, setThreshVal, setFeatherVal }} />);
    const button = (name: RegExp) => screen.getByRole("button", { name });
    expect(button(/increase blur strength/i)).toBeDisabled();
    expect(button(/decrease edge softness/i)).toBeDisabled();
    fireEvent.click(button(/decrease blur strength/i));
    fireEvent.click(button(/increase confidence/i));
    fireEvent.click(button(/increase edge softness/i));
    expect(setBlurVal).toHaveBeenCalledWith(79);
    expect(setThreshVal).toHaveBeenCalledWith(0.43);
    expect(setFeatherVal).toHaveBeenCalledWith(1);
    fireEvent.click(button(/reset facial redaction/i));
    expect(setBlurVal).toHaveBeenLastCalledWith(40);
    expect(setThreshVal).toHaveBeenLastCalledWith(0.35);
    expect(setFeatherVal).toHaveBeenLastCalledWith(1);
  });
});
