import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 p-8 text-center">
      <p className="text-[18px] font-semibold">Sorry, this page isn&apos;t available.</p>
      <Link href="/" className="font-semibold text-brand">Go back to Ripple</Link>
    </div>
  );
}
