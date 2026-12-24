// Capitales : relevé du 24 décembre 2026. Seuls les pays pour lesquels la Banque mondiale et Wikidata donnent la même ville unique.
// Les cas à nuancer (plusieurs capitales, transfert en cours, désaccord des sources) sont absents : Aura y répond avec ses explications.
// Format : code du pays|nom|capitale
const LISTE = `AD|Andorre|Andorre-la-Vieille
AE|Émirats arabes unis|Abou Dabi
AF|Afghanistan|Kaboul
AG|Antigua-et-Barbuda|Saint John's
AL|Albanie|Tirana
AM|Arménie|Erevan
AO|Angola|Luanda
AR|Argentine|Buenos Aires
AT|Autriche|Vienne
AU|Australie|Canberra
AZ|Azerbaïdjan|Bakou
BA|Bosnie-Herzégovine|Sarajevo
BB|Barbade|Bridgetown
BD|Bangladesh|Dacca
BE|Belgique|Bruxelles
BF|Burkina Faso|Ouagadougou
BG|Bulgarie|Sofia
BH|Bahreïn|Manama
BN|Brunei|Bandar Seri Begawan
BR|Brésil|Brasilia
BS|Bahamas|Nassau
BT|Bhoutan|Thimphou
BW|Botswana|Gaborone
BY|Biélorussie|Minsk
BZ|Belize|Belmopan
CA|Canada|Ottawa
CD|République démocratique du Congo|Kinshasa
CF|République centrafricaine|Bangui
CG|République du Congo|Brazzaville
CH|Suisse|Berne
CI|Côte d'Ivoire|Yamoussoukro
CL|Chili|Santiago
CM|Cameroun|Yaoundé
CN|Chine|Pékin
CO|Colombie|Bogota
CR|Costa Rica|San José
CU|Cuba|La Havane
CV|Cap-Vert|Praia
CY|Chypre|Nicosie
CZ|Tchéquie|Prague
DE|Allemagne|Berlin
DJ|Djibouti|Djibouti
DM|Dominique|Roseau
DO|République dominicaine|Saint-Domingue
DZ|Algérie|Alger
EC|Équateur|Quito
EE|Estonie|Tallinn
EG|Égypte|Le Caire
ER|Érythrée|Asmara
ES|Espagne|Madrid
ET|Éthiopie|Addis-Abeba
FI|Finlande|Helsinki
FJ|Fidji|Suva
FM|États fédérés de Micronésie|Palikir
FR|France|Paris
GA|Gabon|Libreville
GB|Royaume-Uni|Londres
GD|Grenade|Saint-Georges
GE|Géorgie|Tbilissi
GH|Ghana|Accra
GM|Gambie|Banjul
GR|Grèce|Athènes
GT|Guatemala|Guatemala
GW|Guinée-Bissau|Bissau
GY|Guyana|Georgetown
HN|Honduras|Tegucigalpa
HR|Croatie|Zagreb
HT|Haïti|Port-au-Prince
HU|Hongrie|Budapest
IE|Irlande|Dublin
IN|Inde|New Delhi
IQ|Irak|Bagdad
IR|Iran|Téhéran
IS|Islande|Reykjavik
IT|Italie|Rome
JM|Jamaïque|Kingston
JO|Jordanie|Amman
JP|Japon|Tokyo
KE|Kenya|Nairobi
KG|Kirghizistan|Bichkek
KH|Cambodge|Phnom Penh
KM|Comores|Moroni
KN|Saint-Christophe-et-Niévès|Basseterre
KP|Corée du Nord|Pyongyang
KR|Corée du Sud|Séoul
KW|Koweït|Koweït
KZ|Kazakhstan|Astana
LA|Laos|Vientiane
LB|Liban|Beyrouth
LC|Sainte-Lucie|Castries
LI|Liechtenstein|Vaduz
LR|Liberia|Monrovia
LS|Lesotho|Maseru
LT|Lituanie|Vilnius
LU|Luxembourg|Luxembourg
LV|Lettonie|Riga
LY|Libye|Tripoli
MA|Maroc|Rabat
MC|Monaco|Monaco
MD|Moldavie|Chișinău
ME|Monténégro|Podgorica
MG|Madagascar|Antananarivo
MH|Îles Marshall|Majuro
MK|Macédoine du Nord|Skopje
ML|Mali|Bamako
MM|Birmanie|Naypyidaw
MN|Mongolie|Oulan-Bator
MR|Mauritanie|Nouakchott
MT|Malte|La Valette
MU|Maurice|Port-Louis
MV|Maldives|Malé
MW|Malawi|Lilongwe
MX|Mexique|Mexico
MZ|Mozambique|Maputo
NA|Namibie|Windhoek
NE|Niger|Niamey
NG|Nigeria|Abuja
NI|Nicaragua|Managua
NL|Pays-Bas|Amsterdam
NP|Népal|Katmandou
NR|Nauru|Yaren
NZ|Nouvelle-Zélande|Wellington
OM|Oman|Mascate
PA|Panama|Panama
PE|Pérou|Lima
PG|Papouasie-Nouvelle-Guinée|Port Moresby
PH|Philippines|Manille
PK|Pakistan|Islamabad
PL|Pologne|Varsovie
PT|Portugal|Lisbonne
PY|Paraguay|Asuncion
QA|Qatar|Doha
RO|Roumanie|Bucarest
RS|Serbie|Belgrade
RU|Russie|Moscou
RW|Rwanda|Kigali
SA|Arabie saoudite|Riyad
SB|Îles Salomon|Honiara
SC|Seychelles|Victoria
SD|Soudan|Khartoum
SE|Suède|Stockholm
SG|Singapour|Singapour
SI|Slovénie|Ljubljana
SK|Slovaquie|Bratislava
SL|Sierra Leone|Freetown
SM|Saint-Marin|Saint-Marin
SN|Sénégal|Dakar
SO|Somalie|Mogadiscio
SR|Suriname|Paramaribo
SS|Soudan du Sud|Djouba
ST|Sao Tomé-et-Principe|São Tomé
SV|Salvador|San Salvador
SY|Syrie|Damas
TD|Tchad|N'Djaména
TG|Togo|Lomé
TH|Thaïlande|Bangkok
TJ|Tadjikistan|Douchanbé
TL|Timor oriental|Dili
TM|Turkménistan|Achgabat
TN|Tunisie|Tunis
TO|Tonga|Nuku'alofa
TR|Turquie|Ankara
TT|Trinité-et-Tobago|Port-d'Espagne
UA|Ukraine|Kiev
UG|Ouganda|Kampala
US|États-Unis|Washington
UY|Uruguay|Montevideo
UZ|Ouzbékistan|Tachkent
VC|Saint-Vincent-et-les-Grenadines|Kingstown
VE|Venezuela|Caracas
VN|Vietnam|Hanoï
VU|Vanuatu|Port-Vila
WS|Samoa|Apia
ZM|Zambie|Lusaka
ZW|Zimbabwe|Harare`;

