import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, mediaOrigin, securityHeaders } from "../../src/lib/security";

const MEDIA = "https://libra-media.zifter.dev";

describe("content security policy", () => {
  it("allows images from the media origin and nothing inline", () => {
    const csp = contentSecurityPolicy(`${MEDIA}/`);
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain(`img-src 'self' ${MEDIA}`);
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain("unsafe-inline");
    expect(csp).not.toContain("unsafe-eval");
  });

  it("uses only the site for a same-origin media path", () => {
    expect(mediaOrigin("/dev-media")).toBeUndefined();
    expect(mediaOrigin("javascript:alert(1)")).toBeUndefined();
    expect(contentSecurityPolicy("/dev-media")).toContain("img-src 'self';");
  });
});

describe("security headers", () => {
  it("sends HSTS over HTTPS", () => {
    const headers = securityHeaders(new URL("https://libra.zifter.dev/"), MEDIA);
    expect(headers["Strict-Transport-Security"]).toBe("max-age=31536000; includeSubDomains");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["X-Frame-Options"]).toBe("DENY");
    for (const feature of ["camera", "microphone", "geolocation", "payment", "usb"]) {
      expect(headers["Permissions-Policy"]).toContain(`${feature}=()`);
    }
  });

  it("does not send HSTS over plain HTTP", () => {
    expect(securityHeaders(new URL("http://localhost:8787/"), MEDIA)).not.toHaveProperty("Strict-Transport-Security");
  });
});
