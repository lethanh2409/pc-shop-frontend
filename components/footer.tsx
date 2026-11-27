import { Logo } from "./ui";

export function Footer() {
  return (
    <footer className="mt-16 bg-ink text-ink-foreground/70">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="text-ink-foreground">
          <Logo />
          <p className="mt-3 text-sm text-ink-foreground/60">
            Máy tính, linh kiện và phụ kiện chính hãng. Build PC theo nhu cầu, giao hàng toàn quốc.
          </p>
        </div>
        <FooterCol title="Hỗ trợ khách hàng" items={["Hướng dẫn mua hàng", "Chính sách bảo hành", "Chính sách đổi trả", "Vận chuyển & thanh toán"]} />
        <FooterCol title="Về PC Shop" items={["Giới thiệu", "Tuyển dụng", "Hệ thống cửa hàng", "Liên hệ"]} />
        <div>
          <h3 className="mb-3 font-semibold text-ink-foreground">Liên hệ</h3>
          <ul className="space-y-2 text-sm">
            <li>Hotline: 1900 0000</li>
            <li>Email: support@pcshop.vn</li>
            <li>8:00 – 21:00, tất cả các ngày</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-ink-foreground/50">
        © PC Shop. All rights reserved.
      </div>
    </footer>
  );
}

function FooterCol({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h3 className="mb-3 font-semibold text-ink-foreground">{title}</h3>
      <ul className="space-y-2 text-sm">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  );
}
