/**
 * Curated catalog of passenger-car makes and model NAMES sold in India.
 *
 * Why this exists: the free NHTSA vPIC catalog (used for international makes)
 * covers vehicles sold in the United States, so it does not contain most
 * India-only brands and models (e.g. Maruti Suzuki, Tata, Mahindra).
 *
 * Scope & limitations (also documented in docs/VEHICLE_CATALOG.md):
 *  - Only make + model names. No variants, trims or specifications are stored,
 *    because we cannot verify them without a licensed data source.
 *  - `d: true` marks models that are no longer on sale in India, to the best
 *    of our knowledge at the time of writing. Users can always pick
 *    "Other / add custom model" if something is missing or wrong.
 */
export type CatalogModel = { name: string; d?: boolean };
export type CatalogMake = { make: string; country: string; models: CatalogModel[] };

const m = (names: string, discontinued = ""): CatalogModel[] => {
  const disc = new Set(discontinued.split("|").map((s) => s.trim()).filter(Boolean));
  const list = names.split("|").map((s) => s.trim()).filter(Boolean);
  return [...list.map((name) => ({ name })), ...[...disc].map((name) => ({ name, d: true }))];
};

export const INDIA_CATALOG: CatalogMake[] = [
  {
    make: "Maruti Suzuki",
    country: "India",
    models: m(
      "Alto K10|S-Presso|Wagon R|Celerio|Swift|Dzire|Baleno|Ignis|Ertiga|XL6|Brezza|Fronx|Grand Vitara|Jimny|Invicto|Eeco|e Vitara",
      "Maruti 800|Omni|Gypsy|Zen|Zen Estilo|Esteem|Alto|Alto 800|A-Star|Ritz|SX4|Kizashi|Ciaz|S-Cross|Vitara Brezza|Swift Dzire|Versa|Baleno RS"
    ),
  },
  {
    make: "Tata",
    country: "India",
    models: m(
      "Tiago|Tiago EV|Tigor|Tigor EV|Altroz|Punch|Punch EV|Nexon|Nexon EV|Curvv|Curvv EV|Harrier|Harrier EV|Safari",
      "Nano|Indica|Indigo|Indigo CS|Sumo|Sumo Grande|Safari Storme|Aria|Hexa|Zest|Bolt|Manza|Vista|Sierra (classic)"
    ),
  },
  {
    make: "Mahindra",
    country: "India",
    models: m(
      "Thar|Thar Roxx|Scorpio-N|Scorpio Classic|XUV 3XO|XUV700|Bolero|Bolero Neo|XUV400|BE 6|XEV 9e",
      "Scorpio|XUV300|XUV500|Marazzo|KUV100|TUV300|Xylo|Quanto|Verito|Verito Vibe|e2o|Logan|Alturas G4|NuvoSport"
    ),
  },
  {
    make: "Hyundai",
    country: "South Korea",
    models: m(
      "Grand i10 Nios|i20|Aura|Exter|Venue|Verna|Creta|Creta Electric|Alcazar|Tucson|Ioniq 5",
      "Santro|Santro Xing|i10|Grand i10|Eon|Getz|Accent|Xcent|Elite i20|i20 Active|Fluidic Verna|Elantra|Sonata|Santa Fe|Kona Electric"
    ),
  },
  {
    make: "Toyota",
    country: "Japan",
    models: m(
      "Glanza|Urban Cruiser Taisor|Urban Cruiser Hyryder|Rumion|Innova Crysta|Innova Hycross|Fortuner|Fortuner Legender|Hilux|Camry|Vellfire|Land Cruiser",
      "Qualis|Innova|Etios|Etios Liva|Etios Cross|Corolla|Corolla Altis|Yaris|Urban Cruiser|Prius"
    ),
  },
  {
    make: "Honda",
    country: "Japan",
    models: m("Amaze|City|City e:HEV|Elevate", "Brio|Jazz|WR-V|Mobilio|BR-V|Civic|Accord|CR-V"),
  },
  {
    make: "Kia",
    country: "South Korea",
    models: m("Sonet|Syros|Seltos|Carens|Carens Clavis|Carnival|EV6|EV9", ""),
  },
  {
    make: "Renault",
    country: "France",
    models: m("Kwid|Triber|Kiger", "Duster|Lodgy|Scala|Pulse|Fluence|Koleos|Captur"),
  },
  {
    make: "Nissan",
    country: "Japan",
    models: m("Magnite|X-Trail", "Micra|Sunny|Terrano|Kicks|Teana"),
  },
  {
    make: "Skoda",
    country: "Czech Republic",
    models: m("Kylaq|Kushaq|Slavia|Kodiaq|Superb|Octavia", "Fabia|Rapid|Laura|Yeti"),
  },
  {
    make: "Volkswagen",
    country: "Germany",
    models: m("Virtus|Taigun|Tiguan", "Polo|Vento|Ameo|Jetta|Passat|T-Roc"),
  },
  {
    make: "MG",
    country: "United Kingdom / China",
    models: m("Comet EV|Windsor EV|Astor|Hector|Hector Plus|ZS EV|Gloster", ""),
  },
  {
    make: "Ford",
    country: "United States",
    models: m("", "Ikon|Fiesta|Fiesta Classic|Figo|Figo Aspire|Freestyle|EcoSport|Endeavour"),
  },
  {
    make: "Chevrolet",
    country: "United States",
    models: m("", "Spark|Beat|Aveo|Aveo U-VA|Optra|Cruze|Sail|Enjoy|Tavera|Captiva"),
  },
  {
    make: "Citroen",
    country: "France",
    models: m("C3|eC3|Basalt|Aircross|C5 Aircross", ""),
  },
  {
    make: "Jeep",
    country: "United States",
    models: m("Compass|Meridian|Wrangler|Grand Cherokee", ""),
  },
  {
    make: "Fiat",
    country: "Italy",
    models: m("", "Palio|Siena|Petra|Punto|Grande Punto|Linea|Avventura"),
  },
  {
    make: "Datsun",
    country: "Japan",
    models: m("", "redi-GO|GO|GO+"),
  },
  {
    make: "Hindustan Motors",
    country: "India",
    models: m("", "Ambassador|Contessa"),
  },
  {
    make: "Premier",
    country: "India",
    models: m("", "Padmini|118 NE|Rio"),
  },
  {
    make: "BYD",
    country: "China",
    models: m("Atto 3|Seal|Sealion 7|eMAX 7", "e6"),
  },
  {
    make: "Mercedes-Benz",
    country: "Germany",
    models: m("A-Class Limousine|C-Class|E-Class|S-Class|GLA|GLC|GLE|GLS|G-Class|EQS|EQB|EQE", ""),
  },
  {
    make: "BMW",
    country: "Germany",
    models: m("2 Series Gran Coupe|3 Series|5 Series|7 Series|X1|X3|X5|X7|iX|i4|i7|Z4", ""),
  },
  {
    make: "Audi",
    country: "Germany",
    models: m("A4|A6|Q3|Q5|Q7|Q8|e-tron GT|Q8 e-tron", ""),
  },
  {
    make: "Volvo",
    country: "Sweden",
    models: m("XC40 Recharge|C40 Recharge|XC60|XC90|EX30|EX40", "S60"),
  },
  {
    make: "Land Rover",
    country: "United Kingdom",
    models: m("Defender|Discovery|Discovery Sport|Range Rover|Range Rover Sport|Range Rover Velar|Range Rover Evoque", ""),
  },
  {
    make: "Isuzu",
    country: "Japan",
    models: m("D-Max V-Cross|MU-X|Hi-Lander", ""),
  },
  {
    make: "Force Motors",
    country: "India",
    models: m("Gurkha|Trax Cruiser|Urbania", "One"),
  },
];
