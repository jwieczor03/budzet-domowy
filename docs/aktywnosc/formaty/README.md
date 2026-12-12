# Formaty Aktywności 1.0

Pliki `plan-1.0.schema.json`, `czesci-1.0.schema.json`, `analysis-1.0.schema.json` i `backup-1.0.schema.json` opisują odpowiednio pakiet planu, osobne pliki harmonogramu/treningów/diety, eksport do analizy oraz osobną kopię Aktywności. Przykładowe osobne pliki znajdują się obok schematów. W nowej instalacji zaimportuj najpierw treningi, potem harmonogram, a następnie dietę; odwołania muszą istnieć w chwili importu. `przyklad-planu.json` jest syntetycznym przykładem; daty, cele i ćwiczenia nie są planem użytkownika. Jednostki: ciężar w kg, czas trwania w minutach, składniki w jednostce wpisanej przy składniku. Data i godzina są lokalne w Europe/Warsaw.

Walidacja aplikacji dodatkowo sprawdza relacje między identyfikatorami, powtarzające się daty i zakres planu. Sama walidacja JSON Schema nie obejmuje wszystkich tych reguł. Eksport `activity-analysis` zawiera oddzielne pola `plans`, `plannedActivities` i `actualSessions`. Wynik ćwiczenia jest wspólną deklaracją, nie rejestrem pojedynczych serii. `meals` są planem, a `nutritionNotes` notatkami, nie pełnym rejestrem spożycia.

## Prompt: przygotowanie planu

> Przygotuj pakiet JSON zgodny z załączonym schematem `plan-1.0.schema.json`. Użyj Europe/Warsaw, rzeczywistych dat i stałych identyfikatorów. Nie wpisuj więcej niż jednej głównej aktywności dziennie. Każdy trening siłowy lub domowy musi wskazywać istniejący plan treningu; każdy posiłek istniejący przepis. Składniki podawaj dla jednej osoby z jednostkami i stabilnymi identyfikatorami. Nie wymyślaj brakujących informacji o zdrowiu ani celów. Zwróć sam JSON.

## Prompt: analiza okresu

> Przeanalizuj załączony eksport Aktywności. Rozróżnij plan od faktycznie zapisanych wyników. Nie zakładaj, że wszystkie serie zostały wykonane na podstawie wspólnego wpisu, zwłaszcza przy ocenie 1. Uwzględnij pominięcia, chorobę, kroki, dystans, pomiary oraz notatki. Jadłospis jest planem, nie rejestrem spożycia. Wskaż ograniczenia danych i zapytaj o brakujące informacje.

## Prompt: kolejny plan

> Na podstawie załączonej analizy i planu zaproponuj kolejny pakiet JSON zgodny ze schematem. Zachowaj identyfikatory tych samych ćwiczeń i składników. Uwzględnij podane limity, zmiany obciążeń i preferencje; nie traktuj pominięć z powodu choroby jak zaległości. Pokaż założenia i nie wymyślaj wyników.
