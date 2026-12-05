import { describe, expect, it, vi } from "vitest";
import { buildLoginEmail, sendLoginEmail } from "@/lib/login-email";

const url =
  "https://reply.gunzaai.com/api/auth/callback/sendgrid?callbackUrl=%2Fdashboard&token=abc123&email=a%40b.com";

describe("login email", () => {
  it("is a plain letter with a text part, categories and no unsubscribe group", () => {
    const p = buildLoginEmail({ to: "a@b.com", url });
    expect(p.from).toEqual({ email: "chris@ngunza.com", name: "Chris | The Scaling Society" });
    expect(p.categories).toEqual(["openreply", "openreply-login"]);
    expect(p).not.toHaveProperty("asm");
    const text = p.content.find((c) => c.type === "text/plain")!.value;
    const html = p.content.find((c) => c.type === "text/html")!.value;
    expect(text).toContain(url);
    expect(html).toContain(url.replace(/&/g, "&amp;"));
    expect(text).toContain("350 Lincoln Rd");
    expect(text).toContain("You got this because someone asked to sign in to reply.gunzaai.com");
    expect(html).not.toMatch(/<button|inline-block|background|<table|<img|border/i);
    expect(text + html + p.subject).not.toMatch(/[–—]/);
  });

  it("posts to SendGrid and surfaces a rejection", async () => {
    const ok = vi.fn(async () => new Response(null, { status: 202 }));
    await sendLoginEmail({ to: "a@b.com", url, apiKey: "k", fetchImpl: ok as unknown as typeof fetch });
    expect(ok).toHaveBeenCalledWith(
      "https://api.sendgrid.com/v3/mail/send",
      expect.objectContaining({ method: "POST" }),
    );

    const bad = vi.fn(async () => new Response("nope", { status: 401 }));
    await expect(
      sendLoginEmail({ to: "a@b.com", url, apiKey: "k", fetchImpl: bad as unknown as typeof fetch }),
    ).rejects.toThrow(/401/);
  });
});
