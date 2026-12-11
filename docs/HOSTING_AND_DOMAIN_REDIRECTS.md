# Hosting, domena kanoniczna i przekierowania

Domena kanoniczna: **`https://unick-academy.pl`** (bez `www`, HTTPS).
Hosting: **Vercel** (deploy automatyczny z gałęzi `main`).

## Co jest już wdrożone w repozytorium

Przekierowania **na poziomie ścieżek na nowej domenie** działają przez
`next.config.ts` → `redirects()`:

- stare slugi WordPress (`/dla-firm`, `/o-nas`, `/nauczyciele`, `/metoda`,
  `/dzieci`, `/mlodziez`, `/dorosli`, `/angielski-dla-*`, `/regulamin*`) →
  odpowiednie strony `/pl/...` (301),
- rzeczywiste slugi obecnej strony WordPress, zweryfikowane w jej sitemapie
  (`/o-unick-academy`, `/nasi-lektorzy`, `/zapisy-na-zajecia-grupowe`,
  `/zapisy-na-zajecia-indywidualne`, `/galeria`) → `/pl/meet-us`,
  `/zapisy/grupowe`, `/zapisy/indywidualne` (301; `/galeria` tymczasowo na
  `/pl/meet-us` — patrz uwaga o galerii niżej),
- polskie aliasy prawne/kontaktu (`/kontakt`, `/polityka-prywatnosci`,
  `/regulamin`) → `/pl/...` (301; `/kontakt` był wcześniej 307 — poprawione),
- ujednolicenie slugów lokalnych per język (301).

Pełna lista: `docs/redirect-map.csv`.

### Audyt WordPressa (2026-12-11)

Strona `unickacademy.pl` to WordPress + motyw **Divi** (v4.27.1), **bez
wtyczki SEO** (brak Yoast i Rank Math — sprawdzone po meta tagach, sitemapie
i nagłówkach HTTP). Wynika z tego:
- brak meta description na jakiejkolwiek stronie (puste),
- brak własnej mapy przekierowań po stronie WP (nie ma czego migrować poza
  samymi slugami),
- sitemapa to natywna sitemapa rdzenia WP (`/wp-sitemap.xml`), nie wtyczki.

Wszystkie opublikowane strony (7, zweryfikowane w `/wp-sitemap-posts-page-1.xml`):
`/` (strona główna), `/o-unick-academy/`, `/nasi-lektorzy/`, `/galeria/`,
`/kontakt/`, `/zapisy-na-zajecia-grupowe/`, `/zapisy-na-zajecia-indywidualne/`.
Brak osobnych wpisów (bloga).

**Galeria** (`/galeria/`) ma 20 zdjęć z zajęć bez opisów/alt, bez odpowiednika
na nowej stronie — brakująca treść, patrz punkt 4 niżej.

### WHOIS domeny `unickacademy.pl` (dns.pl, 2026-12-11)
- Abonent (właściciel): **Micom Jacek Mikołajczak**, ul. Młyńska 5/9,
  61-729 Poznań — to firma marketingowa, nie uNick Academy.
- Rejestrator: OVH SAS.
- Serwery DNS: `ns1.microhost.pl`, `ns2.microhost.pl` (hosting Microhost).
- Utworzona: 2024-09-24, opłacona do 2027-09-24.

Żeby przejąć domenę, trzeba wystąpić do obecnego abonenta (Micom Jacek
Mikołajczak) o transfer/zmianę abonenta w rejestrze .pl — to krok poza
repozytorium i poza Vercel, patrz punkt 3 niżej.

### Kolejność: najpierw odzyskać domenę, dopiero potem kończyć z BestLine (2026-12-11)

Analiza widoczności w Google (raport SEO/LLM z grudnia 2026) pokazuje, że
to **`unickacademy.pl`** ma realnie zaindeksowane podstrony i widoczność w
wyszukiwarce (`/o-unick-academy/`, `/nasi-lektorzy/`, `/kontakt/`, itd.),
podczas gdy `unick-academy.pl` w wynikach wyszukiwania praktycznie nie
istnieje jako serwis — pojawia się głównie jako adres e-mail
(`hello@unick-academy.pl`) i w rejestrach firmowych. Innymi słowy: to stara
domena niesie całą dotychczasową wartość SEO, nie nowa.

Z tego wynika konkretna kolejność działań, **ważniejsza niż szybkie
zamknięcie umowy z BestLine**:

1. Najpierw wynegocjować z obecnym abonentem (Micom Jacek Mikołajczak /
   BestLine) transfer `unickacademy.pl` na uNick Academy. Dopóki to trwa,
   domena powinna **zostać aktywna i z ważnym SSL** — jeśli przez ten czas
   przestanie działać albo straci certyfikat, Google może ją zacząć
   traktować jako niedostępną/niebezpieczną i ta przewaga SEO przepadnie.
   (Praktyczna konsekwencja: faktury za utrzymanie `unickacademy.pl` u
   BestLine, np. za odnowienie SSL, warto w tym okresie płacić — to koszt
   utrzymania czegoś wartościowego, nie zbędny wydatek).
