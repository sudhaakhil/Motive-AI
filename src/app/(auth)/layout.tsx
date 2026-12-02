import Link from "next/link";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex h-16 items-center justify-between px-5 md:px-10">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-sm font-semibold tracking-[0.18em] sm:text-base">
          <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white text-[10px]">M</span>
          MOTIVE AI
        </Link>
      </header>
      <main className="flex flex-1 items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
