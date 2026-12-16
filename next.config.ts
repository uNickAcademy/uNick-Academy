import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Strict TypeScript on builds (kod jest czysty: 0 błędów tsc).
  typescript: { ignoreBuildErrors: false },
  // ESLint wyłączony w buildzie: reguła react-hooks/purity zgłasza fałszywe
  // alarmy na Date.now()/new Date() w asynchronicznych Server Components
  // (liczenie zakresów dat do zapytań). Lint uruchamiamy ręcznie: `npm run lint`.
  eslint: { ignoreDuringBuilds: true },
  // Middleware w runtime Node.js (nie Edge). Klient Supabase (@supabase/ssr →
  // supabase-js) używa process.version, co Vercel odrzuca przy walidacji Edge
  // (błąd edge_invalid_api). W Node.js runtime problem znika.
  // nodeMiddleware działa w runtime Next 15.5, ale nie ma go jeszcze w typach.
  experimental: { nodeMiddleware: true } as NextConfig["experimental"],
  // Biblioteki pocztowe Agenta Skrzynki (IMAP/SMTP/parser MIME) ładujemy
  // natywnie z node_modules zamiast przepuszczać przez bundler: korzystają
  // z gniazd TCP i dynamicznych require, których webpack nie lubi.
  serverExternalPackages: ["imapflow", "mailparser", "nodemailer"],
  outputFileTracingIncludes: {'/api/vouchers/**/*':['./public/voucher-preview/assets/*.woff2'], '/api/admin/vouchers':['./public/voucher-preview/assets/*.woff2'], '/voucher/[[...path]]':['./public/voucher-preview/index.html'], '/api/admin/foundation-contracts/preview':['./assets/foundation-contract/**/*','./public/foundation/contracts/informacja-wojewodztwa.pdf'], '/api/foundation-contract/public-confirmation': ['./assets/foundation-contract/**/*','./public/foundation/contracts/informacja-wojewodztwa.pdf'], '/api/foundation-contract/submit': ['./assets/foundation-contract/**/*','./public/foundation/contracts/informacja-wojewodztwa.pdf']},
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "xkydfgunafxfuzsggmca.supabase.co" },
    ],
  },
  // Static games share restrictive headers. Memory’s worker controls /games.
  async headers() {
    return [
      { source: "/games/shopping/sw.js", headers: [
        { key: "Service-Worker-Allowed", value: "/games/shopping" },
        { key: "Cache-Control", value: "no-cache" },
      ] },
      { source: "/games/sw.js", headers: [
        { key: "Service-Worker-Allowed", value: "/games" },
        { key: "Cache-Control", value: "no-cache" },
      ] },
      { source: "/games/:path*", headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://xkydfgunafxfuzsggmca.supabase.co; object-src 'none'; base-uri 'self'; frame-ancestors 'self'" },
      ] },
    ];
  },
  // Gra Memory (public/games/index.html) jest statyczną stroną — /games bez
  // rozszerzenia ma serwować wprost ten plik, bez przekierowania w adresie.
  async rewrites() {
    return [
      { source: "/games", destination: "/games/index.html" },
      { source: "/games/library", destination: "/games/library.html" },
      { source: "/games/signals", destination: "/games/signals/index.html" },
      { source: "/games/shopping", destination: "/games/shopping/index.html" },
    ];
  },
  // Polskie aliasy tras prawnych/kontaktu — stopka i CTA linkowały do /kontakt,
  // /polityka-prywatnosci i /regulamin, które nie istniały (404). Właściwe strony
  // żyją pod [locale]; przekierowujemy zamiast utrzymywać duplikaty treści.
  async redirects() {
    return [
      // Stały adres kontaktu (również stary slug WordPress /kontakt/) — był
      // tymczasowy (307), a to jeden kanoniczny URL od dawna, więc 301.
      { source: "/kontakt", destination: "/pl/contact", permanent: true },
      // Bal został zdjęty ze strony; stare linki i kody QR prowadzą do Fundacji.
      { source: "/ball", destination: "/pl/foundation", permanent: false },
      { source: "/meterials", destination: "/pl/meterials", permanent: false },
      { source: "/karty-do-rozmowy", destination: "/pl/conversation-cards", permanent: false },
      { source: "/polityka-prywatnosci", destination: "/pl/privacy-policy", permanent: false },
      { source: "/regulamin", destination: "/pl/terms-of-service", permanent: false },

      // Krótki adres na formularz dostępności (nabór wrzesień 2026), do druku
      // i mówienia na głos — /pl/dostepnosc jest niewygodne do podyktowania.
      // Tymczasowy, usuń razem z resztą naboru (docs/FORMULARZ-DOSTEPNOSCI.md).
      { source: "/september", destination: "/pl/dostepnosc", permanent: false },

      // Lokalna strona docelowa ma różne slugi w każdym języku. Kierujemy
      // „zły” slug w danym języku na właściwy odpowiednik (301), aby uniknąć
      // duplikatów i utrzymać jeden kanoniczny URL na język.
      { source: "/en/szkola-jezykowa-tarnowo-podgorne", destination: "/en/english-school-tarnowo-podgorne", permanent: true },
      { source: "/pl/english-school-tarnowo-podgorne", destination: "/pl/szkola-jezykowa-tarnowo-podgorne", permanent: true },

      // Mapa 1:1 ze starej strony WordPress (unickacademy.pl) na nowe
      // odpowiedniki tematyczne. Przekierowanie SAMEJ starej domeny na nową
      // realizujemy na poziomie hostingu/DNS — patrz docs/HOSTING_AND_DOMAIN_REDIRECTS.md.
      { source: "/dla-firm", destination: "/pl/companies", permanent: true },
      { source: "/o-nas", destination: "/pl/meet-us", permanent: true },
      { source: "/nauczyciele", destination: "/pl/meet-us", permanent: true },
      { source: "/metoda", destination: "/pl/how-we-teach", permanent: true },
      { source: "/jak-uczymy", destination: "/pl/how-we-teach", permanent: true },
      { source: "/dzieci", destination: "/pl/children", permanent: true },
      { source: "/mlodziez", destination: "/pl/teenagers", permanent: true },
      { source: "/dorosli", destination: "/pl/adults", permanent: true },
      { source: "/angielski-dla-dzieci", destination: "/pl/children", permanent: true },
      { source: "/angielski-dla-firm", destination: "/pl/companies", permanent: true },
      { source: "/regulamin-serwisu", destination: "/pl/terms-of-service", permanent: true },

      // Rzeczywiste slugi obecnej strony WordPress (zweryfikowane w jej
      // sitemapie, nie w domysłach) — brakowało dla nich mapowania, więc
      // ruch z Google na te adresy łapał 404 po migracji domeny.
      { source: "/o-unick-academy", destination: "/pl/meet-us", permanent: true },
      { source: "/nasi-lektorzy", destination: "/pl/meet-us", permanent: true },
      { source: "/zapisy-na-zajecia-grupowe", destination: "/zapisy/grupowe", permanent: true },
      { source: "/zapisy-na-zajecia-indywidualne", destination: "/zapisy/indywidualne", permanent: true },
      // Brak odpowiednika treści (patrz docs/HOSTING_AND_DOMAIN_REDIRECTS.md,
      // sekcja o galerii) — kierujemy na najbliższą stronę ze zdjęciami,
      // zamiast zostawiać 404 albo kierować na stronę główną.
      { source: "/galeria", destination: "/pl/meet-us", permanent: true },
    ];
  },
};

export default nextConfig;