2. Dopiero po faktycznym przejęciu domeny: dodać `unickacademy.pl` do
   projektu w Vercel i zdecydować, która domena jest kanoniczna (patrz
   punkt 4a niżej — prawdopodobnie `unickacademy.pl` zamiast
   `unick-academy.pl`, zgodnie z preferencją i danymi SEO).
3. Dopiero wtedy kończyć relację z BestLine (hosting, SSL, inne usługi) —
   nie wcześniej, żeby nie zostać bez kontroli nad domeną w trakcie
   negocjacji.

Odwrócenie tej kolejności (najpierw zerwanie z BestLine) ryzykuje utratę
dostępu do domeny z realną wartością SEO, zanim zdąży się ją przejąć.

## Co trzeba zrobić poza repozytorium (Vercel / DNS)

Poniższych rzeczy **nie da się** zrobić samym kodem aplikacji — wymagają
konfiguracji domen w panelu Vercel oraz DNS.

### 1. Wymuszenie HTTPS
Vercel domyślnie wymusza HTTPS i wystawia certyfikat. Zweryfikuj, że
`http://` → `https://` działa (301).

### 2. Kanonizacja `www` → bez `www`
W panelu Vercel: **Project → Settings → Domains**.
- Ustaw `unick-academy.pl` jako **Primary**.
- Dodaj `www.unick-academy.pl` i wybierz **Redirect to `unick-academy.pl`** (308/301).

### 3. Przekierowanie starej domeny `unickacademy.pl` → `unick-academy.pl`
To najważniejszy krok migracyjny. Zalecane: przekierowanie **z zachowaniem
ścieżki**, aby mapowanie slugów z `next.config.ts` mogło dokończyć pracę.

**Wariant A — stara domena obsługiwana przez Vercel (ten sam projekt):**
1. Dodaj `unickacademy.pl` i `www.unickacademy.pl` do projektu w Vercel.
2. Ustaw dla nich **Redirect** na `unick-academy.pl` (Vercel zachowuje ścieżkę).
3. Po redirekcie domenowym ścieżki typu `/dla-firm` trafią w reguły
   `next.config.ts` i zostaną domapowane do `/pl/companies` (efekt: 1–2 hopy 301).

**Wariant B — stara domena na innym hostingu (np. WordPress/Apache/Nginx):**
Dodaj regułę serwera. Przykłady:

```nginx
# Nginx
server {
  server_name unickacademy.pl www.unickacademy.pl;
  return 301 https://unick-academy.pl$request_uri;
}
```

```apache
# Apache (.htaccess)
RewriteEngine On
RewriteCond %{HTTP_HOST} ^(www\.)?unickacademy\.pl$ [NC]
RewriteRule ^(.*)$ https://unick-academy.pl/$1 [R=301,L]
```

```
# Cloudflare — Bulk Redirect / Redirect Rule
When incoming requests match: hostname equals "unickacademy.pl"
Then: Dynamic redirect → concat("https://unick-academy.pl", http.request.uri.path)  (status 301)
```

> Uwaga: jeśli stare adresy WordPress mają inne ścieżki niż te w
> `redirect-map.csv`, dopisz brakujące mapowania 1:1 (do `next.config.ts`
> lub jako reguły na hostingu). **Nie** kieruj wszystkich starych podstron
> hurtem na stronę główną.

### 4. Zasoby (zdjęcia nauczycieli)
✅ Zrobione (2026-12-11): zdjęcia Nick, Adriana, Mada, Jack, Elliott, Gio
pobrane z `unickacademy.pl/wp-content/uploads/...` i przeniesione do
`public/team/`; `src/app/lib/teachers.js` i `next.config.ts` (remotePattern
obrazów) już nie zależą od starej domeny.

Nadal brakuje (nie są to zdjęcia profilowe, więc poza zakresem tej migracji):
treść strony `/galeria/` (20 zdjęć z zajęć) — jeśli ma zostać, przenieś
pliki do `public/gallery/` i zbuduj stronę `/galeria` zamiast tymczasowego
przekierowania na `/pl/meet-us`.

### 4a. Jeśli uda się odzyskać `unickacademy.pl` jako domenę główną
Obecnie kanoniczna jest `unick-academy.pl` (ładniejszy branding, ale słabsze
SEO). Jeśli `unickacademy.pl` wróci pod kontrolę uNick Academy, zamiana ról
wymaga w repo: `siteConfig.url` w `src/app/lib/site-config.js`, `BASE` w
`src/app/sitemap.ts` (pośrednio, bo czyta z `siteConfig.url`), oraz
odwrócenia kierunku przekierowania domenowego w Vercel (`unick-academy.pl`
→ `unickacademy.pl` zamiast odwrotnie). To osobna, późniejsza decyzja — nie
robimy tego teraz, bo domena nie jest jeszcze odzyskana.

### 5. Weryfikacja po wdrożeniu
- `curl -I http://unick-academy.pl` → 301 na https.
- `curl -I https://www.unick-academy.pl` → 301/308 na bez-www.
- `curl -I https://unickacademy.pl/dla-firm` → docelowo `/pl/companies`.
- `curl -I https://unick-academy.pl/robots.txt` → 200 i zawiera `Sitemap:`.
- `curl https://unick-academy.pl/sitemap.xml` → tylko adresy `https://unick-academy.pl/...`.
