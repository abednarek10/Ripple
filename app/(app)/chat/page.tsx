import { db } from "@/lib/db";
import { ChatClient } from "./ChatClient";

export default async function Chat() {
  const sql = await db();
  const rows = (await sql`select id, role, content from messages order by id desc limit 100`).reverse();
  return <ChatClient initial={rows as { id: number; role: "user" | "assistant"; content: string }[]} />;
}
