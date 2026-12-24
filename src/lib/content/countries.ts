export type GameCountry = {
  /** Lowercase ISO code. The flag image is public/flags/<code>.svg */
  code: string;
  name: string;
  capital?: string;
  /** Replaces "What is the capital of X?" when that would be misleading. */
  capitalPrompt?: string;
  /** Extra detail shown after answering a capital question. */
  capitalFact?: string;
};

const c = (code: string, name: string, capital?: string, capitalFact?: string): GameCountry => ({
  code, name, capital, capitalFact,
});

export const GAME_COUNTRIES: GameCountry[] = [
  // Africa
  c("ng", "Nigeria", "Abuja", "Abuja replaced Lagos as Nigeria's capital in 1991."),
  c("gh", "Ghana", "Accra"),
  c("ke", "Kenya", "Nairobi"),
  {
    code: "za", name: "South Africa", capital: "Pretoria",
    capitalPrompt: "What is the executive capital of South Africa?",
    capitalFact: "South Africa has three capitals: Pretoria (executive), Cape Town (where parliament meets) and Bloemfontein (judicial).",
  },
  c("eg", "Egypt", "Cairo"),
  c("ma", "Morocco", "Rabat", "Rabat is the capital, although Casablanca is Morocco's largest city."),
  c("sn", "Senegal", "Dakar"),
  c("ci", "Côte d’Ivoire", "Yamoussoukro", "Yamoussoukro is the official capital, although Abidjan is the largest city."),
  c("cm", "Cameroon", "Yaoundé"),
  c("et", "Ethiopia", "Addis Ababa", "The African Union has its headquarters in Addis Ababa."),
  c("ug", "Uganda", "Kampala"),
  c("rw", "Rwanda", "Kigali"),
  c("tz", "Tanzania", "Dodoma", "Dodoma is the capital, although Dar es Salaam is Tanzania's largest city."),
  c("dz", "Algeria", "Algiers"),
  c("tn", "Tunisia", "Tunis"),
  c("zm", "Zambia", "Lusaka"),
  c("zw", "Zimbabwe", "Harare"),
  c("bw", "Botswana", "Gaborone"),
  c("na", "Namibia", "Windhoek"),
  c("mg", "Madagascar", "Antananarivo"),
  c("ao", "Angola", "Luanda"),
  c("mz", "Mozambique", "Maputo"),
  c("tg", "Togo", "Lomé"),
  c("so", "Somalia", "Mogadishu"),
  // Europe
  c("gb", "United Kingdom", "London"),
  c("fr", "France", "Paris"),
  c("de", "Germany", "Berlin"),
  c("it", "Italy", "Rome"),
  c("es", "Spain", "Madrid"),
  c("pt", "Portugal", "Lisbon"),
  c("be", "Belgium", "Brussels"),
  c("nl", "Netherlands", "Amsterdam", "Amsterdam is the capital, but the Dutch government works in The Hague."),
  c("at", "Austria", "Vienna"),
  c("gr", "Greece", "Athens"),
  c("se", "Sweden", "Stockholm"),
  c("no", "Norway", "Oslo"),
  c("dk", "Denmark", "Copenhagen"),
  c("fi", "Finland", "Helsinki"),
  c("is", "Iceland", "Reykjavík"),
  c("pl", "Poland", "Warsaw"),
  c("ua", "Ukraine", "Kyiv"),
  c("hr", "Croatia", "Zagreb"),
  c("tr", "Türkiye", "Ankara", "Ankara is the capital, although Istanbul is Türkiye's largest city."),
  // Asia
  c("jp", "Japan", "Tokyo"),
  c("kr", "South Korea", "Seoul"),
  c("cn", "China", "Beijing"),
  c("in", "India", "New Delhi"),
  c("pk", "Pakistan", "Islamabad"),
  c("bd", "Bangladesh", "Dhaka"),
  c("np", "Nepal", "Kathmandu", "Nepal is also the only country whose flag isn't a rectangle or square."),
  c("th", "Thailand", "Bangkok"),
  c("vn", "Vietnam", "Hanoi"),
  c("ph", "Philippines", "Manila"),
  c("my", "Malaysia", "Kuala Lumpur"),
  c("sg", "Singapore"),
  c("sa", "Saudi Arabia", "Riyadh"),
  c("ae", "United Arab Emirates", "Abu Dhabi", "Abu Dhabi is the capital, although Dubai has more people."),
  c("qa", "Qatar", "Doha"),
  // Americas
  c("us", "United States", "Washington, D.C."),
  c("ca", "Canada", "Ottawa", "Ottawa is the capital, although Toronto is Canada's largest city."),
  c("mx", "Mexico", "Mexico City"),
  c("br", "Brazil", "Brasília", "Brasília became the capital in 1960, taking over from Rio de Janeiro."),
  c("ar", "Argentina", "Buenos Aires"),
  c("cl", "Chile", "Santiago"),
  c("pe", "Peru", "Lima"),
  c("co", "Colombia", "Bogotá"),
  c("uy", "Uruguay", "Montevideo"),
  c("jm", "Jamaica", "Kingston"),
  c("cu", "Cuba", "Havana"),
  c("pa", "Panama", "Panama City"),
  // Oceania
  c("au", "Australia", "Canberra", "Canberra is the capital, although Sydney is Australia's best-known city."),
  c("nz", "New Zealand", "Wellington"),
  c("fj", "Fiji", "Suva"),
];

/** Flags that look alike. They are never offered as options for the same question. */
export const SIMILAR_FLAGS: [string, string][] = [
  ["Australia", "New Zealand"],
  ["Norway", "Iceland"],
  ["Senegal", "Cameroon"],
  ["Netherlands", "Croatia"],
];
