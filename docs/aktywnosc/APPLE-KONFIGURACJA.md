# Próba Apple po przygotowaniu środowiska

Integracje wymagają testów na iPhonie. Nie zostały uznane za sprawdzone na podstawie samych testów serwera. Nie publikuj tej wersji bez osobnego polecenia wdrożenia.

Kalendarz i Skrót potrzebują adresu HTTPS dostępnego telefonowi. Kalendarz Apple i Skróty nie posiadają sesji Cloudflare Access aplikacji. W docelowej konfiguracji dostęp do samego kanału kalendarza i punktu kroków musi być możliwy na podstawie ich osobnych losowych adresów, a pozostałe ścieżki nadal muszą wymagać istniejącego logowania. Nie należy udostępniać całej aplikacji ani lokalnego serwera Budżetu. Adresy są sekretami: każdy posiadacz adresu kalendarza może go odczytać, a posiadacz adresu kroków może zmieniać sumy kroków. Utworzenie nowego adresu unieważnia stary. Nie wklejaj ich do publicznych miejsc, raportów ani dzienników.

## Kalendarz

1. W ustawieniach Aktywności zapisz godziny kreatyny i białka. Utwórz prywatny adres kalendarza. W przypadku środowiska testowego zastosuj wyłącznie testowe wydarzenia i godziny.
2. Na iPhonie zasubskrybuj adres jako osobny kalendarz Aktywność. W Kalendarz → Kalendarze → informacja przy kalendarzu włącz alerty wydarzeń; w ustawieniach iPhone'a włącz powiadomienia Kalendarza.
3. Przy zamkniętej aplikacji webowej sprawdź przypomnienie aktywności 15 minut przed i dwa osobne przypomnienia suplementów o ich godzinach. Dwukrotnie odśwież kalendarz, sprawdź brak duplikatów.
4. Zamień dwie przyszłe aktywności, zanotuj opóźnienie do odświeżenia, sprawdź nowe godziny oraz brak starych alarmów. Oznacz chorobę i sprawdź, czy alarm pominiętej aktywności zniknął. Przetestuj daty przed zmianą czasu i po niej. Subskrypcja jest kandydatem; gdy nie przejdzie próby, potrzebny jest inny kanał i kolejny test.

## Kroki

1. Utwórz osobny prywatny adres w ustawieniach Aktywności. W Skrótach skonfiguruj odczyt dziennej sumy kroków ze Zdrowia i akcję „Pobierz zawartość URL”: POST JSON `{"date":"YYYY-MM-DD","count":1234}`. Data jest lokalnym dniem Europe/Warsaw; liczba musi być całkowitą sumą za ten dzień, nie przyrostem. Powtarzanie żądania zastępuje sumę.
2. Nazwę Skrótu wpisz w ustawieniach Aktywności; przycisk otworzy go, ale stan aplikacji zmieni się dopiero po odebraniu danych.
3. Porównaj wynik z dzienną sumą w Zdrowiu przy kilku źródłach danych. Jeżeli skonfigurowana akcja sumuje nakładające się próbki zamiast respektować scalanie Zdrowia, nie korzystaj z jej wyniku: sam serwer nie potrafi wykryć podwójnie policzonych źródeł. Sprawdź również ponowną synchronizację tego samego dnia.
