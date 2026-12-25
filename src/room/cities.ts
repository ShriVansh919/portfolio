/** Places the globe knows, and a search that forgives spelling. */
export interface City {
  name: string;
  land: string;
  lon: number;
  lat: number;
  codes: string[];
}
// Name, country, longitude, latitude, airport codes and other names.
const RAW = `Kanpur,India,80.35,26.45,KNU,Cawnpore
Delhi,India,77.10,28.56,DEL,New Delhi
Mumbai,India,72.87,19.09,BOM,Bombay
Bengaluru,India,77.71,13.20,BLR,Bangalore
Chennai,India,80.17,12.99,MAA,Madras
Kolkata,India,88.45,22.65,CCU,Calcutta
Hyderabad,India,78.43,17.24,HYD
Pune,India,73.92,18.58,PNQ,Poona
Ahmedabad,India,72.63,23.07,AMD
Jaipur,India,75.81,26.82,JAI
Lucknow,India,80.88,26.76,LKO
Goa,India,73.83,15.38,GOI,GOX
Kochi,India,76.39,10.15,COK,Cochin
Varanasi,India,82.86,25.45,VNS,Banaras
Srinagar,India,74.77,33.99,SXR
Leh,India,77.55,34.14,IXL,Ladakh
Guwahati,India,91.59,26.11,GAU
Port Blair,India,92.73,11.64,IXZ,Andaman
Kathmandu,Nepal,85.36,27.70,KTM
Colombo,Sri Lanka,79.88,7.18,CMB
Dhaka,Bangladesh,90.40,23.84,DAC
Thimphu,Bhutan,89.42,27.40,PBH,Paro
Malé,Maldives,73.53,4.19,MLE,Maldives
Dubai,UAE,55.36,25.25,DXB,DWC
Abu Dhabi,UAE,54.65,24.43,AUH
Doha,Qatar,51.61,25.27,DOH
Riyadh,Saudi Arabia,46.70,24.96,RUH
Istanbul,Türkiye,28.75,41.28,IST,SAW
Tel Aviv,Israel,34.89,32.01,TLV
Cairo,Egypt,31.41,30.12,CAI
Nairobi,Kenya,36.93,-1.32,NBO
Addis Ababa,Ethiopia,38.80,8.98,ADD
Lagos,Nigeria,3.32,6.58,LOS
Accra,Ghana,-0.17,5.61,ACC
Cape Town,South Africa,18.60,-33.97,CPT
Johannesburg,South Africa,28.25,-26.14,JNB
Casablanca,Morocco,-7.59,33.37,CMN
Mauritius,Mauritius,57.68,-20.43,MRU
London,United Kingdom,-0.45,51.47,LHR,LGW,STN
Edinburgh,United Kingdom,-3.37,55.95,EDI
Dublin,Ireland,-6.27,53.42,DUB
Paris,France,2.55,49.01,CDG,ORY
Amsterdam,Netherlands,4.76,52.31,AMS
Brussels,Belgium,4.48,50.90,BRU
Berlin,Germany,13.50,52.36,BER
Munich,Germany,11.79,48.35,MUC,München
Frankfurt,Germany,8.57,50.03,FRA
Zurich,Switzerland,8.55,47.46,ZRH,Zürich
Vienna,Austria,16.57,48.11,VIE,Wien
Prague,Czechia,14.26,50.10,PRG,Praha
Budapest,Hungary,19.26,47.44,BUD
Warsaw,Poland,20.97,52.17,WAW
Rome,Italy,12.25,41.80,FCO,Roma
Milan,Italy,8.72,45.63,MXP
Venice,Italy,12.35,45.51,VCE
Athens,Greece,23.94,37.94,ATH
Barcelona,Spain,2.08,41.30,BCN
Madrid,Spain,-3.57,40.47,MAD
Lisbon,Portugal,-9.13,38.77,LIS,Lisboa
Copenhagen,Denmark,12.65,55.62,CPH
Stockholm,Sweden,17.93,59.65,ARN
Oslo,Norway,11.10,60.19,OSL
Helsinki,Finland,24.96,60.32,HEL
Tallinn,Estonia,24.83,59.41,TLL
Reykjavik,Iceland,-22.61,63.99,KEF
Moscow,Russia,37.41,55.97,SVO
New York,United States,-73.78,40.64,JFK,EWR,LGA,NYC
Boston,United States,-71.01,42.36,BOS
Washington,United States,-77.46,38.95,IAD,DCA
Chicago,United States,-87.90,41.98,ORD
Miami,United States,-80.29,25.79,MIA
Austin,United States,-97.67,30.19,AUS
Denver,United States,-104.67,39.86,DEN
Seattle,United States,-122.31,47.45,SEA
San Francisco,United States,-122.38,37.62,SFO,SF
Los Angeles,United States,-118.41,33.94,LAX,LA
Las Vegas,United States,-115.15,36.08,LAS
Honolulu,United States,-157.92,21.32,HNL,Hawaii
Toronto,Canada,-79.63,43.68,YYZ
Vancouver,Canada,-123.18,49.19,YVR
Montreal,Canada,-73.74,45.47,YUL
Mexico City,Mexico,-99.07,19.44,MEX
Havana,Cuba,-82.41,22.99,HAV
Bogotá,Colombia,-74.15,4.70,BOG
Lima,Peru,-77.11,-12.02,LIM
Santiago,Chile,-70.79,-33.39,SCL
Buenos Aires,Argentina,-58.54,-34.82,EZE
Rio de Janeiro,Brazil,-43.25,-22.81,GIG,Rio
São Paulo,Brazil,-46.47,-23.43,GRU
Tokyo,Japan,140.39,35.77,NRT,HND
Osaka,Japan,135.24,34.43,KIX
Kyoto,Japan,135.76,35.01,UKY
Seoul,South Korea,126.45,37.46,ICN,GMP
Beijing,China,116.60,40.08,PEK,Peking
Shanghai,China,121.81,31.14,PVG
Hong Kong,China,113.92,22.31,HKG
Taipei,Taiwan,121.23,25.08,TPE
Manila,Philippines,121.02,14.51,MNL
Hanoi,Vietnam,105.81,21.22,HAN
Ho Chi Minh City,Vietnam,106.66,10.82,SGN,Saigon
Bangkok,Thailand,100.75,13.69,BKK,DMK
Phuket,Thailand,98.31,8.11,HKT
Kuala Lumpur,Malaysia,101.70,2.75,KUL
Singapore,Singapore,103.99,1.36,SIN
Jakarta,Indonesia,106.66,-6.13,CGK
Bali,Indonesia,115.17,-8.75,DPS,Denpasar
Tashkent,Uzbekistan,69.28,41.26,TAS
Almaty,Kazakhstan,77.04,43.35,ALA
Baku,Azerbaijan,50.05,40.47,GYD
Tbilisi,Georgia,44.95,41.67,TBS
Perth,Australia,115.97,-31.94,PER
Melbourne,Australia,144.84,-37.67,MEL
Sydney,Australia,151.18,-33.95,SYD
Brisbane,Australia,153.12,-27.38,BNE
Auckland,New Zealand,174.79,-37.01,AKL
Queenstown,New Zealand,168.74,-45.02,ZQN
Nadi,Fiji,177.44,-17.76,NAN,Fiji`;
export const cities: City[] = RAW.split('\n').map((l) => {
  const [name, land, lon, lat, ...codes] = l.split(',');
  return { name: name!, land: land!, lon: +lon!, lat: +lat!, codes };
});
export const HOME = cities[0]!;

