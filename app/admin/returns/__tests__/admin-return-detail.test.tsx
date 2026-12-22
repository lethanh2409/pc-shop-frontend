import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { returnApi } from "@/lib/returns";
import type { ReturnRequest, ReturnStatus } from "@/lib/returns";
import { AdminReturnDetail } from "../[id]/admin-return-detail";

vi.mock("next/navigation", () => ({ useParams: () => ({ id: "7" }) }));

const request = (status: ReturnStatus): ReturnRequest => ({
  id: 7,
  orderId: 53,
  type: "EXCHANGE",
  reason: "DEFECTIVE",
  status,
  unitCount: 1,
  refundAmount: null,
  imageUrls: [],
  items: [{ id: 1, productName: "Deepcool AK400", quantity: 1 }],
  history: [],
});
const note = () => screen.getByRole("textbox", { name: "Lời nhắn cho khách" });

afterEach(() => vi.restoreAllMocks());

describe("AdminReturnDetail", () => {
  it("locks a finished step until the next one is loaded: a note typed meanwhile would be lost", async () => {
    let load!: (r: ReturnRequest) => void;
    vi.spyOn(returnApi, "byIdAdmin")
      .mockResolvedValueOnce(request("APPROVED"))
      .mockReturnValueOnce(new Promise((resolve) => (load = resolve)));
    vi.spyOn(returnApi, "receive").mockResolvedValue(undefined);
    render(<AdminReturnDetail />);

    await userEvent.click(await screen.findByRole("button", { name: "Đã nhận hàng" }));
    expect(await screen.findByText(/Đã chuyển yêu cầu sang/)).toBeInTheDocument();
    expect(note()).toBeDisabled();

    load(request("RECEIVED"));
    expect(await screen.findByRole("button", { name: "Hoàn tất" })).toBeEnabled();
    expect(note()).toBeEnabled();
  });

  it("keeps the form filled in when the server refuses the step", async () => {
    vi.spyOn(returnApi, "byIdAdmin").mockResolvedValue(request("RECEIVED"));
    vi.spyOn(returnApi, "complete").mockRejectedValue(new ApiError(409, "Không đủ hàng để đổi"));
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<AdminReturnDetail />);

    await userEvent.type(await screen.findByRole("textbox", { name: "Lời nhắn cho khách" }), "Đã đổi quạt mới");
    await userEvent.click(screen.getByRole("button", { name: "Hoàn tất" }));

    expect(await screen.findByText("Không đủ hàng để đổi")).toBeInTheDocument();
    expect(note()).toBeEnabled();
    expect(note()).toHaveValue("Đã đổi quạt mới");
  });
});
