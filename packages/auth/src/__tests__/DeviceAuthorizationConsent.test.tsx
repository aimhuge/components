// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  DeviceAuthorizationConsent,
  type DeviceAuthorizationConsentProps,
  type DeviceAuthorizationResult,
} from "../client/DeviceAuthorizationConsent.js";

const props = (overrides: Partial<DeviceAuthorizationConsentProps> = {}): DeviceAuthorizationConsentProps => ({
  userCode: "CATS-DOGS",
  clientName: "My CLI",
  appName: "My app",
  accountLabel: "alice@example.com",
  scopes: [{ label: "Read analytics" }, { label: "Write posts", description: "Includes publishing posts." }],
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
  confirmAction: vi.fn().mockResolvedValue({ status: "approved" }),
  ...overrides,
});
const approve = () => screen.getByRole("button", { name: "Approve connection" }) as HTMLButtonElement;
const deny = () => screen.getByRole("button", { name: "Deny" }) as HTMLButtonElement;
const match = () => screen.getByRole("checkbox", { name: /code matches/ });

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("DeviceAuthorizationConsent", () => {
  it("shows the exact code, identity, client and permissions; approval requires explicit match and click", async () => {
    const p = props();
    render(<DeviceAuthorizationConsent {...p} />);
    expect(screen.getByText("CATS-DOGS")).toBeTruthy();
    expect(screen.getByText("My CLI")).toBeTruthy();
    expect(screen.getByText("alice@example.com")).toBeTruthy();
    expect(screen.getByText("Read analytics")).toBeTruthy();
    expect(screen.getByText("Write posts")).toBeTruthy();
    expect(screen.getByText("Includes publishing posts.")).toBeTruthy();
    expect(approve().disabled).toBe(true);
    fireEvent.click(approve());
    expect(p.confirmAction).not.toHaveBeenCalled();
    fireEvent.click(match());
    expect(p.confirmAction).not.toHaveBeenCalled();
    expect(approve().disabled).toBe(false);
    fireEvent.click(approve());
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Connection approved"));
    expect(p.confirmAction).toHaveBeenCalledExactlyOnceWith("approve");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("allows explicit denial without attesting the code", async () => {
    const p = props({ confirmAction: vi.fn().mockResolvedValue({ status: "denied" }) });
    render(<DeviceAuthorizationConsent {...p} />);
    expect(approve().disabled).toBe(true);
    expect(deny().disabled).toBe(false);
    fireEvent.click(deny());
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Connection denied"));
    expect(p.confirmAction).toHaveBeenCalledExactlyOnceWith("deny");
  });

  it("locks both decisions while pending and trusts the server's final status", async () => {
    let complete: (result: DeviceAuthorizationResult) => void = () => {};
    const p = props({ confirmAction: vi.fn(() => new Promise<DeviceAuthorizationResult>((resolve) => { complete = resolve; })) });
    render(<DeviceAuthorizationConsent {...p} />);
    fireEvent.click(match());
    fireEvent.click(approve());
    const pending = screen.getByRole("button", { name: "Approving…" }) as HTMLButtonElement;
    expect(pending.disabled).toBe(true);
    expect(deny().disabled).toBe(true);
    fireEvent.click(deny());
    fireEvent.click(pending);
    expect(p.confirmAction).toHaveBeenCalledExactlyOnceWith("approve");
    await act(async () => complete({ status: "expired" }));
    expect(screen.getByRole("status").textContent).toContain("Request expired");
  });

  it("shows a safe application error and enables an explicit retry", async () => {
    const action = vi.fn().mockResolvedValueOnce({ status: "error", message: "Check the request status." }).mockResolvedValueOnce({ status: "approved" });
    render(<DeviceAuthorizationConsent {...props({ confirmAction: action })} />);
    fireEvent.click(match());
    fireEvent.click(approve());
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Check the request status."));
    expect(approve().disabled).toBe(false);
    expect(action).toHaveBeenCalledTimes(1);
    fireEvent.click(approve());
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Connection approved"));
    expect(action).toHaveBeenCalledTimes(2);
  });

  it("does not display private exception details or report success on a malformed response", async () => {
    const action = vi.fn().mockRejectedValueOnce(new Error("SECRET_ACCESS_TOKEN")).mockResolvedValueOnce(undefined);
    render(<DeviceAuthorizationConsent {...props({ confirmAction: action })} />);
    fireEvent.click(match());
    fireEvent.click(approve());
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/could not be confirmed/));
    expect(screen.queryByText(/SECRET_ACCESS_TOKEN/)).toBeNull();
    fireEvent.click(approve());
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/could not be confirmed/));
    expect(screen.queryByText("Connection approved")).toBeNull();
  });

  it("fails closed when details cannot be reviewed", () => {
    const p = props({ scopes: [] });
    render(<DeviceAuthorizationConsent {...p} />);
    expect(screen.getByRole("status").textContent).toContain("Request unavailable");
    expect(screen.queryByRole("button")).toBeNull();
    expect(p.confirmAction).not.toHaveBeenCalled();
  });

  it("fails closed on invalid expiry", () => {
    const p = props({ expiresAt: "not a date" });
    render(<DeviceAuthorizationConsent {...p} />);
    expect(screen.getByRole("status").textContent).toContain("Request expired");
    expect(screen.queryByRole("button")).toBeNull();
    expect(p.confirmAction).not.toHaveBeenCalled();
  });

  it("expires locally before a stale approval can be submitted", () => {
    vi.useFakeTimers();
    const p = props({ expiresAt: new Date(Date.now() + 2_000).toISOString() });
    render(<DeviceAuthorizationConsent {...p} />);
    fireEvent.click(match());
    expect(approve().disabled).toBe(false);
    act(() => vi.advanceTimersByTime(2_001));
    expect(screen.getByRole("status").textContent).toContain("Request expired");
    expect(screen.queryByRole("button")).toBeNull();
    expect(p.confirmAction).not.toHaveBeenCalled();
  });
});
