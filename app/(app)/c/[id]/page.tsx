import { notFound } from "next/navigation";
import { getCapture, getMe } from "@/lib/data";
import { CaptureDetail } from "./CaptureDetail";

export default async function CapturePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [cap, me] = await Promise.all([getCapture(id), getMe()]);
  if (!cap) notFound();
  return <CaptureDetail initial={cap} handle={me.handle} />;
}
