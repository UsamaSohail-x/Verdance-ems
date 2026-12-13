// Input limits for the demonstration. They do not specify safety standards.
export const metrics = {
  air: { aqi: [0, 500], pm25: [0, 1000], pm10: [0, 1000], no2: [0, 2000],
    so2: [0, 2000], o3: [0, 2000], co2: [0, 10000] },
  water: { wqi: [0, 100], ph: [0, 14], do: [0, 30], turbidity: [0, 1000],
    waterTemp: [-10, 60], tds: [0, 10000] },
  climate: { temp: [-60, 60], humidity: [0, 100] },
  noise: { noise: [0, 160], noisePeak: [0, 160] },
};
