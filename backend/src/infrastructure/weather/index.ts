import { env } from '../../config/env';
import { OpenMeteoWeatherProvider } from './open-meteo.provider';
import type { WeatherProvider } from './weather.types';

export type { DailyWeatherSnapshot, WeatherProvider } from './weather.types';

function createWeatherProvider(): WeatherProvider {
  return new OpenMeteoWeatherProvider({
    apiKey: env.OPEN_METEO_API_KEY?.trim() || null,
    latitude: env.OPEN_METEO_LATITUDE ?? null,
    longitude: env.OPEN_METEO_LONGITUDE ?? null,
    timezone: env.OPEN_METEO_TIMEZONE,
    timeoutMs: env.OPEN_METEO_TIMEOUT_MS,
    baseUrl: env.OPEN_METEO_BASE_URL,
  });
}

let activeProvider: WeatherProvider = createWeatherProvider();

export function getWeatherProvider(): WeatherProvider {
  return activeProvider;
}

/** Test seam: replace the provider without touching challenge use cases. */
export function setWeatherProvider(provider: WeatherProvider): void {
  activeProvider = provider;
}

export function resetWeatherProvider(): void {
  activeProvider = createWeatherProvider();
}