const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
/** How many slips of the finger turn one word into another. A swap counts as one. */
export function slips(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i && j ? 0 : i + j)));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + same);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
    }
  return d[a.length]![b.length]!;
}
/** Best matches first: airport code, then the start of a name, then near misses. */
export function find(text: string, most = 4): City[] {
  const q = plain(text);
  if (!q) return [];
  return cities
    .map((c) => {
      let score = 99;
      [c.name, ...c.codes].forEach((raw, i) => {
        const n = plain(raw),
          code = i > 0 && raw === raw.toUpperCase() && raw.length < 4;
        if (n === q) score = Math.min(score, code ? 0 : 0.5);
        else if (!code && q.length > 1 && n.startsWith(q)) score = Math.min(score, 1 + n.length / 100);
        else if (!code && q.length > 3) {
          const s = Math.min(slips(q, n), n.length > q.length ? slips(q, n.slice(0, q.length)) + 0.4 : 9);
          if (s <= (q.length > 6 ? 2.4 : 1.4)) score = Math.min(score, 2 + s);
        }
      });
      return { c, score };
    })
    .filter((x) => x.score < 99)
    .sort((a, b) => a.score - b.score)
    .slice(0, most)
    .map((x) => x.c);
}
export function km(a: City, b: City) {
  const r = Math.PI / 180,
    s = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(s));
}
