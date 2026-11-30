# 1. Project setup

The Next.js app is a full-stack Next.js 16 App Router application. Unlike the
Vite SPA, it has a server runtime that reads cookies, executes Server
Components, handles Server Actions, and holds a server-only service-role key.

## Scaffolding and dependencies

`package.json` pins the core packages:

| Package | Role |
| --- | --- |
| `next` `16.4.6` | App Router, Server Components, Server Actions, Turbopack |
| `react`, `react-dom` `19.3.0` | UI runtime |
| `@supabase/ssr` `^0.7.0` | Cookie-backed Supabase clients for server, browser, and proxy |
| `@supabase/supabase-js` `^2.58.0` | Underlying Supabase client and admin auth API |
| `recharts` `^3.2.1` | Charts (rendered in client components) |
| `lucide-react` `^0.545.0` | Icons |
| `zod` `^4.1.12` | Shared validation schemas |
| `tailwindcss` `4.3.3` + `@tailwindcss/turbopack` | Styling |
| `clsx` + `tailwind-merge` | Conditional class names |
| `babel-plugin-react-compiler` `1.0.0` | React Compiler dev dependency |

Scripts in `package.json`:

```json
{
  "dev": "next dev",
  "build": "next build",
  "start": "next start",
  "lint": "eslint",
  "typecheck": "tsc --noEmit",
  "seed:users": "node --env-file=.env.local scripts/create-users.mjs",
  "qa:seed": "node --env-file=.env.local scripts/qa-seed.mjs",
  "qa:e2e": "node --env-file=.env.local scripts/qa-e2e.mjs",
  "qa:cleanup": "node --env-file=.env.local scripts/qa-cleanup.mjs"
}
```

Notice the Node scripts use `--env-file=.env.local` (supported natively in
Node 20+) so no extra `dotenv` dependency is needed to seed users or run QA
checks.

`next dev` runs on port 3000 by default, while `apps/react-app` owns port 5173.

## TypeScript and path aliases

`tsconfig.json` enables `strict: true` and maps `@/*` directly to the
`apps/nextjs-app/` root (`"./*"`):

```json
{
  "compilerOptions": {
    "strict": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "paths": {
      "@/*": ["./*"]
    }
  }
}
```

Because `app/`, `components/`, and `lib/` sit at the top of `apps/nextjs-app/`,
imports read `@/lib/auth/session` or `@/components/ui/panel`.

## Next.js configuration and security headers

`next.config.ts` disables the `X-Powered-By` header, wires the Tailwind 4
Turbopack CSS loader, and attaches security headers to every route:

```ts
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};
```

In Next.js 16, request interception uses `proxy.ts` at the project root instead
of the older `middleware.ts` convention:

```ts
// proxy.ts
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
```

The matcher skips static assets and images so session cookies are only checked
on document and data requests.

## Tailwind 4

Tailwind 4 is configured in CSS inside `app/globals.css`, with no
`tailwind.config.js`:

```css
@import "tailwindcss";

@theme {
  --color-canvas: #f7f7f8;
  --color-surface: #ffffff;
  --color-ink: #1a1a1e;
  --color-accent: #154c79;
  --color-danger: #9c2b2b;
  /* … */
}
```

`app/globals.css` also defines base typography (`14px` body, `line-height: 1.5`,
negative tracking on headings) and the `@utility num` rule for
`font-variant-numeric: tabular-nums`. These exact tokens are mirrored in
`apps/react-app/src/index.css` so both apps share one visual system without
sharing a package.

## Environment variables

`.env.example` documents four variables:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
ALLOWED_EMAIL_DOMAIN=
```

| Variable | Prefix | Where it runs | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `NEXT_PUBLIC_` | Browser + Server | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `NEXT_PUBLIC_` | Browser + Server | Public anon key, bounded by RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | None | Server + Scripts only | Creating staff/admin users, reading `auth.users` emails, banning deactivated users |
| `ALLOWED_EMAIL_DOMAIN` | None | Server only | Optional domain restriction checked in `signUp` |

Variables without `NEXT_PUBLIC_` are never inlined into client bundles. Even so,
`lib/supabase/admin.ts` adds a runtime guard (`typeof window !== "undefined"`)
that throws immediately if it is ever imported on the client.

## Root layout and metadata

`app/layout.tsx` sets the root HTML structure and a title template:

```tsx
export const metadata: Metadata = {
  title: {
    default: "Campus Operations · University Services",
    template: "%s · Campus Operations",
  },
  description:
    "Campus grievance, maintenance ticketing and network quality reporting for university facilities teams.",
};
```

Every child route only needs `export const metadata: Metadata = { title: "Tickets" }`
or `generateMetadata` to produce `"Tickets · Campus Operations"`.

`app/page.tsx` marks `export const dynamic = "force-dynamic"` and redirects `/`
to `/setup`, `/login`, or `/dashboard` depending on configuration and session
state.

Next: [Routing and authentication](02-routing-and-auth.md).
