import { z } from 'zod';

import type { DailyWeatherSnapshot, WeatherProvider } from './weather.types';

interface OpenMeteoOptions {
  apiKey: string | null;
  latitude: number | null;
  longitude: number | null;
  timezone: string;
  timeoutMs: number;
  baseUrl: string;
}

const dailyResponseSchema = z.object({
  daily: z.object({
    time: z.array(z.string()).min(1),
    temperature_2m_max: z.array(z.number().nullable()).optional(),
    temperature_2m_min: z.array(z.number().nullable()).optional(),
    precipitation_probability_max: z.array(z.number().nullable()).optional(),
    weather_code: z.array(z.number().nullable()).optional(),
    wind_speed_10m_max: z.array(z.number().nullable()).optional(),
    uv_index_max: z.array(z.number().nullable()).optional(),
  }),
});

function first(values: (number | null)[] | undefined): number | null {
  return values?.[0] ?? null;
}

/**
 * Open-Meteo daily forecast adapter. The API key is optional for the public
 * endpoint and is sent as `apikey` when configured; it is never logged.
 */
export class OpenMeteoWeatherProvider implements WeatherProvider {
  readonly name = 'open-meteo';

  constructor(private readonly options: OpenMeteoOptions) {}

  isConfigured(): boolean {
    return this.options.latitude !== null && this.options.longitude !== null;
  }

  private requestUrl(date: string, includeKey: boolean): URL {
    const url = new URL(this.options.baseUrl);
    url.searchParams.set('latitude', String(this.options.latitude));
    url.searchParams.set('longitude', String(this.options.longitude));
    url.searchParams.set(
      'daily',
      [
        'temperature_2m_max',
        'temperature_2m_min',
        'precipitation_probability_max',
        'weather_code',
        'wind_speed_10m_max',
        'uv_index_max',
      ].join(','),
    );
    url.searchParams.set('timezone', this.options.timezone);
    url.searchParams.set('start_date', date);
    url.searchParams.set('end_date', date);

    if (includeKey && this.options.apiKey) {
      url.searchParams.set('apikey', this.options.apiKey);
    }

    return url;
  }

  private async request(date: string, includeKey: boolean): Promise<DailyWeatherSnapshot | null> {
    let response: Response;

    try {
      response = await fetch(this.requestUrl(date, includeKey), {
        signal: AbortSignal.timeout(this.options.timeoutMs),
        headers: { Accept: 'application/json' },
      });
    } catch {
      return null;
    }

    if (!response.ok) {
      return null;
    }

    const parsed = dailyResponseSchema.safeParse(await response.json().catch(() => null));

    if (!parsed.success) {
      return null;
    }

    const daily = parsed.data.daily;

    return {
      date: daily.time[0] ?? date,
      temperatureMaxC: first(daily.temperature_2m_max),
      temperatureMinC: first(daily.temperature_2m_min),
      precipitationProbabilityMax: first(daily.precipitation_probability_max),
      weatherCode: first(daily.weather_code),
      windSpeedMaxKmh: first(daily.wind_speed_10m_max),
      uvIndexMax: first(daily.uv_index_max),
    };
  }

  async fetchDaily(date: string): Promise<DailyWeatherSnapshot | null> {
    if (!this.isConfigured()) {
      return null;
    }

    if (this.options.apiKey) {
      const keyed = await this.request(date, true);

      if (keyed) {
        return keyed;
      }
    }

    // The public endpoint works without a key; this keeps challenges available
    // when a configured commercial key is rejected or the keyed endpoint is down.
    return this.request(date, false);
  }
}
