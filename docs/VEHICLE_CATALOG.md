# Vehicle catalog — sources, coverage and limitations

Motive AI's brand → model dropdowns combine two sources.

## 1. Curated Indian-market list (primary for India)

- File: `src/data/india-catalog.ts`, seeded into Supabase by `supabase/migrations/0004_seed_catalog.sql` (generated with `node scripts/generate-catalog-sql.mjs`).
- Coverage: **28 makes, 299 model names**, including current and discontinued models, e.g. Maruti Suzuki (Alto, 800, Swift, Brezza, Grand Vitara…), Tata (Nano, Indica, Nexon, Punch…), Mahindra (Scorpio-N, Thar, XUV700, Xylo…), Hyundai, Toyota (Innova, Fortuner…), Honda, Kia, Renault, Nissan, Skoda, Volkswagen, MG, Ford and Chevrolet (exited India), Citroen, Jeep, Fiat, Datsun, Hindustan Motors, Premier, BYD, Mercedes-Benz, BMW, Audi, Volvo, Land Rover, Isuzu, Force Motors.
- Only **make and model names** are stored. No variants, trims, engine data or specifications — we could not verify those without a licensed data source, and the project rules forbid inventing them.
- The "discontinued" flag reflects the authors' best knowledge at the time of writing and may be incomplete.

## 2. NHTSA vPIC (international makes and models)

- U.S. Department of Transportation open data: `https://vpic.nhtsa.dot.gov/api/` — free, no key, actively maintained.
- Used for: makes of type *car* and *multipurpose passenger vehicle* (≈195 car makes at the time of testing) and models per make.
- Responses are cached for a day (Next.js `use cache`). When `SUPABASE_SECRET_KEY` is set, new models fetched from vPIC are also stored in `vehicle_models` (source `nhtsa_vpic`).
- Limitation: vPIC describes the **U.S. market**. India-only brands and models (e.g. Tata, Mahindra, most Maruti models) are not in vPIC, which is why the curated list exists. Maruti Suzuki models are additionally matched against vPIC's "Suzuki" entries.

## 3. Missing models

Every dropdown has **"Other / add custom model"** (and "Other / brand not listed"). The custom name is saved on the vehicle with `is_custom_model = true`; it is not added to the shared catalog.

## 4. Possible improvements

- A licensed Indian vehicle database (e.g. via a commercial API) for variants and specifications.
- An admin screen to review user-entered custom models and promote them into the shared catalog.
