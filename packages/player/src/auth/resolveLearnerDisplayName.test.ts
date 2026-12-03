import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveLearnerDisplayName } from "./resolveLearnerDisplayName.js";

vi.mock("./fetchUserProfile.js", () => ({
  fetchBreathecodeUserProfile: vi.fn(),
}));

import { fetchBreathecodeUserProfile } from "./fetchUserProfile.js";

const mockFetch = vi.mocked(fetchBreathecodeUserProfile);

afterEach(() => {
  vi.clearAllMocks();
});

describe("resolveLearnerDisplayName", () => {
  it("uses displayName prop immediately", async () => {
    const name = await resolveLearnerDisplayName({
      displayNameProp: "Ana Ruiz",
      token: "t",
      breathecodeApiUrl: "https://example.com",
    });
    expect(name).toBe("Ana Ruiz");
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("waits for profile within timeout", async () => {
    mockFetch.mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(
            () =>
              resolve({
                id: 1,
                displayName: "Priya From Profile",
              }),
            50,
          );
        }),
    );
    const name = await resolveLearnerDisplayName({
      token: "t",
      breathecodeApiUrl: "https://example.com",
      waitMs: 500,
      fallback: "You",
    });
    expect(name).toBe("Priya From Profile");
  });

  it("falls back when profile is slower than waitMs", async () => {
    mockFetch.mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(
            () =>
              resolve({
                id: 1,
                displayName: "Too Late",
              }),
            200,
          );
        }),
    );
    const name = await resolveLearnerDisplayName({
      token: "t",
      breathecodeApiUrl: "https://example.com",
      waitMs: 30,
      fallback: "You",
    });
    expect(name).toBe("You");
  });

  it("uses fallback when no token", async () => {
    const name = await resolveLearnerDisplayName({ fallback: "Tú" });
    expect(name).toBe("Tú");
  });
});
