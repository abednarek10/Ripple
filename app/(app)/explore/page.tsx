import { TopBar } from "@/components/TopBar";
import { getRadarSettings, listMyPosts, recentSignals, sourceStatus } from "@/lib/radar";
import { formatStats, latestReport } from "@/lib/radar/market";
import { RadarClient, type RadarData } from "./RadarClient";

export default async function Explore({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const settings = await getRadarSettings();
  const [report, signals, formats, posts] = await Promise.all([latestReport(), recentSignals(7, 40), formatStats(), listMyPosts(40)]);
  const data = JSON.parse(JSON.stringify({ report, signals, formats, posts, settings, status: sourceStatus(settings) })) as RadarData;
  return (
    <>
      <TopBar title="Radar" sub="What's catching on, and what works for you" back={false} />
      <RadarClient initial={data} tab={tab ?? "trends"} />
    </>
  );
}
