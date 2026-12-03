
// ======================================
// SKYCAST - SHARED JAVASCRIPT
// ======================================


// ======================================
// LIGHT AND DARK MODE
// ======================================

const body = document.body;
const themeButtons = document.querySelectorAll(".theme-toggle");

function setTheme(theme) {
    body.setAttribute("data-theme", theme);

    // Save theme for navigation between pages in this tab
    sessionStorage.setItem("skycast-theme", theme);

    // Show the mode the user can switch TO
    themeButtons.forEach(button => {
        button.textContent =
            theme === "light" ? "🌙 Dark Mode" : "☀ Light Mode";
    });
}

// Light mode is the default
setTheme(sessionStorage.getItem("skycast-theme") || "light");

// Theme toggle button
themeButtons.forEach(button => {
    button.addEventListener("click", () => {
        const currentTheme = body.getAttribute("data-theme");

        if (currentTheme === "light") {
            setTheme("dark");
        } else {
            setTheme("light");
        }
    });
});


// ======================================
// WEATHER HELPERS
// ======================================

const weatherInfo = code => {
    if (code === 0) return ["Sunny", "☀️"];
    if (code === 1) return ["Mostly Sunny", "🌤️"];
    if (code === 2) return ["Partly Cloudy", "⛅"];
    if (code === 3) return ["Cloudy", "☁️"];
    if ([45, 48].includes(code)) return ["Foggy", "🌫️"];
    if ([51, 53, 55, 56, 57].includes(code)) return ["Drizzle", "🌦️"];
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return ["Rain", "🌧️"];
    if ([71, 73, 75, 77, 85, 86].includes(code)) return ["Snow", "❄️"];
    if ([95, 96, 99].includes(code)) return ["Thunderstorm", "⛈️"];

    return ["Variable Weather", "🌤️"];
};


function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = value;
    }
}


function formatTime(time) {
    return new Date(time).toLocaleTimeString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true
    });
}


function formatDay(date) {
    return new Date(date + "T12:00:00").toLocaleDateString("en-IN", {
        weekday: "long"
    });
}


// ======================================
// FIND CITY
// ======================================

async function findCity(city) {
    const response = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`
    );

    if (!response.ok) {
        throw new Error("City search failed.");
    }

    const result = await response.json();

    if (!result.results || !result.results.length) {
        throw new Error("City not found. Try another city.");
    }

    return result.results[0];
}


// ======================================
// FETCH WEATHER
// ======================================

async function getWeather(place) {
    const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
        `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,pressure_msl,surface_pressure,wind_speed_10m,visibility,uv_index` +
        `&hourly=temperature_2m,precipitation_probability,weather_code` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max` +
        `&timezone=auto&forecast_days=7`;

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error("Weather data unavailable.");
    }

    return response.json();
}


// ======================================
// CURRENT WEATHER
// ======================================

function showCurrent(place, data) {
    const c = data.current;
    const info = weatherInfo(c.weather_code);

    setText(
        "cityName",
        `${place.name.toUpperCase()}, ${(place.country_code || "").toUpperCase()}`
    );

    setText("currentDate", new Date().toLocaleDateString("en-IN", {
        weekday: "long",
        month: "short",
        day: "numeric"
    }));

    setText("temperature", `${Math.round(c.temperature_2m)}°C`);
    setText("description", info[0]);
    setText("feelsLike", `Feels Like ${Math.round(c.apparent_temperature)}°C`);

    setText("humidity", `${c.relative_humidity_2m}%`);
    setText(
        "humidityStatus",
        c.relative_humidity_2m <= 60 ? "Comfortable" : "High"
    );

    setText("wind", `${Math.round(c.wind_speed_10m)} km/h`);
    setText("windStatus", "Current wind speed");

    const uv = c.uv_index ?? 0;

    setText("uv", Math.round(uv));

    setText(
        "uvStatus",
        uv <= 2 ? "Low" :
        uv <= 5 ? "Moderate" :
        uv <= 7 ? "High" :
        uv <= 10 ? "Very High" : "Extreme"
    );

    setText("pressure", `${Math.round(c.surface_pressure)} hPa`);
    setText("visibility", `${(c.visibility / 1000).toFixed(1)} km`);

    setText("sunrise", `🌅 ${formatTime(data.daily.sunrise[0])}`);
    setText("sunset", `🌇 Sunset: ${formatTime(data.daily.sunset[0])}`);

    // MAP PAGE SUMMARY
    setText(
        "mapCityName",
        `${place.name.toUpperCase()}, ${place.country || ""}`
    );

    setText("mapTemperature", `${Math.round(c.temperature_2m)}°C`);
    setText("mapWeatherDescription", info[0]);
}


