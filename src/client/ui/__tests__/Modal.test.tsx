// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { StrictMode } from "react";
import { render, fireEvent, cleanup } from "@testing-library/react";
import { Modal } from "../Modal.js";

describe("Modal", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders nothing when closed", () => {
    const { queryByRole } = render(
      <Modal isOpen={false} onClose={vi.fn()} title="Hidden">
        Body
      </Modal>,
    );
    expect(queryByRole("dialog")).toBeNull();
  });

  it("mounts safely under StrictMode without calling showModal twice on open dialog", () => {
    const showModalSpy = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    });
    const closeSpy = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute("open");
      // Simulate real browser native close event on dialog.close()
      this.dispatchEvent(new Event("close"));
    });
    HTMLDialogElement.prototype.showModal = showModalSpy;
    HTMLDialogElement.prototype.close = closeSpy;

    const onClose = vi.fn();
    const { getByText } = render(
      <StrictMode>
        <Modal isOpen={true} onClose={onClose} title="Strict Modal">
          <p>Inner content</p>
        </Modal>
      </StrictMode>,
    );

    expect(getByText("Strict Modal")).toBeTruthy();
    expect(getByText("Inner content")).toBeTruthy();
    // StrictMode cleanup calling dialog.close() must NOT spuriously invoke onClose
    expect(onClose).not.toHaveBeenCalled();

    // Clicking inside inner content should NOT trigger backdrop onClose
    fireEvent.click(getByText("Inner content"));
    expect(onClose).not.toHaveBeenCalled();

    // Clicking close button triggers onClose exactly once
    fireEvent.click(getByText("Close").closest("button")!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
