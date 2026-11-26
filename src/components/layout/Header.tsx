import Logo from "@/components/layout/Logo";
import { APP_NAME, APP_VERSION } from "@/config/app";

/** Thanh tiêu đề của website: logo, tên sản phẩm và phiên bản. */
export default function Header() {
  return (
    <header className="sticky top-0 z-10 border-b border-blue-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-4xl items-center gap-3 px-4 py-3">
        <Logo size={40} />
        <div className="flex flex-col">
          <span className="text-lg font-bold leading-tight text-blue-950">
            {APP_NAME}
          </span>
          <span className="text-xs leading-tight text-blue-600">
            Gia sư Toán AI cho học sinh THCS
          </span>
        </div>
        <span className="ml-auto rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
          v{APP_VERSION}
        </span>
      </div>
    </header>
  );
}