// ======================================
// HOURLY FORECAST
// ======================================

function showHourly(data) {
    const container = document.getElementById("hourlyForecast");

    if (!container) return;

    const hourly = data.hourly;

    let start = hourly.time.findIndex(
        t => t >= data.current.time
    );

    if (start < 0) start = 0;

    container.innerHTML = hourly.time.slice(start, start + 12)
        .map((time, index) => {
            const i = start + index;
            const info = weatherInfo(hourly.weather_code[i]);

            return `
                <div class="hour-card">
                    <div class="hour-time">
                        ${index === 0 ? "Now" : formatTime(time)}
                    </div>

                    <div class="hour-icon">${info[1]}</div>

                    <div class="hour-temp">
                        ${Math.round(hourly.temperature_2m[i])}°C
                    </div>

                    <div class="rain">
                        💧 ${hourly.precipitation_probability[i] ?? 0}%
                    </div>
                </div>
            `;
        }).join("");
}


// ======================================
// WEEKLY FORECAST
// ======================================

function showWeekly(data) {
    const daily = data.daily;

    const homeContainer = document.getElementById("weeklyForecast");

    if (homeContainer) {
        homeContainer.innerHTML = daily.time.slice(0, 5)
            .map((date, i) => {
                const info = weatherInfo(daily.weather_code[i]);

                return `
                    <div class="week-row">
                        <div class="day">${formatDay(date)}</div>

                        <div class="condition">
                            ${info[1]} ${info[0]}
                        </div>

                        <div class="week-temp">
                            ${Math.round(daily.temperature_2m_min[i])}° /
                            ${Math.round(daily.temperature_2m_max[i])}°
                        </div>
                    </div>
                `;
            }).join("");
    }

    const forecastContainer = document.getElementById("forecastDays");

    if (forecastContainer) {
        forecastContainer.innerHTML = daily.time.map((date, i) => {
            const info = weatherInfo(daily.weather_code[i]);

            return `
                <div class="forecast-day">
                    <strong>${formatDay(date)}</strong>

                    <span class="forecast-icon">${info[1]}</span>

                    <span class="forecast-condition">${info[0]}</span>

                    <span class="forecast-temp">
                        ${Math.round(daily.temperature_2m_min[i])}° /
                        ${Math.round(daily.temperature_2m_max[i])}°C
                    </span>
                </div>
            `;
        }).join("");
    }
}


// ======================================
// HOME AND FORECAST SEARCH
// ======================================

async function loadMainWeather(city) {
    const message = document.getElementById("message");

    if (message) {
        message.textContent = "Loading weather...";
    }

    try {
        const place = await findCity(city);
        const data = await getWeather(place);

        showCurrent(place, data);
        showHourly(data);
        showWeekly(data);

        if (message) {
            message.textContent = "";
        }

    } catch (error) {
        if (message) {
            message.textContent = error.message;
        }
    }
}


const searchForm = document.getElementById("searchForm");

if (searchForm) {
    searchForm.addEventListener("submit", event => {
        event.preventDefault();

        const city = document.getElementById("cityInput").value.trim();

        if (city) {
            loadMainWeather(city);
        }
    });

    loadMainWeather("Panchkula");
}


// ======================================
// MAP PAGE
// ======================================

let weatherMap;
let mapMarker;


