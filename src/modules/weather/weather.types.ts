export interface WeatherData {
  city: string;
  temperature: number;
  feelsLike: number;
  description: string;
  humidity: number;
  icon: string;
}

export interface WeatherService {
  getWeather(city: string): Promise<string>;
}