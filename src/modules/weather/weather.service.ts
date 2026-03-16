import axios from 'axios';
import { getEnv } from '../../config/env.js';
import { logger } from '../../lib/logger.js';
import type { WeatherData, WeatherService } from './weather.types.js';

const WEATHER_ICONS: Record<string, string> = {
  '01d': '☀️',
  '01n': '🌙',
  '02d': '⛅',
  '02n': '☁️',
  '03d': '☁️',
  '03n': '☁️',
  '04d': '☁️',
  '04n': '☁️',
  '09d': '🌧️',
  '09n': '🌧️',
  '10d': '🌦️',
  '10n': '🌧️',
  '11d': '⛈️',
  '11n': '⛈️',
  '13d': '❄️',
  '13n': '❄️',
  '50d': '🌫️',
  '50n': '🌫️',
};

export class WeatherServiceImpl implements WeatherService {
  private apiKey: string;
  private units: string;
  private lang: string;

  constructor() {
    const env = getEnv();
    this.apiKey = env.OPENWEATHER_API_KEY;
    this.units = env.OPENWEATHER_UNITS;
    this.lang = env.OPENWEATHER_LANG;
  }

  async getWeather(city: string): Promise<string> {
    try {
      const response = await axios.get(
        'https://api.openweathermap.org/data/2.5/weather',
        {
          params: {
            q: city,
            appid: this.apiKey,
            units: this.units,
            lang: this.lang,
          },
        }
      );

      const data = response.data;
      const weatherData: WeatherData = {
        city: data.name,
        temperature: Math.round(data.main.temp),
        feelsLike: Math.round(data.main.feels_like),
        description: data.weather[0].description,
        humidity: data.main.humidity,
        icon: data.weather[0].icon,
      };

      const icon = WEATHER_ICONS[weatherData.icon] || '🌡️';

      return `${weatherData.city} — ${weatherData.temperature}°C, sensação de ${weatherData.feelsLike}°C\n${icon} ${weatherData.description.charAt(0).toUpperCase() + weatherData.description.slice(1)}, umidade ${weatherData.humidity}%`;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.response?.status === 404) {
          return `Não encontrei a cidade "${city}". Verifique o nome e tente novamente.`;
        }
        if (error.response?.status === 401) {
          logger.error('API key do OpenWeatherMap inválida');
          return 'Erro na configuração do serviço de clima.';
        }
      }
      logger.error({ error, city }, 'Erro ao buscar clima');
      return 'Tive um erro ao buscar o clima. Tente novamente mais tarde.';
    }
  }
}

let weatherServiceInstance: WeatherService | null = null;

export function getWeatherService(): WeatherService {
  if (!weatherServiceInstance) {
    weatherServiceInstance = new WeatherServiceImpl();
  }
  return weatherServiceInstance;
}