import { createRootRoute, HeadContent, Link, Outlet, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import { Shell } from "@/components/course/shell";
import { ProgressProvider } from "@/lib/progress";
import { resolveAssetUrl } from "@/lib/base-path";
import appCss from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "فیزیک سنجش از دور" },
      {
        name: "description",
        content: "کورس تعاملی فیزیک سنجش از دور: فرمول کلیک‌پذیر، ریاضی درجا، آزمایشگاه و آزمون. پیشرفت فقط روی همین دستگاه.",
      },
      { name: "theme-color", content: "#f3eee6" },
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", href: resolveAssetUrl("/favicon.svg") },
      { rel: "stylesheet", href: resolveAssetUrl(appCss) },
      { rel: "manifest", href: resolveAssetUrl("/manifest.webmanifest") },
      { rel: "apple-touch-icon", href: resolveAssetUrl("/__grok/icon-180.png") },
    ],
  }),
  component: Root,
  notFoundComponent: NotFound,
});

const ANALYTICS_ENABLED = import.meta.env.VITE_DISABLE_ANALYTICS !== "true";
const CF_BEACON_CONFIG = JSON.stringify({ token: "9dc47a8d2ec44ae49fe3f95629bc40d2" });
const UMAMI_WEBSITE_ID = "0ada6f88-05af-45b5-921b-efeb4aa7dfa2";

function Root() {
  return (
    <html lang="fa" dir="rtl" className="antialiased" suppressHydrationWarning>
      <head>
        <HeadContent />
        {ANALYTICS_ENABLED && (
          <script
            defer
            src="https://cloud.umami.is/script.js"
            data-website-id={UMAMI_WEBSITE_ID}
          />
        )}
      </head>
      <body>
        <PreviewHostBridge />
        <AuthProvider>
          <ProgressProvider>
            <Outlet />
          </ProgressProvider>
        </AuthProvider>
        <Scripts />
        {ANALYTICS_ENABLED && (
          <script
            type="module"
            src="https://static.cloudflareinsights.com/beacon.min.js"
            data-cf-beacon={CF_BEACON_CONFIG}
          />
        )}
      </body>
    </html>
  );
}

function NotFound() {
  return (
    <Shell>
      <h1 className="text-3xl font-semibold">این صفحه نیست</h1>
      <p className="mt-3 text-muted">درس یا آزمایشی با این نام در کورس نیست.</p>
      <Link to="/" className="mt-4 inline-flex min-h-11 items-center text-cane">
        برگشت به درس‌ها
      </Link>
    </Shell>
  );
}
