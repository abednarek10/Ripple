import { getIssue, listCaptures } from "@/lib/data";
import { beehiivConfigured } from "@/lib/integrations/beehiiv";
import { typefullyConfigured } from "@/lib/integrations/typefully";
import { weekKey } from "@/lib/time";
import { CreateClient } from "./CreateClient";

export default async function Create({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const week = (await searchParams).week || weekKey();
  const [issue, captures] = await Promise.all([getIssue(week), listCaptures({ week })]);
  return <CreateClient week={week} initial={issue} captures={captures} integrations={{ typefully: typefullyConfigured(), beehiiv: beehiivConfigured() }} />;
}
