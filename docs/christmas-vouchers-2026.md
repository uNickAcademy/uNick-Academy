# Vouchery świąteczne 2026

Kampania 4–24 grudnia 2026 (koniec 25.12 o 00:00 Europe/Warsaw).
Ceny zatwierdzone przez użytkowniczkę: 250/239, 500/449, 1000/849, 5000/3999 zł.
Ważność 12 miesięcy od opłacenia, częściowe wykorzystanie, prezent lub dla siebie.

## Strona
`/voucher` i popup na polskiej stronie głównej korzystają z nowej grafiki
`public/voucher-preview/assets/christmas-voucher-art.webp`. Popup pokazuje się
przy każdym wejściu na stronę główną, obsługuje Escape i zamknięcie, respektuje daty kampanii.
Wcześniejszy zapis zamknięcia w sessionStorage nie blokuje już wyświetlania.
Link „Vouchery świąteczne” jest w menu i stopce; na telefonie także w osobnym
pasku nagłówka, bez konieczności otwierania menu.
`?voucher-preview=1` umożliwia sprawdzenie okienka ponownie w okresie kampanii.
Ceny, tekst i daty zmieniono z Black Friday na ofertę świąteczną.

Zakup online respektuje `VOUCHER_SALES_ENABLED`, komplet konfiguracji oraz aktywne
metody pobrane bezpośrednio z PayU. Publiczny endpoint zwraca jedynie gotowość
i rodzaje metod (BLIK/karta/przelew), bez tokenów, kluczy i danych konta.
Sprawdzenie jest współdzielone i buforowane przez 60 s (15 s przy błędzie).
Nie zmieniano istniejących sald. Przy wyłączonym
zakupie formularz podaje kontakt do zamówienia vouchera.

## Historia i dostarczenie
Nowe zamówienia zapisują `christmas2026-v1`. Oryginalny `bf2026-v1` zachowano
w `src/lib/vouchers/legacy-terms.ts`. E-mail wybiera regulamin zapisany w zamówieniu;
nieznana wersja blokuje wysyłkę zamiast dołączać niewłaściwe warunki.
Grafika dawnych zamówień zachowuje Black Friday; nowe mają neutralny nagłówek
„PODARUJ ROZMOWY”. Rzeczywista wpłata i bonus nadal są osobnymi wpisami.

## Pliki kampanii
Pliki PNG, pliki źródłowe SVG, ilustracja i skrypt składania znajdują się w
`output/christmas-vouchers-2026` w głównym workspace. Źródłem tożsamości maskotki
jest przekazany przez użytkowniczkę `black friday.png`.

## Sprawdzenie
`node tests/vouchers.cjs`: granice dat, kwoty, bezpieczeństwo, dawny i nowy regulamin,
SVG/PNG, brak wydawania vouchera przed płatnością. `npm run build`: kompilacja i typy.
Sterowanie kartą Chrome było niedostępne; sprawdzenie okienka wykonano przez
natywną aplikację Google Chrome.

Diagnostyka: `node tests/voucher-payment-readiness.cjs` sprawdza niedostępną konfigurację,
autoryzację, metody wyłączone i aktywne, brak wycieku sekretów oraz cache.
