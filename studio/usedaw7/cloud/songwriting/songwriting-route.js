import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";
import { writingRequest, generateWritingDrafts } from "@/lib/songwriting";

const reply = (value, status = 200) => Response.json(value, {status, headers: {"Cache-Control": "no-store"}});
async function boundedJson(request) {
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > 30000 || !request.body) throw new Error("Invalid request");
  const reader = request.body.getReader();
  let total = 0;
  const decoder = new TextDecoder("utf-8", {fatal:true});
  let raw = "";
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 30000) { await reader.cancel(); throw new Error("Request too large"); }
      raw += decoder.decode(value, {stream:true});
    }
    raw += decoder.decode();
    return JSON.parse(raw);
  } finally { reader.releaseLock(); }
}
export const Route = createFileRoute("/api/songwriting")({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({request, context}) => {
        // Private studio owner only: each request may consume one integration credit.
        if (context.user.role !== "admin") return reply({error:"Sign in as the studio owner to use AI songwriting."},403);
        if (!request.headers.get("content-type")?.startsWith("application/json")) return reply({error:"Expected JSON."},415);
        let input;
        try { input = await boundedJson(request); }
        catch { return reply({error:"Invalid or oversized writing request."},400); }
        const checked = writingRequest.safeParse(input);
        if (!checked.success) return reply({error:checked.error.issues[0]?.message || "Invalid writing request."},400);
        try {
          return reply(await generateWritingDrafts(context.getBase44().asServiceRole.integrations.Core, checked.data));
        } catch (error) {
          if (error?.status === 429) return reply({error:"Writing service is rate limited. Try again later."},429);
          if (error?.status === 402) return reply({error:"The writing service needs available integration credits."},402);
          return reply({error:"AI writing service could not return two valid drafts. Your lyrics are unchanged."},502);
        }
      }
    }
  }
});
