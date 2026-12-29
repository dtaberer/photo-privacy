import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import Header from "@/components/Header";

describe("Header", () => {
  it("renders title and local processing indicator", () => {
    render(<Header />);
    expect(
      screen.getByRole("heading", { name: /photo privacy scrubber/i })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/on your device/i)
    ).toBeInTheDocument();
  });
});
