/**
 * The seeded fish catalogue.
 *
 * This is reference data, not application logic: adding a species or a whole new
 * region means adding entries here and re-running the seed. Nothing in the app
 * hard-codes a species.
 *
 * `art` drives `scripts/generate-species-art.ts`, which draws each species'
 * placeholder illustration. The artwork is generated from these parameters
 * specifically so the project ships with original, freely licensed images rather
 * than photographs of uncertain provenance. See README → "Replacing the artwork".
 */

export type BodyShape =
  | "pike" // very elongated, dorsal set far back
  | "zander" // elongated with two dorsal fins
  | "perch" // deep body, spiny front dorsal, barred flanks
  | "carp" // deep and round, barbels
  | "bream" // very deep, laterally compressed
  | "trout" // torpedo shaped, adipose fin, spotted
  | "grayling" // trout body with an oversized sail dorsal
  | "whitefish" // slender trout body, small mouth
  | "eel" // serpentine, continuous fin fringe
  | "catfish" // broad flat head, long barbels, tapering body
  | "barbel" // streamlined, downturned mouth, barbels
  | "cyprinid"; // generic streamlined roach/chub build

export interface SpeciesArt {
  shape: BodyShape;
  /** Flank gradient, dark to light. */
  colors: [string, string];
  /** Fin colour. */
  fin: string;
  pattern?: "spots" | "redSpots" | "bars" | "scales" | "none";
}

export interface SeedSpecies {
  slug: string;
  nameDe: string;
  nameEn: string;
  scientificName: string;
  descriptionDe: string;
  descriptionEn: string;
  art: SpeciesArt;
}

export interface SeedRegion {
  code: string;
  nameDe: string;
  nameEn: string;
  species: SeedSpecies[];
}

