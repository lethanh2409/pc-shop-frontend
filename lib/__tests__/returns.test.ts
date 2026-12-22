import { describe, expect, it } from "vitest";
import { refundOf, returnErrorText } from "../returns";

describe("returnErrorText", () => {
  // Left: the exact messages of the backend (ReturnServiceImpl, InventoryServiceImpl).
  it.each([
    [
      "Logitech G213 Prodigy: 0 unit(s) can still be returned, requested 1",
      "“Logitech G213 Prodigy” đã được hoàn tiền hoặc đang có yêu cầu khác.",
    ],
    ["Logitech G102: 1 unit(s) can still be returned, requested 2", "“Logitech G102” chỉ còn 1 sản phẩm đổi trả được."],
    ["The time to request a REFUND for this order ended on 2026-12-05", "Đơn này đã hết hạn “Trả hàng, hoàn tiền” từ ngày 05/12/2026."],
    [
      "Cannot change return status from CANCELLED to APPROVED (final status)",
      "Yêu cầu đang ở trạng thái “Đã huỷ”, không chuyển sang “Đã duyệt” được.",
    ],
    [
      "Cannot change return status from RECEIVED to CANCELLED; allowed: [COMPLETED, REJECTED]",
      "Yêu cầu đang ở trạng thái “Đã nhận hàng”, không chuyển sang “Đã huỷ” được.",
    ],
    [
      "Not enough stock: Deepcool AK400 (available 0, requested 1); Logitech K120 (available 1, requested 2)",
      "Không đủ hàng trong kho: Deepcool AK400 (còn 0, cần 1); Logitech K120 (còn 1, cần 2).",
    ],
  ])("translates “%s”", (message, text) => expect(returnErrorText(message)).toBe(text));

  it("keeps a message it does not know", () => {
    expect(returnErrorText("Không kết nối được tới máy chủ.")).toBe("Không kết nối được tới máy chủ.");
  });
});

describe("refundOf", () => {
  const refund = { type: "REFUND", refundAmount: 334_966 } as const;

  it("is the amount while the request is open and once it is completed", () => {
    expect(refundOf({ ...refund, status: "REQUESTED" })).toBe(334_966);
    expect(refundOf({ ...refund, status: "COMPLETED" })).toBe(334_966);
  });

  it("is nothing for a refused or cancelled request: no money is coming", () => {
    expect(refundOf({ ...refund, status: "REJECTED" })).toBeNull();
    expect(refundOf({ ...refund, status: "CANCELLED" })).toBeNull();
  });
});
