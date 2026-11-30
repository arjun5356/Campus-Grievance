# 1. Project setup

The React app is a plain Vite single-page application. There is no server
runtime, no file-based router and no framework-specific data layer. Everything
is compiled into static assets and runs in the browser.

## Scaffolding

The app was created with Vite's React + TypeScript template, then adjusted:

```powershell
npm create vite@latest react-app -- --template react-ts
cd react-app
npm install
npm install @supabase/supabase-js react-router-dom recharts lucide-react zod clsx tailwind-merge
npm install -D tailwindcss @tailwindcss/vite
```

`package.json` pins the important versions:

| Package | Role |
| --- | --- |
| `react`, `react-dom` 19 | UI runtime |
| `vite` 8 | Dev server and bundler |
| `react-router-dom` 7 | Client-side routing |
| `@supabase/supabase-js` | Database, auth and RPC client |
| `recharts` 3 | Charts |
| `lucide-react` | Icons |
| `zod` 4 | Form validation |
| `tailwindcss` 4 + `@tailwindcss/vite` | Styling |
| `clsx` + `tailwind-merge` | Conditional class names |

Scripts are intentionally explicit about the port:

```json
{
  "dev": "vite --port 5173 --strictPort",
  "build": "tsc --noEmit && vite build",
  "preview": "vite preview --port 5173 --strictPort",
  "lint": "eslint .",
  "typecheck": "tsc --noEmit"
}
```

`--strictPort` matters in this repository: the Next.js app owns port 3000 and
the React app owns 5173. If 5173 is busy, failing loudly is better than silently
moving to 5174 and confusing the two apps.

The build runs `tsc --noEmit` first. Vite does not typecheck, so without this
step type errors would ship to production.

## Path aliases

`vite.config.ts` and `tsconfig.json` define the same `@/` alias so imports work
in both the bundler and the editor:

```ts
// vite.config.ts
resolve: {
  alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
}
```

```json
// tsconfig.json
"baseUrl": ".",
"paths": { "@/*": ["src/*"] }
```

That allows `import { Button } from "@/components/common/ui"` instead of
`../../../components/common/ui`.

`tsconfig.json` also enables strict mode, `noUnusedLocals` and
`noUnusedParameters`. The build therefore fails on dead imports, which keeps the
bundle honest.

## Tailwind 4

Tailwind 4 is configured entirely in CSS. There is no `tailwind.config.js`.

`src/index.css` starts with:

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

Two consequences:

1. Tokens such as `bg-canvas`, `text-ink-soft`, `border-line` and
   `text-accent` become real utilities.
2. The same tokens exist in `apps/nextjs-app/app/globals.css`, which is how the
   two apps share a visual identity without sharing code.

The palette is deliberately restrained: white surfaces on an off-white canvas,
one blue accent, small type, thin borders. No gradients, glass effects or
oversized display headings. The `num` utility applies tabular numerals so
metric columns line up.

## Environment variables

Vite exposes variables prefixed with `VITE_` to browser code through
`import.meta.env`. `.env.example` documents the only two that exist:

```dotenv
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

`.env.local` holds the real values and is ignored by git. Vite reads env files
**once at startup**; after editing `.env.local`, restart the dev server.

### The rule that must not be broken

Every `VITE_` variable is inlined into the JavaScript bundle. Anyone can read
it in DevTools. Therefore:

- the project URL and publishable/anon key are fine — RLS protects the data;
- a service-role key would be catastrophic — it bypasses RLS entirely.

The React app has no service-role variable, no server routes and no privileged
scripts. Account creation stays in the Next.js app or `scripts/create-users.mjs`
in `apps/nextjs-app`.

## Entry point

`src/main.tsx` is deliberately small:

```tsx
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
```

Order matters: the router must wrap the provider because the provider does not
use router hooks, but pages inside `App` use both. `AuthProvider` wraps the
route table so every page sees the same session.

`StrictMode` double-invokes effects in development. The data hook is written to
tolerate that (cancellation flags, keyed results), which is also why it behaves
correctly when a user navigates quickly.

## Static assets and HTML

`index.html` contains the root element and the document title. Per-page titles
are set at runtime by `usePageTitle`. There is no server-side rendering, so the
first paint is the empty shell until React mounts; the app keeps that shell
minimal rather than shipping a fake loading screen.

Next: [Routing and authentication](02-routing-and-auth.md).
