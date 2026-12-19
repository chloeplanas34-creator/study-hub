// Pays du fond de carte (Natural Earth 110m via world-atlas, domaine public) : nom français, capitale, coordonnées de la capitale, continent.
// Format : identifiant numérique ISO (ou nom anglais si absent) | nom | capitale | latitude | longitude | continent | x
// « x » = pas de question « capitale » (territoire, capitale contestée ou à double siège) : on n'invente pas de réponse tranchée.
// Continents : E Europe, A Asie, F Afrique, N Amérique du Nord (avec Amérique centrale et Caraïbes), S Amérique du Sud, O Océanie.
export const CONTINENTS = { E: 'Europe', A: 'Asie', F: 'Afrique', N: 'Amérique du Nord', S: 'Amérique du Sud', O: 'Océanie' };
export const CONT_COLORS = { E: '#7c6bff', A: '#f2a65a', F: '#e8b84a', N: '#52c3a0', S: '#e87aa3', O: '#58b6e6', '': '#b8bfd0' };
const RAW = `242|Fidji|Suva|-18.1|178.4|O
834|Tanzanie|Dodoma|-6.2|35.7|F
732|Sahara occidental||27.1|-13.2|F|x
124|Canada|Ottawa|45.4|-75.7|N
840|États-Unis|Washington D.C.|38.9|-77.0|N
398|Kazakhstan|Astana|51.2|71.4|A
860|Ouzbékistan|Tachkent|41.3|69.2|A
598|Papouasie-Nouvelle-Guinée|Port Moresby|-9.5|147.2|O
360|Indonésie|Jakarta|-6.2|106.8|A
032|Argentine|Buenos Aires|-34.6|-58.4|S
152|Chili|Santiago|-33.4|-70.7|S
180|République démocratique du Congo|Kinshasa|-4.3|15.3|F
706|Somalie|Mogadiscio|2.0|45.3|F
404|Kenya|Nairobi|-1.3|36.8|F
729|Soudan|Khartoum|15.6|32.5|F
148|Tchad|N'Djamena|12.1|15.0|F
332|Haïti|Port-au-Prince|18.5|-72.3|N
214|République dominicaine|Saint-Domingue|18.5|-69.9|N
643|Russie|Moscou|55.8|37.6|E
044|Bahamas|Nassau|25.0|-77.4|N
238|Îles Malouines|Stanley|-51.7|-57.9|S|x
578|Norvège|Oslo|59.9|10.7|E
304|Groenland|Nuuk|64.2|-51.7|N|x
260|Terres australes françaises||-49.3|69.4||x
626|Timor oriental|Dili|-8.6|125.6|A
710|Afrique du Sud|Pretoria|-25.7|28.2|F|x
426|Lesotho|Maseru|-29.3|27.5|F
484|Mexique|Mexico|19.4|-99.1|N
858|Uruguay|Montevideo|-34.9|-56.2|S
076|Brésil|Brasilia|-15.8|-47.9|S
068|Bolivie|Sucre|-19.0|-65.3|S|x
604|Pérou|Lima|-12.0|-77.0|S
170|Colombie|Bogota|4.7|-74.1|S
591|Panama|Panama|9.0|-79.5|N
188|Costa Rica|San José|9.9|-84.1|N
558|Nicaragua|Managua|12.1|-86.3|N
340|Honduras|Tegucigalpa|14.1|-87.2|N
222|Salvador|San Salvador|13.7|-89.2|N
320|Guatemala|Guatemala|14.6|-90.5|N
084|Belize|Belmopan|17.3|-88.8|N
862|Venezuela|Caracas|10.5|-66.9|S
328|Guyana|Georgetown|6.8|-58.2|S
740|Suriname|Paramaribo|5.9|-55.2|S
250|France|Paris|48.9|2.35|E
218|Équateur|Quito|-0.2|-78.5|S
630|Porto Rico|San Juan|18.5|-66.1|N|x
388|Jamaïque|Kingston|18.0|-76.8|N
192|Cuba|La Havane|23.1|-82.4|N
716|Zimbabwe|Harare|-17.8|31.0|F
072|Botswana|Gaborone|-24.6|25.9|F
516|Namibie|Windhoek|-22.6|17.1|F
686|Sénégal|Dakar|14.7|-17.5|F
466|Mali|Bamako|12.6|-8.0|F
478|Mauritanie|Nouakchott|18.1|-16.0|F
204|Bénin|Porto-Novo|6.5|2.6|F|x
562|Niger|Niamey|13.5|2.1|F
566|Nigeria|Abuja|9.1|7.5|F
120|Cameroun|Yaoundé|3.9|11.5|F
768|Togo|Lomé|6.1|1.2|F
288|Ghana|Accra|5.6|-0.2|F
384|Côte d'Ivoire|Yamoussoukro|6.8|-5.3|F|x
324|Guinée|Conakry|9.5|-13.7|F
624|Guinée-Bissau|Bissau|11.9|-15.6|F
430|Liberia|Monrovia|6.3|-10.8|F
694|Sierra Leone|Freetown|8.5|-13.2|F
854|Burkina Faso|Ouagadougou|12.4|-1.5|F
140|République centrafricaine|Bangui|4.4|18.6|F
178|Congo|Brazzaville|-4.3|15.3|F
266|Gabon|Libreville|0.4|9.5|F
226|Guinée équatoriale|Malabo|3.75|8.8|F
894|Zambie|Lusaka|-15.4|28.3|F
454|Malawi|Lilongwe|-14.0|33.8|F
508|Mozambique|Maputo|-25.97|32.6|F
748|Eswatini|Mbabane|-26.3|31.1|F
024|Angola|Luanda|-8.8|13.2|F
108|Burundi|Gitega|-3.4|29.9|F|x
376|Israël|Jérusalem|31.8|35.2|A|x
422|Liban|Beyrouth|33.9|35.5|A
450|Madagascar|Antananarivo|-18.9|47.5|F
275|Palestine||31.9|35.2|A|x
270|Gambie|Banjul|13.5|-16.6|F
788|Tunisie|Tunis|36.8|10.2|F
012|Algérie|Alger|36.75|3.06|F
400|Jordanie|Amman|31.95|35.9|A
784|Émirats arabes unis|Abou Dabi|24.5|54.4|A
634|Qatar|Doha|25.3|51.5|A
414|Koweït|Koweït|29.4|48.0|A
368|Irak|Bagdad|33.3|44.4|A
512|Oman|Mascate|23.6|58.4|A
548|Vanuatu|Port-Vila|-17.7|168.3|O
116|Cambodge|Phnom Penh|11.6|104.9|A
764|Thaïlande|Bangkok|13.75|100.5|A
418|Laos|Vientiane|17.97|102.6|A
104|Birmanie (Myanmar)|Naypyidaw|19.8|96.1|A
704|Viêt Nam|Hanoï|21.0|105.85|A
408|Corée du Nord|Pyongyang|39.0|125.75|A
410|Corée du Sud|Séoul|37.6|127.0|A
496|Mongolie|Oulan-Bator|47.9|106.9|A
356|Inde|New Delhi|28.6|77.2|A
050|Bangladesh|Dacca|23.8|90.4|A
064|Bhoutan|Thimphou|27.5|89.6|A
524|Népal|Katmandou|27.7|85.3|A
586|Pakistan|Islamabad|33.7|73.1|A
004|Afghanistan|Kaboul|34.5|69.2|A
762|Tadjikistan|Douchanbé|38.6|68.8|A
417|Kirghizistan|Bichkek|42.9|74.6|A
795|Turkménistan|Achgabat|37.95|58.4|A
364|Iran|Téhéran|35.7|51.4|A
760|Syrie|Damas|33.5|36.3|A
051|Arménie|Erevan|40.2|44.5|A
752|Suède|Stockholm|59.3|18.1|E
112|Biélorussie|Minsk|53.9|27.6|E
804|Ukraine|Kiev (Kyïv)|50.45|30.5|E
616|Pologne|Varsovie|52.2|21.0|E
040|Autriche|Vienne|48.2|16.4|E
348|Hongrie|Budapest|47.5|19.0|E
498|Moldavie|Chișinău|47.0|28.9|E
642|Roumanie|Bucarest|44.4|26.1|E
440|Lituanie|Vilnius|54.7|25.3|E
428|Lettonie|Riga|56.95|24.1|E
233|Estonie|Tallinn|59.4|24.75|E
276|Allemagne|Berlin|52.5|13.4|E
100|Bulgarie|Sofia|42.7|23.3|E
300|Grèce|Athènes|38.0|23.7|E
792|Turquie|Ankara|39.9|32.9|A
008|Albanie|Tirana|41.3|19.8|E
191|Croatie|Zagreb|45.8|16.0|E
756|Suisse|Berne|46.95|7.45|E
442|Luxembourg|Luxembourg|49.6|6.13|E
056|Belgique|Bruxelles|50.85|4.35|E
528|Pays-Bas|Amsterdam|52.4|4.9|E|x
620|Portugal|Lisbonne|38.7|-9.1|E
724|Espagne|Madrid|40.4|-3.7|E
372|Irlande|Dublin|53.35|-6.26|E
540|Nouvelle-Calédonie|Nouméa|-22.3|166.4|O|x
090|Îles Salomon|Honiara|-9.4|160.0|O
554|Nouvelle-Zélande|Wellington|-41.3|174.8|O
036|Australie|Canberra|-35.3|149.1|O
144|Sri Lanka|Colombo|6.9|79.9|A|x
156|Chine|Pékin|39.9|116.4|A
158|Taïwan|Taipei|25.0|121.5|A|x
380|Italie|Rome|41.9|12.5|E
208|Danemark|Copenhague|55.7|12.6|E
826|Royaume-Uni|Londres|51.5|-0.13|E
352|Islande|Reykjavik|64.15|-21.9|E
031|Azerbaïdjan|Bakou|40.4|49.9|A
268|Géorgie|Tbilissi|41.7|44.8|A
608|Philippines|Manille|14.6|121.0|A
458|Malaisie|Kuala Lumpur|3.1|101.7|A
096|Brunei|Bandar Seri Begawan|4.9|114.9|A
705|Slovénie|Ljubljana|46.05|14.5|E
246|Finlande|Helsinki|60.2|24.9|E
703|Slovaquie|Bratislava|48.15|17.1|E
203|Tchéquie|Prague|50.1|14.4|E
232|Érythrée|Asmara|15.3|38.9|F
392|Japon|Tokyo|35.7|139.7|A
600|Paraguay|Asunción|-25.3|-57.6|S
887|Yémen|Sanaa|15.35|44.2|A
682|Arabie saoudite|Riyad|24.7|46.7|A
010|Antarctique||-82|0||x
N. Cyprus|Chypre du Nord||35.3|33.6|E|x
196|Chypre|Nicosie|35.2|33.4|E
504|Maroc|Rabat|34.0|-6.85|F
818|Égypte|Le Caire|30.0|31.2|F
434|Libye|Tripoli|32.9|13.2|F
231|Éthiopie|Addis-Abeba|9.0|38.75|F
262|Djibouti|Djibouti|11.6|43.1|F
Somaliland|Somaliland||9.55|44.05|F|x
800|Ouganda|Kampala|0.35|32.6|F
646|Rwanda|Kigali|-1.95|30.06|F
070|Bosnie-Herzégovine|Sarajevo|43.85|18.4|E
807|Macédoine du Nord|Skopje|42.0|21.4|E
688|Serbie|Belgrade|44.8|20.45|E
499|Monténégro|Podgorica|42.4|19.3|E
Kosovo|Kosovo|Pristina|42.7|21.2|E|x
780|Trinité-et-Tobago|Port-d'Espagne|10.65|-61.5|N
728|Soudan du Sud|Djouba|4.85|31.6|F`;

export const COUNTRIES = {}; // clé = id (ISO numérique) ou nom anglais du fond de carte
for (const line of RAW.split('\n')) {
  const [key, name, capital, lat, lon, cont, x] = line.split('|');
  COUNTRIES[key] = { key, name, capital, lat: +lat, lon: +lon, cont: cont || '', quiz: !x && !!capital };
}