const simple = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const PAYS = new Map(LISTE.split("\n").map((l) => { const [code, nom, ville] = l.split("|"); return [simple(nom), { code, nom, ville }] as const; }));
for (const [autre, nom] of [["usa", "etats unis"], ["etats unis d amerique", "etats unis"], ["rdc", "republique democratique du congo"], ["congo brazzaville", "republique du congo"], ["congo kinshasa", "republique democratique du congo"], ["republique tcheque", "tchequie"], ["centrafrique", "republique centrafricaine"], ["myanmar", "birmanie"]]) { const p = PAYS.get(nom); if (p) PAYS.set(autre, p); }

const DEMANDE = /^\W*(?:(?:bonjour|bonsoir|salut|aura)\W+)*(?:(?:quelle est|quel est|c['’]est quoi|donne[- ]moi|dis[- ]moi)\s+)?(?:la\s+)?capitale\s+(du |de la |de l['’]\s?|des |de |d['’]\s?)?(.+?)(?:\s+(?:svp|stp|s['’]il (?:te|vous) pla[iî]t))?\W*$/iu;
/** « Quelle est la capitale du Ghana ? » : réponse exacte et sourcée, sans IA. Null si le pays n'est pas dans la liste sûre. */
export function capitale(message: string): { texte: string; titre: string; url: string } | null {
  const m = DEMANDE.exec(message), p = m && PAYS.get(simple(m[2]));
  if (!p) return null;
  const url = `https://api.worldbank.org/v2/fr/country/${p.code}`;
  return { texte: `${m[1] ? `La capitale ${m[1].toLowerCase()}${p.nom}` : `${p.nom} : la capitale`} est **${p.ville}** [1].\n\nSouhaitez-vous une courte présentation du pays : sa langue, sa monnaie, sa géographie ?`, titre: `${p.nom} : fiche pays`, url };
}