export const seedRegions: SeedRegion[] = [
  {
    code: "bavaria",
    nameDe: "Bayern",
    nameEn: "Bavaria",
    species: [
      {
        slug: "hecht",
        nameDe: "Hecht",
        nameEn: "Northern pike",
        scientificName: "Esox lucius",
        descriptionDe:
          "Der Hecht ist der klassische Raubfisch bayerischer Seen und langsam fließender Gewässer. Sein langgestreckter Körper und das entenschnabelartige Maul machen ihn unverwechselbar; er lauert bevorzugt in Kraut- und Schilfkanten.",
        descriptionEn:
          "The pike is the classic predator of Bavarian lakes and slow-flowing rivers. Its elongated body and duck-bill jaws make it unmistakable, and it prefers to ambush prey along weed and reed edges.",
        art: { shape: "pike", colors: ["#2f4632", "#8fa86a"], fin: "#6b7f4a", pattern: "spots" },
      },
      {
        slug: "zander",
        nameDe: "Zander",
        nameEn: "Pikeperch",
        scientificName: "Sander lucioperca",
        descriptionDe:
          "Der Zander jagt vor allem in der Dämmerung und bei trübem Wasser. Seine großen, lichtempfindlichen Augen und die stachelige erste Rückenflosse unterscheiden ihn deutlich vom Hecht.",
        descriptionEn:
          "The pikeperch hunts mainly at dusk and in coloured water. Its large, light-sensitive eyes and spiny first dorsal fin clearly set it apart from the pike.",
        art: { shape: "zander", colors: ["#3a4250", "#a9b0a2"], fin: "#7d8590", pattern: "bars" },
      },
      {
        slug: "wels",
        nameDe: "Wels",
        nameEn: "Wels catfish",
        scientificName: "Silurus glanis",
        descriptionDe:
          "Der Wels ist der größte heimische Süßwasserfisch und erreicht in Donau und großen Seen beachtliche Längen. Sein breiter Kopf trägt zwei lange und vier kurze Barteln, mit denen er nachts den Grund absucht.",
        descriptionEn:
          "The wels catfish is the largest native freshwater fish and reaches remarkable lengths in the Danube and larger lakes. Its broad head carries two long and four short barbels used to search the bottom at night.",
        art: { shape: "catfish", colors: ["#2c2a24", "#8a8168"], fin: "#5b5445", pattern: "none" },
      },
      {
        slug: "flussbarsch",
        nameDe: "Flussbarsch",
        nameEn: "European perch",
        scientificName: "Perca fluviatilis",
        descriptionDe:
          "Der Flussbarsch ist an seinen dunklen Querbinden und den leuchtend orangeroten Bauchflossen leicht zu erkennen. Er lebt gesellig und ist in fast jedem bayerischen Gewässer zu finden.",
        descriptionEn:
          "The European perch is easily recognised by its dark vertical bars and bright orange-red pelvic fins. It is a shoaling fish found in nearly every Bavarian water.",
        art: { shape: "perch", colors: ["#3d5232", "#c2c471"], fin: "#d4622f", pattern: "bars" },
      },
      {
        slug: "karpfen",
        nameDe: "Karpfen",
        nameEn: "Common carp",
        scientificName: "Cyprinus carpio",
        descriptionDe:
          "Der Karpfen prägt die fränkische und oberpfälzische Teichwirtschaft seit Jahrhunderten. Er ist an seinem hochrückigen Körper und den vier Barteln am Maul zu erkennen und wird sehr alt.",
        descriptionEn:
          "The carp has shaped Franconian and Upper Palatinate pond farming for centuries. It is recognised by its deep body and the four barbels around its mouth, and can live to a great age.",
        art: { shape: "carp", colors: ["#4a3a22", "#c9a25e"], fin: "#8a6b3c", pattern: "scales" },
      },
      {
        slug: "schleie",
        nameDe: "Schleie",
        nameEn: "Tench",
        scientificName: "Tinca tinca",
        descriptionDe:
          "Die Schleie liebt krautreiche, warme Stillgewässer mit weichem Grund. Ihre kleine, tief sitzende Schuppenhaut wirkt fast samtig, die Flossen sind auffällig abgerundet.",
        descriptionEn:
          "The tench favours warm, weedy still waters with a soft bottom. Its small, deeply embedded scales give an almost velvety appearance, and its fins are noticeably rounded.",
        art: { shape: "carp", colors: ["#2f3a1f", "#9aa86b"], fin: "#5f6b3a", pattern: "none" },
      },
      {
        slug: "aal",
        nameDe: "Aal",
        nameEn: "European eel",
        scientificName: "Anguilla anguilla",
        descriptionDe:
          "Der Aal ist nachtaktiv und wandert zum Laichen bis in die Sargassosee. Sein schlangenförmiger Körper ist von einer dicken Schleimschicht überzogen; Rücken-, Schwanz- und Afterflosse bilden einen durchgehenden Saum.",
        descriptionEn:
          "The eel is nocturnal and migrates as far as the Sargasso Sea to spawn. Its serpentine body is covered in a thick layer of mucus, and its dorsal, caudal and anal fins form one continuous fringe.",
        art: { shape: "eel", colors: ["#2b2f24", "#9c9a72"], fin: "#5a5c42", pattern: "none" },
      },
      {
        slug: "bachforelle",
        nameDe: "Bachforelle",
        nameEn: "Brown trout",
        scientificName: "Salmo trutta fario",
        descriptionDe:
          "Die Bachforelle ist der Leitfisch klarer, kühler bayerischer Bäche. Charakteristisch sind die rot umrandeten Tupfen auf den Flanken und die hohe Standorttreue.",
        descriptionEn:
          "The brown trout is the indicator species of clear, cool Bavarian streams. Its red spots with pale halos and its strong site fidelity are characteristic.",
        art: { shape: "trout", colors: ["#4a3b23", "#d8c489"], fin: "#a8813f", pattern: "redSpots" },
      },
      {
        slug: "regenbogenforelle",
        nameDe: "Regenbogenforelle",
        nameEn: "Rainbow trout",
        scientificName: "Oncorhynchus mykiss",
        descriptionDe:
          "Die aus Nordamerika stammende Regenbogenforelle wird in Bayern vielerorts besetzt. Das namensgebende rosa Längsband und die dicht gestreuten schwarzen Punkte machen sie unverwechselbar.",
        descriptionEn:
          "Originally from North America, the rainbow trout is widely stocked across Bavaria. The pink lateral band it is named for and its densely scattered black spots make it unmistakable.",
        art: { shape: "trout", colors: ["#3f4a55", "#d9dbe0"], fin: "#b06a80", pattern: "spots" },
      },
      {
        slug: "aesche",
        nameDe: "Äsche",
        nameEn: "Grayling",
        scientificName: "Thymallus thymallus",
        descriptionDe:
          "Die Äsche ist an ihrer großen, fahnenartigen Rückenflosse sofort zu erkennen. Sie steht in schnell fließenden, sauerstoffreichen Abschnitten und gilt als besonders anspruchsvoller Fang.",
        descriptionEn:
          "The grayling is instantly recognisable by its large, sail-like dorsal fin. It holds in fast, oxygen-rich water and is considered a particularly demanding catch.",
        art: { shape: "grayling", colors: ["#4b5566", "#cfd4dc"], fin: "#7d6b96", pattern: "spots" },
      },
      {
        slug: "huchen",
        nameDe: "Huchen",
        nameEn: "Danube salmon",
        scientificName: "Hucho hucho",
        descriptionDe:
          "Der Huchen ist der größte heimische Salmonide und lebt in den Donauzuflüssen, etwa in Isar, Inn und Salzach. Die Bestände sind streng geschützt und stark reguliert.",
        descriptionEn:
          "The Danube salmon is the largest native salmonid and lives in tributaries of the Danube such as the Isar, Inn and Salzach. Its stocks are strictly protected and tightly regulated.",
        art: { shape: "trout", colors: ["#5a3f30", "#d4a882"], fin: "#a4603f", pattern: "spots" },
      },
      {
        slug: "seeforelle",
        nameDe: "Seeforelle",
        nameEn: "Lake trout",
        scientificName: "Salmo trutta lacustris",
        descriptionDe:
          "Die Seeforelle wächst in den großen Voralpenseen wie Chiemsee, Walchensee und Ammersee heran und zieht zum Laichen in die Zuflüsse. Sie erreicht deutlich größere Maße als die Bachforelle.",
        descriptionEn:
          "The lake trout grows up in the large pre-alpine lakes such as the Chiemsee, Walchensee and Ammersee, and runs into their tributaries to spawn. It reaches considerably larger sizes than the brown trout.",
        art: { shape: "trout", colors: ["#41505c", "#d3d8d4"], fin: "#7f8b90", pattern: "spots" },
      },
      {
        slug: "saibling",
        nameDe: "Seesaibling",
        nameEn: "Arctic char",
        scientificName: "Salvelinus alpinus",
        descriptionDe:
          "Der Seesaibling steht in tiefen, kalten Alpenseen und ist ein Relikt der Eiszeit. Zur Laichzeit färbt sich der Bauch der Männchen leuchtend orangerot.",
        descriptionEn:
          "The Arctic char lives in deep, cold alpine lakes and is a relic of the ice age. At spawning time the males' bellies turn a vivid orange-red.",
        art: { shape: "trout", colors: ["#2f4756", "#e0a678"], fin: "#c9553f", pattern: "spots" },
      },
      {
        slug: "renke",
        nameDe: "Renke",
        nameEn: "Whitefish",
        scientificName: "Coregonus lavaretus",
        descriptionDe:
          "Die Renke – regional auch Reinanke oder Felchen genannt – ist der wirtschaftlich wichtigste Fisch der bayerischen Voralpenseen. Sie zieht in großen Schwärmen im Freiwasser umher.",
        descriptionEn:
          "The whitefish — known regionally as Reinanke or Felchen — is the economically most important fish of the Bavarian pre-alpine lakes. It roams open water in large shoals.",
        art: { shape: "whitefish", colors: ["#5b6a74", "#e6ebee"], fin: "#8e9aa2", pattern: "none" },
      },
      {
        slug: "barbe",
        nameDe: "Barbe",
        nameEn: "Barbel",
        scientificName: "Barbus barbus",
        descriptionDe:
          "Die Barbe lebt strömungsliebend am Grund von Flüssen wie Donau, Isar und Main. Ihr unterständiges Maul mit vier Barteln ist perfekt an die Nahrungssuche zwischen Kies angepasst.",
        descriptionEn:
          "The barbel is a current-loving bottom dweller in rivers such as the Danube, Isar and Main. Its underslung mouth with four barbels is perfectly suited to foraging among gravel.",
        art: { shape: "barbel", colors: ["#4c4526", "#c8b880"], fin: "#8d7c46", pattern: "none" },
      },
      {
        slug: "nase",
        nameDe: "Nase",
        nameEn: "Common nase",
        scientificName: "Chondrostoma nasus",
        descriptionDe:
          "Die Nase verdankt ihren Namen dem vorspringenden, nasenartigen Schnauzenfortsatz. Mit ihrer scharfkantigen Unterlippe schabt sie Algen von Steinen; sie unternimmt ausgeprägte Laichwanderungen.",
        descriptionEn:
          "The nase owes its name to the protruding, nose-like snout. It scrapes algae from stones with its sharp-edged lower lip and undertakes pronounced spawning migrations.",
        art: { shape: "cyprinid", colors: ["#4a5158", "#d5d8d2"], fin: "#b1553f", pattern: "none" },
      },
      {
        slug: "doebel",
        nameDe: "Döbel",
        nameEn: "Chub",
        scientificName: "Squalius cephalus",
        descriptionDe:
          "Der Döbel ist ein vorsichtiger Allesfresser und steht gern unter überhängenden Bäumen. Er ist an seinem breiten, stumpfen Kopf und den kräftig gerandeten Schuppen zu erkennen.",
        descriptionEn:
          "The chub is a cautious omnivore that likes to hold beneath overhanging trees. It is recognised by its broad, blunt head and its strongly outlined scales.",
        art: { shape: "cyprinid", colors: ["#4a4b3a", "#ccc9a8"], fin: "#96784a", pattern: "scales" },
      },
      {
        slug: "rapfen",
        nameDe: "Rapfen",
        nameEn: "Asp",
        scientificName: "Leuciscus aspius",
        descriptionDe:
          "Der Rapfen ist der einzige heimische Raubfisch unter den Karpfenartigen und jagt Kleinfische oft laut an der Oberfläche. Er bevorzugt strömende Abschnitte großer Flüsse.",
        descriptionEn:
          "The asp is the only predatory native cyprinid and often hunts small fish noisily at the surface. It prefers flowing stretches of large rivers.",
        art: { shape: "cyprinid", colors: ["#465059", "#dfe2e4"], fin: "#8b9298", pattern: "none" },
      },
      {
        slug: "rotauge",
        nameDe: "Rotauge",
        nameEn: "Roach",
        scientificName: "Rutilus rutilus",
        descriptionDe:
          "Das Rotauge ist einer der häufigsten Fische Bayerns und an der roten Iris sowie den rötlichen Bauchflossen zu erkennen. Es lebt in großen Schwärmen in nahezu allen Gewässertypen.",
        descriptionEn:
          "The roach is one of Bavaria's most common fish, recognisable by its red iris and reddish pelvic fins. It lives in large shoals in almost every type of water.",
        art: { shape: "cyprinid", colors: ["#4a5560", "#dde0e2"], fin: "#c4553f", pattern: "scales" },
      },
      {
        slug: "brachse",
        nameDe: "Brachse",
        nameEn: "Common bream",
        scientificName: "Abramis brama",
        descriptionDe:
          "Die Brachse hat einen stark hochrückigen, seitlich abgeflachten Körper und einen ausstülpbaren Rüssel. Sie gründelt in Schwärmen über weichem Grund und hinterlässt dabei typische Fraßtrichter.",
        descriptionEn:
          "The common bream has a strongly arched, laterally flattened body and a protrusible mouth. It feeds in shoals over soft bottoms, leaving behind characteristic feeding craters.",
        art: { shape: "bream", colors: ["#4c4632", "#cfc49a"], fin: "#6f6244", pattern: "none" },
      },
    ],
  },
];

/** Flat view of every seeded species, for scripts that do not care about regions. */
export const allSeedSpecies: SeedSpecies[] = seedRegions.flatMap((region) => region.species);
