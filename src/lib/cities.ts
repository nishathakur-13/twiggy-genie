// City centres, used as the delivery location when no exact address is given.
// The contest dataset covers six cities; the others get demo data (scripts/add-cities.ts).
export const STATES: Record<string, Record<string, { lat: number; lng: number }>> = {
  "Uttarakhand": {
    Dehradun: { lat: 30.3165, lng: 78.0322 },
    Haridwar: { lat: 29.9457, lng: 78.1642 },
    Haldwani: { lat: 29.2183, lng: 79.513 },
    Roorkee: { lat: 29.8543, lng: 77.888 },
    Nainital: { lat: 29.3803, lng: 79.4636 },
    Rishikesh: { lat: 30.0869, lng: 78.2676 },
    Mussoorie: { lat: 30.4598, lng: 78.0664 },
    Almora: { lat: 29.5971, lng: 79.6591 },
    Bageshwar: { lat: 29.8404, lng: 79.7694 },
    Chamoli: { lat: 30.4085, lng: 79.3231 },
    Champawat: { lat: 29.3361, lng: 80.091 },
    "Pauri Garhwal": { lat: 30.1532, lng: 78.7747 },
    Pithoragarh: { lat: 29.5829, lng: 80.2182 },
    Rudraprayag: { lat: 30.2844, lng: 78.9811 },
    "Tehri Garhwal": { lat: 30.378, lng: 78.4803 },
    Uttarkashi: { lat: 30.7268, lng: 78.4354 },
    "Udham Singh Nagar (Rudrapur)": { lat: 28.9845, lng: 79.4 },
    Kashipur: { lat: 29.2104, lng: 78.9619 },
    Kotdwar: { lat: 29.7461, lng: 78.5224 },
  },
  "Andhra Pradesh": {
    Visakhapatnam: { lat: 17.6868, lng: 83.2185 },
    Vijayawada: { lat: 16.5062, lng: 80.648 },
    Tirupati: { lat: 13.6288, lng: 79.4192 },
  },
  "Arunachal Pradesh": {
    Itanagar: { lat: 27.0844, lng: 93.6053 },
  },
  "Assam": {
    Guwahati: { lat: 26.1445, lng: 91.7362 },
    Dibrugarh: { lat: 27.4728, lng: 94.912 },
  },
  "Bihar": {
    Patna: { lat: 25.5941, lng: 85.1376 },
    Gaya: { lat: 24.7914, lng: 85.0002 },
  },
  "Chhattisgarh": {
    Raipur: { lat: 21.2514, lng: 81.6296 },
    Bilaspur: { lat: 22.0797, lng: 82.1409 },
  },
  "Goa": {
    Panaji: { lat: 15.4909, lng: 73.8278 },
    Margao: { lat: 15.2832, lng: 73.9862 },
  },
  "Gujarat": {
    Ahmedabad: { lat: 23.0225, lng: 72.5714 },
    Surat: { lat: 21.1702, lng: 72.8311 },
    Vadodara: { lat: 22.3072, lng: 73.1812 },
    Rajkot: { lat: 22.3039, lng: 70.8022 },
  },
  "Haryana": {
    Gurugram: { lat: 28.4595, lng: 77.0266 },
    Faridabad: { lat: 28.4089, lng: 77.3178 },
    Panipat: { lat: 29.3909, lng: 76.9635 },
  },
  "Himachal Pradesh": {
    Shimla: { lat: 31.1048, lng: 77.1734 },
    Dharamshala: { lat: 32.219, lng: 76.3234 },
  },
  "Jharkhand": {
    Ranchi: { lat: 23.3441, lng: 85.3096 },
    Jamshedpur: { lat: 22.8046, lng: 86.2029 },
  },
  "Karnataka": {
    Bengaluru: { lat: 12.9716, lng: 77.5946 },
    Mysuru: { lat: 12.2958, lng: 76.6394 },
    Mangaluru: { lat: 12.9141, lng: 74.856 },
  },
  "Kerala": {
    Thiruvananthapuram: { lat: 8.5241, lng: 76.9366 },
    Kochi: { lat: 9.9312, lng: 76.2673 },
    Kozhikode: { lat: 11.2588, lng: 75.7804 },
  },
  "Madhya Pradesh": {
    Bhopal: { lat: 23.2599, lng: 77.4126 },
    Indore: { lat: 22.7196, lng: 75.8577 },
    Gwalior: { lat: 26.2183, lng: 78.1828 },
  },
  "Maharashtra": {
    Mumbai: { lat: 19.076, lng: 72.8777 },
    Pune: { lat: 18.5204, lng: 73.8567 },
    Nagpur: { lat: 21.1458, lng: 79.0882 },
    Nashik: { lat: 19.9975, lng: 73.7898 },
  },
  "Manipur": {
    Imphal: { lat: 24.817, lng: 93.9368 },
  },
  "Meghalaya": {
    Shillong: { lat: 25.5788, lng: 91.8933 },
  },
  "Mizoram": {
    Aizawl: { lat: 23.7271, lng: 92.7176 },
  },
  "Nagaland": {
    Kohima: { lat: 25.6751, lng: 94.1086 },
    Dimapur: { lat: 25.9091, lng: 93.7266 },
  },
  "Odisha": {
    Bhubaneswar: { lat: 20.2961, lng: 85.8245 },
    Cuttack: { lat: 20.4625, lng: 85.883 },
  },
  "Punjab": {
    Ludhiana: { lat: 30.901, lng: 75.8573 },
    Amritsar: { lat: 31.634, lng: 74.8723 },
    Jalandhar: { lat: 31.326, lng: 75.5762 },
  },
  "Rajasthan": {
    Jaipur: { lat: 26.9124, lng: 75.7873 },
    Jodhpur: { lat: 26.2389, lng: 73.0243 },
    Udaipur: { lat: 24.5854, lng: 73.7125 },
    Kota: { lat: 25.2138, lng: 75.8648 },
  },
  "Sikkim": {
    Gangtok: { lat: 27.3314, lng: 88.6138 },
  },
  "Tamil Nadu": {
    Chennai: { lat: 13.0827, lng: 80.2707 },
    Coimbatore: { lat: 11.0168, lng: 76.9558 },
    Madurai: { lat: 9.9252, lng: 78.1198 },
  },
  "Telangana": {
    Hyderabad: { lat: 17.385, lng: 78.4867 },
    Warangal: { lat: 17.9689, lng: 79.5941 },
  },
  "Tripura": {
    Agartala: { lat: 23.8315, lng: 91.2868 },
  },
  "Uttar Pradesh": {
    Lucknow: { lat: 26.8467, lng: 80.9462 },
    Kanpur: { lat: 26.4499, lng: 80.3319 },
    Agra: { lat: 27.1767, lng: 78.0081 },
    Varanasi: { lat: 25.3176, lng: 82.9739 },
    Noida: { lat: 28.5355, lng: 77.391 },
    Prayagraj: { lat: 25.4358, lng: 81.8463 },
  },
  "West Bengal": {
    Kolkata: { lat: 22.5726, lng: 88.3639 },
    Siliguri: { lat: 26.7271, lng: 88.3953 },
    Durgapur: { lat: 23.5204, lng: 87.3119 },
  },
  "Andaman and Nicobar Islands": {
    "Port Blair": { lat: 11.6234, lng: 92.7265 },
  },
  "Chandigarh": {
    Chandigarh: { lat: 30.7333, lng: 76.7794 },
  },
  "Dadra and Nagar Haveli and Daman and Diu": {
    Daman: { lat: 20.3974, lng: 72.8328 },
    Silvassa: { lat: 20.2766, lng: 73.0169 },
  },
  "Delhi": {
    Delhi: { lat: 28.6139, lng: 77.209 },
  },
  "Jammu and Kashmir": {
    Srinagar: { lat: 34.0837, lng: 74.7973 },
    Jammu: { lat: 32.7266, lng: 74.857 },
  },
  "Ladakh": {
    Leh: { lat: 34.1526, lng: 77.5771 },
  },
  "Lakshadweep": {
    Kavaratti: { lat: 10.5626, lng: 72.6369 },
  },
  "Puducherry": {
    Puducherry: { lat: 11.9416, lng: 79.8083 },
  },
};

export const CITIES: Record<string, { lat: number; lng: number }> = Object.assign({}, ...Object.values(STATES));

export type City = string;

export function findCity(input: string): City | undefined {
  const value = input.trim().toLowerCase();
  const alias: Record<string, string> = {
    bangalore: "bengaluru", "new delhi": "delhi", bombay: "mumbai", madras: "chennai", "dehra dun": "dehradun",
    calcutta: "kolkata", gurgaon: "gurugram", mysore: "mysuru", mangalore: "mangaluru", trivandrum: "thiruvananthapuram",
    cochin: "kochi", vizag: "visakhapatnam", banaras: "varanasi", allahabad: "prayagraj", pondicherry: "puducherry",
  };
  const wanted = alias[value] ?? value;
  return Object.keys(CITIES).find((c) => c.toLowerCase() === wanted);
}
