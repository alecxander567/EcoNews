/** Provider-independent daily weather snapshot used by challenge generation. */
export interface DailyWeatherSnapshot {
  date: string;
  temperatureMaxC: number | null;
  temperatureMinC: number | null;
  precipitationProbabilityMax: number | null;
  weatherCode: number | null;
  windSpeedMaxKmh: number | null;
  uvIndexMax: number | null;
}

/**
 * Replaceable weather boundary. The Open-Meteo adapter lives in infrastructure;
 * challenge generation never depends on the vendor payload.
 */
export interface WeatherProvider {
  readonly name: string;
  isConfigured(): boolean;
  fetchDaily(date: string): Promise<DailyWeatherSnapshot | null>;
}
