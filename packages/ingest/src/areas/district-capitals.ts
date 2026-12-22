// The capital town of each district (MMDA), keyed by the district's Wikidata id,
// which is how boundaries.ts matches districts across imports.
//
// Built 2026-12-22 from three sources and kept where they agree: Wikidata
// (P36, CC0), Wikipedia's "Districts of Ghana" (citing ghanadistricts.gov.gh)
// and GhanaAPI's regions.json (MIT). 259 of 261 are backed by at least two
// sources; Adansi South and South Dayi come from Wikipedia alone. Where sources
// spelled a town differently, the majority spelling is used.
export const DISTRICT_CAPITALS: Readonly<Record<string, string>> = {
  Q105200499: 'Lartebiokorshie', // Ablekuma Central Municipal District
  Q55566711: 'Darkuman', // Ablekuma North Municipal District
  Q55566755: 'Dansoman', // Ablekuma West Municipal District
  Q106537629: 'Kukurantumi', // Abuakwa North Municipal District
  Q106537632: 'Kibi', // Abuakwa South Municipal District
  Q746494: 'Abura-Dunkwa', // Abura/Asebu/Kwamankese District
  Q284556: 'Accra', // Accra Metropolitan District
  Q97671500: 'Achiase', // Achiase District
  Q48797786: 'Ada Foah', // Ada East District
  Q48797790: 'Sege', // Ada West District
  Q15045825: 'Adaklu Waya', // Adaklu District
  Q106039316: 'Adansi Asokwa', // Adansi Asokwa District
  Q352288: 'Fomena', // Adansi North District
  Q352285: 'New Edubiase', // Adansi South District
  Q4682311: 'Adenta', // Adenta Municipal District
  Q25112647: 'Ve Golokwati', // Afadzato South District
  Q106223237: 'Boamang', // Afigya-Kwabre North District
  Q106237909: 'Kodie', // Afigya-Kwabre South District
  Q4693336: 'Nsaba', // Agona East District
  Q4693340: 'Agona Swedru', // Agona West Municipal District
  Q55587520: 'Kpetoe', // Agotime Ziope District
  Q399850: 'Tepa', // Ahafo-Ano North Municipal District
  Q106310828: 'Adugyama', // Ahafo-Ano South East District
  Q106310830: 'Mankranso', // Ahafo-Ano South West District
  Q399949: 'Agona Ahanta', // Ahanta West Municipal District
  Q413352: 'Ajumako', // Ajumako/Enyan/Essiam District
  Q16733333: 'Ave-Dakpa', // Akatsi North District
  Q16250309: 'Akatsi', // Akatsi South District
  Q106199968: 'Akrofuom', // Akrofuom District
  Q176435: 'Akropong', // Akuapim North Municipal District
  Q423691: 'Aburi', // Akuapim South District
  Q4702042: 'Ofoase', // Akyemansa District
  Q454450: 'Jacobu', // Amansie Central District
  Q106039511: 'Manso Adubia', // Amansie South District
  Q425533: 'Manso Nkwanta', // Amansie West District
  Q55593468: 'Manso Amenfi', // Amenfi Central District
  Q765209: 'Asankragua', // Amenfi West Municipal District
  Q97610230: 'Anloga', // Anloga District
  Q105985843: 'Enchi', // Aowin Municipal District
  Q55550179: 'Konongo', // Asante-Akim Central Municipal District
  Q720960: 'Agogo', // Asante-Akim North District
  Q720966: 'Juaso', // Asante-Akim South Municipal District
  Q106468552: 'Manso', // Asene Manso Akroso District
  Q4804540: 'Ashaiman', // Ashaiman Municipal District
  Q730291: 'Breman Asikuma', // Asikuma/Odoben/Brakwa District
  Q55550865: 'Asokore Mampong', // Asokore-Mampong Municipal District
  Q105972580: 'Asokwa', // Asokwa Municipal District
  Q107548600: 'Assin Foso', // Assin Central Municipal District
  Q303060: 'Assin Bereku', // Assin North District
  Q741978: 'Nsuaem Kyekyewere', // Assin South District
  Q752417: 'Goaso', // Asunafo North Municipal District
  Q752420: 'Kukuom', // Asunafo South District
  Q476705: 'Atimpoku', // Asuogyaman District
  Q55555112: 'Kenyasi', // Asutifi North District
  Q55555134: 'Hwidiem', // Asutifi South District
  Q117446: 'Atebubu', // Atebubu-Amantin Municipal District
  Q61439251: 'Anyinam', // Atiwa East District
  Q65121868: 'Kwabeng', // Atiwa West District
  Q16733360: 'Twedie', // Atwima-Kwanwoma District
  Q758282: 'Nyinahin', // Atwima-Mponua District
  Q2646829: 'Nkawie', // Atwima-Nwabiagya Municipal District
  Q106039418: 'Barekese', // Atwima-Nwabiagya North District
  Q55604571: 'Kasoa', // Awutu Senya East Municipal District
  Q55557055: 'Awutu Breku', // Awutu Senya West District
  Q104833806: 'Kokomlemle', // Ayawaso Central Municipal District
  Q55566994: 'Nima', // Ayawaso East Municipal District
  Q55567014: 'Accra New Town', // Ayawaso North Municipal District
  Q55567033: 'Dzorwulu', // Ayawaso West Municipal District
  Q55560977: 'Coaltar', // Ayensuano District
  Q20312309: 'Banda Ahenkro', // Banda District
  Q477813: 'Bawku', // Bawku Municipal District
  Q812034: 'Zebilla', // Bawku West District
  Q454460: 'Bekwai', // Bekwai Municipal District
  Q55555195: 'Berekum', // Berekum East Municipal District
  Q104822488: 'Jinijini', // Berekum West District
  Q16841443: 'Sefwi Adabokrom', // Bia East District
  Q17155822: 'Essam-Debiso', // Bia West District
  Q2900789: 'Nkonya Ahenkro', // Biakoye District
  Q856281: 'Bibiani', // Bibiani Anhwiaso Bekwai Municipal District
  Q24698088: 'Binduri', // Binduri District
  Q4916335: 'Akim Oda', // Birim Central Municipal District
  Q865426: 'New Abirem', // Birim North District
  Q749692: 'Akim Swedru', // Birim South District
  Q55589892: 'Sefwi Bodi', // Bodi District
  Q820344: 'Bole', // Bole District
  Q84213383: 'Zuarungu', // Bolgatanga East District
  Q891338: 'Bolgatanga', // Bolgatanga Municipal District
  Q749703: 'Bongo', // Bongo District
  Q16255262: 'Asiwa', // Bosome Freho District
  Q688682: 'Kuntanase', // Bosomtwe District
  Q1003075: 'Sandema', // Builsa North District
  Q55570418: 'Fumbisi', // Builsa South District
  Q107070882: 'Bunkpurugu', // Bunkpurugu-Nakpanduri District
  Q922863: 'Cape Coast', // Cape Coast Metropolitan District
  Q225577: 'Buipe', // Central Gonja District
  Q55587691: 'Adidome', // Central Tongu District
  Q5091888: 'Chereponi', // Chereponi District
  Q55608830: 'Issa', // Daffiama Bussie Issa District
  Q55561076: 'Akwatia', // Denkyembour District
  Q692883: 'Dormaa Ahenkro', // Dormaa Central Municipal District
  Q5298060: 'Wamfie', // Dormaa East District
  Q55555259: 'Nkrankwanta', // Dormaa West District
  Q825097: 'Salaga', // East Gonja Municipal District
  Q824725: 'Nalerigu', // East Mamprusi Municipal District
  Q105972298: 'Kwesimintsim', // Effia Kwesimintsim Municipal District
  Q5347533: 'Winneba', // Effutu Municipal District
  Q106152978: 'Ejisu', // Ejisu Municipal District
  Q688667: 'Ejura', // Ejura/Sekyedumase Municipal District
  Q48806506: 'Esakyir', // Ekumfi District
  Q3374315: 'Nkroful', // Ellembelle District
  Q106537618: 'Begoro', // Fanteakwa North District
  Q106537603: 'Osino', // Fanteakwa South District
  Q16733530: 'Sowutuom', // Ga Central Municipal District
  Q2553691: 'Abokobi', // Ga East Municipal District
  Q65121877: 'Amomole', // Ga North Municipal District
  Q5515198: 'Ngleshie Amanfro', // Ga South Municipal District
  Q2553740: 'Amasaman', // Ga West Municipal District
  Q87181327: 'Garu', // Garu District
  Q105846567: 'Afransi', // Gomoa Central District
  Q5581221: 'Potsin', // Gomoa East District
  Q5581222: 'Apam', // Gomoa West District
  Q111387696: 'Likpe-Mate', // Guan District
  Q3121018: 'Gushegu', // Gushegu Municipal District
  Q3138855: 'Ho', // Ho Municipal District
  Q55587716: 'Dzolokpuita', // Ho West District
  Q2314574: 'Hohoe', // Hohoe Municipal District
  Q1504034: 'Sampa', // Jaman North District
  Q1504079: 'Drobo', // Jaman South Municipal District
  Q1432676: 'Jasikan', // Jasikan District
  Q6202991: 'Jirapa', // Jirapa Municipal District
  Q1702699: 'Half Assini', // Jomoro Municipal District
  Q106152980: 'Juaben', // Juaben Municipal District
  Q683109: 'Juaboso', // Juaboso District
  Q3191794: 'Kadjebi', // Kadjebi District
  Q3192911: 'Karaga', // Karaga District
  Q6374727: 'Navrongo', // Kassena-Nankana Municipal District
  Q6374728: 'Paga', // Kassena-Nankana West District
  Q1432726: 'Keta', // Keta Municipal District
  Q16733714: 'Dzodze', // Ketu North Municipal District
  Q16733720: 'Denu', // Ketu South Municipal District
  Q1665763: 'Kintampo', // Kintampo North Municipal District
  Q1504020: 'Jema', // Kintampo South District
  Q1502262: 'Elmina', // Komenda/Edina/Eguafo/Abirem Municipal District
  Q106638846: 'Osu', // Korle-Klottey Municipal District
  Q6435710: 'Kpandai', // Kpandai District
  Q2405656: 'Kpando', // Kpando Municipal District
  Q48810279: 'Kpone', // Kpone-Katamanso Municipal District
  Q3199542: 'Dambai', // Krachi East District
  Q55589875: 'Chinderi', // Krachi Nchumuru District
  Q3199541: 'Kete Krachi', // Krachi West District
  Q65121880: 'Nungua', // Krowor Municipal District
  Q740294: 'Kumasi', // Kumasi Metropolitan District
  Q20855070: 'Kumbungu', // Kumbungu District
  Q104882664: 'Mamponteng', // Kwabre East Municipal District
  Q105972577: 'Kwadaso', // Kwadaso Municipal District
  Q3200793: 'Kade', // Kwaebibirem Municipal District
  Q6449970: 'Donkorkrom', // Kwahu Afram Plains North District
  Q55565966: 'Tease', // Kwahu Afram Plains South District
  Q6449969: 'Abetifi', // Kwahu East District
  Q1433167: 'Mpraeso', // Kwahu South District
  Q1432752: 'Nkawkaw', // Kwahu West Municipal District
  Q48796194: 'La', // La-Dade-Kotopon Municipal District
  Q48810315: 'Madina', // La-Nkwantanang-Madina Municipal District
  Q6481624: 'Lambussie', // Lambussie Karni District
  Q1506347: 'Lawra', // Lawra Municipal District
  Q105163439: 'Teshie', // Ledzokuku Municipal District
  Q6693593: 'Krobo Odumase', // Lower Manya Krobo Municipal District
  Q1785381: 'Mampong', // Mampong Municipal District
  Q24698175: 'Yagaba', // Mamprugu Moagduri District
  Q688693: 'Saltpond', // Mfantsiman Municipal District
  Q25112643: 'Sang', // Mion District
  Q55593231: 'Mpohor', // Mpohor District
  Q55624529: 'Nangodi', // Nabdam District
  Q1315544: 'Nadowli', // Nadowli-Kaleo District
  Q55579382: 'Nandom', // Nandom Municipal District
  Q65121881: 'Nanton', // Nanton District
  Q3335812: 'Bimbilla', // Nanumba North Municipal District
  Q1112502: 'Wulensi', // Nanumba South District
  Q3338893: 'Effiduase', // New Juaben North Municipal District
  Q105063217: 'Koforidua', // New Juaben South Municipal District
  Q48810296: 'Prampram', // Ningo-Prampram District
  Q3342359: 'Busunya', // Nkoranza North District
  Q7042619: 'Nkoranza', // Nkoranza South Municipal District
  Q3342368: 'Kpassa', // Nkwanta North District
  Q977886: 'Nkwanta', // Nkwanta South District
  Q55589879: 'Anfoega', // North Dayi District
  Q105555666: 'Kpalbe', // North East Gonja District
  Q55570015: 'Daboya', // North Gonja District
  Q3531554: 'Battor Dugame', // North Tongu District
  Q55566367: 'Nsawam', // Nsawam Adoagyire Municipal District
  Q991487: 'Axim', // Nzema East Municipal District
  Q106039319: 'Tutuka', // Obuasi East Municipal District
  Q674826: 'Obuasi', // Obuasi Municipal District
  Q427664: 'Offinso', // Offinso Municipal District
  Q16733969: 'Akomadan', // Offinso North District
  Q105972588: 'Oforikrom', // Oforikrom Municipal District
  Q106638847: 'Tesano', // Okaikwei North Municipal District
  Q106554911: 'Adukrom', // Okere District
  Q105972602: 'Old Tafo', // Old Tafo Municipal District
  Q7241765: 'Prestea', // Prestea-Huni Valley Municipal District
  Q105081992: 'Yeji', // Pru East District
  Q105063588: 'Prang', // Pru West District
  Q55570782: 'Pusiga', // Pusiga District
  Q3460648: 'Saboba', // Saboba District
  Q25112635: 'Sagnarigu', // Sagnarigu Municipal District
  Q105473441: 'Savelugu', // Savelugu Municipal District
  Q3474659: 'Sawla', // Sawla-Tuna-Kalba District
  Q24698107: 'Sefwi Akontombra', // Sefwi Akontombra District
  Q2265854: 'Sefwi Wiawso', // Sefwi-Wiawso Municipal District
  Q7447324: 'Sekondi-Takoradi', // Sekondi Takoradi Metropolitan District
  Q16734084: 'Drobonso', // Sekyere Afram Plains District
  Q16734088: 'Nsuta', // Sekyere Central District
  Q745202: 'Effiduase', // Sekyere East District
  Q55554657: 'Kumawu', // Sekyere Kumawu District
  Q383274: 'Agona', // Sekyere South District
  Q55555336: 'Kajaji', // Sene East District
  Q55555352: 'Kwame Danso', // Sene West District
  Q2304316: 'Dodowa', // Shai-Osudoku District
  Q7487377: 'Shama', // Shama District
  Q1508154: 'Tumu', // Sissala East Municipal District
  Q1509144: 'Gwollu', // Sissala West District
  Q3019338: 'Kpeve', // South Dayi District
  Q1433337: 'Sogakope', // South Tongu District
  Q55593456: 'Dadieso', // Suaman District
  Q105972575: 'Suame', // Suame Municipal District
  Q105063214: 'Suhum, Ghana', // Suhum Municipal District
  Q1786388: 'Sunyani', // Sunyani Municipal District
  Q7641761: 'Odumase', // Sunyani West District
  Q695048: 'Nsawkaw', // Tain District
  Q87182279: 'Tongo', // Talensi District
  Q240319: 'Tamale', // Tamale Metropolitan District
  Q373327: 'Duayaw Nkwanta', // Tano North Municipal District
  Q960302: 'Bechem', // Tano South Municipal District
  Q7686296: 'Tarkwa', // Tarkwa-Nsuaem Municipal District
  Q20855211: 'Tatale', // Tatale Sangule District
  Q957996: 'Techiman', // Techiman Municipal District
  Q20855212: 'Tuobodom', // Techiman North District
  Q2723511: 'Tema', // Tema Metropolitan District
  Q55568451: 'Tema Community 18', // Tema West Municipal District
  Q84320714: 'Tempane', // Tempane District
  Q20855220: 'Tolon', // Tolon District
  Q55560849: 'Twifo Praso', // Twifo Atti Morkwa District
  Q204173: 'Hemang', // Twifo/Hemang/Lower Denkyira District
  Q7898605: 'Dunkwa-on-Offin', // Upper Denkyira East Municipal District
  Q15045670: 'Diaso', // Upper Denkyira West District
  Q7898774: 'Asesewa', // Upper Manya Krobo District
  Q55566598: 'Adeiso', // Upper West Akim District
  Q920615: 'Funsi', // Wa East District
  Q772550: 'Wa', // Wa Municipal District
  Q1509306: 'Wechiau', // Wa West District
  Q2550228: 'Wassa-Akropong', // Wassa Amenfi East Municipal District
  Q1426189: 'Daboase', // Wassa East District
  Q106817704: 'Weija', // Weija-Gbawe Municipal District
  Q1504094: 'Wenchi', // Wenchi Municipal District
  Q1432741: 'Asamankese', // West Akim Municipal District
  Q3110546: 'Damongo', // West Gonja Municipal District
  Q3285080: 'Walewale', // West Mamprusi Municipal District
  Q972185: 'Yendi', // Yendi Municipal District
  Q3572285: 'Somanya', // Yilo-Krobo Municipal District
  Q107070876: 'Yunyoo', // Yunyoo-Nasuan District
  Q20855259: 'Zabzugu', // Zabzugu District
};
