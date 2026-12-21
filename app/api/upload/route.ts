import { issueSignedToken } from "@vercel/blob";
import { handleUploadPresigned, type HandleUploadPresignedOptions } from "@vercel/blob/client";
import { NextResponse } from "next/server";

// Gives the browser a short-lived presigned URL so screenshots and audio upload straight to Vercel Blob.
// Works with both Blob auth styles: Vercel's OIDC + BLOB_STORE_ID (new stores) or BLOB_READ_WRITE_TOKEN.
// The proxy already requires a signed-in session to reach this route.
const ALLOWED = ["image/*", "audio/*", "video/mp4"];
const MAX_BYTES = 50 * 1024 * 1024;

export async function POST(req: Request) {
  const body = (await req.json()) as HandleUploadPresignedOptions["body"];
  try {
    const result = await handleUploadPresigned({
      body,
      request: req,
      // Only used to verify upload-completed callbacks, which Ripple doesn't request.
      webhookPublicKey: process.env.BLOB_WEBHOOK_PUBLIC_KEY || "unused",
      getSignedToken: async (pathname) => ({
        token: await issueSignedToken({
          pathname,
          operations: ["put"],
          allowedContentTypes: ALLOWED,
          maximumSizeInBytes: MAX_BYTES,
          validUntil: Date.now() + 10 * 60 * 1000,
        }),
        urlOptions: { allowedContentTypes: ALLOWED, maximumSizeInBytes: MAX_BYTES, addRandomSuffix: true },
      }),
    });
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
