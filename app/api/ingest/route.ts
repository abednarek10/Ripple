import { put } from "@vercel/blob";
import { safeEqual } from "@/lib/auth";
import { fail, ok, route } from "@/lib/http";
import { ingestScreenshot } from "@/lib/pipeline";

export const maxDuration = 300;

// iOS Shortcut endpoint: POST one or more images (multipart "file" fields, or a raw image body)
// with header "Authorization: Bearer <INGEST_TOKEN>".
export const POST = route(async (req: Request) => {
  const token = process.env.INGEST_TOKEN;
  const auth = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!token || !safeEqual(auth, token)) return fail("Bad token", 401);

  const files: Blob[] = [];
  const type = req.headers.get("content-type") ?? "";
  if (type.startsWith("multipart/form-data")) {
    const form = await req.formData();
    for (const v of form.values()) if (typeof v !== "string") files.push(v);
  } else if (type.startsWith("image/")) {
    files.push(new Blob([await req.arrayBuffer()], { type }));
  }
  if (!files.length) return fail("No images found in the request.");

  const results = [];
  for (const f of files) {
    const ext = (f.type.split("/")[1] || "png").replace("jpeg", "jpg");
    const blob = await put(`screenshots/inbox.${ext}`, f, { access: "public", addRandomSuffix: true, contentType: f.type || "image/png" });
    const cap = await ingestScreenshot(blob.url);
    results.push({ id: cap.id, analyzed: !!cap.analysis });
  }
  return ok({ received: results.length, results });
});
