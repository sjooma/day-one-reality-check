import { describe, expect, it } from "vitest";
import { formatUsd } from "@/lib/format";

describe("formatUsd", () => {
  it("formats whole-dollar amounts with a currency sign and commas", () => {
    expect(formatUsd(300000)).toBe("$300,000");
    expect(formatUsd(0)).toBe("$0");
  });
});