async function loadMapCity(city) {
    const message = document.getElementById("mapMessage");

    try {
        if (message) {
            message.textContent = "Finding location...";
        }

        const place = await findCity(city);
        const data = await getWeather(place);

        setText(
            "mapCityName",
            `${place.name.toUpperCase()}, ${place.country || ""}`
        );

        setText(
            "mapTemperature",
            `${Math.round(data.current.temperature_2m)}°C`
        );

        setText(
            "mapWeatherDescription",
            weatherInfo(data.current.weather_code)[0]
        );

        const position = [place.latitude, place.longitude];

        if (!weatherMap) {
            weatherMap = L.map("weatherMap").setView(position, 10);

            L.tileLayer(
                "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
                {
                    attribution: "&copy; OpenStreetMap contributors"
                }
            ).addTo(weatherMap);

        } else {
            weatherMap.setView(position, 10);
        }

        if (mapMarker) {
            weatherMap.removeLayer(mapMarker);
        }

        mapMarker = L.marker(position).addTo(weatherMap);

        mapMarker.bindPopup(
            `<b>${place.name}</b><br>
            ${Math.round(data.current.temperature_2m)}°C<br>
            ${weatherInfo(data.current.weather_code)[0]}`
        ).openPopup();

        setTimeout(() => {
            weatherMap.invalidateSize();
        }, 100);

        if (message) {
            message.textContent = "";
        }

    } catch (error) {
        if (message) {
            message.textContent = error.message;
        }
    }
}


if (document.getElementById("weatherMap")) {
    const mapForm = document.getElementById("mapSearchForm");

    if (mapForm) {
        mapForm.addEventListener("submit", event => {
            event.preventDefault();

            const city = document.getElementById("mapCityInput").value.trim();

            if (city) {
                loadMapCity(city);
            }
        });
    }

    loadMapCity("Panchkula");
}


// ======================================
// AIR QUALITY PAGE
// ======================================

async function loadAQI(city) {
    const message = document.getElementById("aqiMessage");

    try {
        if (message) {
            message.textContent = "Loading air quality...";
        }

        const place = await findCity(city);

        const url =
            `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${place.latitude}&longitude=${place.longitude}` +
            `&current=european_aqi,pm2_5,pm10,nitrogen_dioxide,ozone,sulphur_dioxide,carbon_monoxide&timezone=auto`;

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("Air quality data unavailable.");
        }

        const data = await response.json();
        const c = data.current;

        const aqi = Math.round(c.european_aqi);

        setText(
            "aqiCityName",
            `${place.name.toUpperCase()}, ${place.country || ""}`
        );

        setText("aqiValue", aqi);

        let status;
        let advice;

        if (aqi <= 20) {
            status = "Good";
            advice = "Air quality is good.";

        } else if (aqi <= 40) {
            status = "Fair";
            advice = "Air quality is generally acceptable.";

        } else if (aqi <= 60) {
            status = "Moderate";
            advice = "Some people may be sensitive to air pollution.";

        } else if (aqi <= 80) {
            status = "Poor";
            advice = "Sensitive individuals should consider limiting prolonged outdoor activity.";

        } else if (aqi <= 100) {
            status = "Very Poor";
            advice = "Consider reducing prolonged outdoor activity.";

        } else {
            status = "Extremely Poor";
            advice = "Reduce outdoor exposure where possible.";
        }

        setText("aqiStatus", status);
        setText("aqiAdvice", advice);

        setText("pm25", Number(c.pm2_5).toFixed(1));
        setText("pm10", Number(c.pm10).toFixed(1));
        setText("no2", Number(c.nitrogen_dioxide).toFixed(1));
        setText("o3", Number(c.ozone).toFixed(1));
        setText("so2", Number(c.sulphur_dioxide).toFixed(1));
        setText("co", Number(c.carbon_monoxide).toFixed(1));

        if (message) {
            message.textContent = "";
        }

    } catch (error) {
        if (message) {
            message.textContent = error.message;
        }
    }
}


const aqiForm = document.getElementById("aqiSearchForm");

if (aqiForm) {
    aqiForm.addEventListener("submit", event => {
        event.preventDefault();

        const city = document.getElementById("aqiCityInput").value.trim();

        if (city) {
            loadAQI(city);
        }
    });

    loadAQI("Panchkula");
}
