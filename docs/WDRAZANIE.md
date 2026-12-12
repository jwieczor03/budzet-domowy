# Wdrażanie Budżetu i Aktywności

Ustalenia odtworzone z czatu „Usuń zakładki Cele i Przelewy” i sprawdzone 12 grudnia 2026: aktualna aplikacja działa jako Cloudflare Worker `budzet-domowy`, z istniejącą bazą D1 `budzet`. Push do `main` sam w sobie nie jest potwierdzonym mechanizmem wdrożenia; poprzednie aktualizacje wykonywano ręcznie przez Wrangler.

Konfiguracja `wrangler.jsonc` w repozytorium jest szablonem. Produkcyjne identyfikatory konta i bazy oraz ustawienia Cloudflare Access są w ignorowanym przez Git pliku `.local/wrangler.production.json`. Nie publikuj tego pliku ani danych uwierzytelniających. Szczegóły i historia konfiguracji są w prywatnym pliku `.local/deployment-notes.md`. Wrangler korzystał z zaszyfrowanych poświadczeń, z kluczem w macOS Keychain; przed ponownym logowaniem sprawdź istniejącą sesję `wrangler whoami` poza ograniczeniami uniemożliwiającymi dostęp do Keychain.

Przed aktualizacją sprawdź stan repozytorium, testy, typecheck i build oraz istniejące wdrożenie i migracje. Przed migracją produkcyjnej D1 wykonaj bezpieczną prywatną kopię lub potwierdź dostępny punkt odtworzenia. Nie zastępuj bazy Budżetu i nie importuj danych demonstracyjnych.

```sh
WRANGLER_SEND_METRICS=false pnpm exec wrangler d1 migrations list budzet --remote --config .local/wrangler.production.json
WRANGLER_SEND_METRICS=false pnpm exec wrangler d1 migrations apply budzet --remote --config .local/wrangler.production.json
WRANGLER_SEND_METRICS=false pnpm exec wrangler deploy --config .local/wrangler.production.json
```

Polecenie migracji uruchamiaj tylko gdy aktualizacja tego wymaga, po sprawdzeniu jej zawartości. Następnie zweryfikuj wersję Workera, ochronę Cloudflare Access oraz dostępność aplikacji i danych użytkownika. Nie uruchamiaj produkcyjnego `pnpm deploy` z publicznym szablonem.

Integracje Apple mają dodatkowe wymagania opisane w [instrukcji](aktywnosc/APPLE-KONFIGURACJA.md). Dostęp dla subskrypcji kalendarza i Skrótu może wymagać osobnej, ograniczonej konfiguracji Access; nie osłabiaj ochrony całej aplikacji. Dostarczenie alertów i sumy kroków muszą zostać sprawdzone na iPhonie.
