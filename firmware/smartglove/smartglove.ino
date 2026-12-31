#include "secrets.h"
#include <WiFi.h>
#include <HTTPClient.h>
#include <Wire.h>
#include <MPU6050.h>
#include <ArduinoJson.h>

// =========================================
// WIFI
// =========================================

const char* ssid     = WIFI_SSID;
const char* password = WIFI_PASS;

// =========================================
// LARAVEL SERVER
// Ganti IP sesuai IP laptop Laravel
// Cek dengan: ipconfig (Windows)
// =========================================

const char* serverName = SERVER_URL;

// =========================================
// SENSOR PIN
// =========================================

MPU6050 mpu;

const int flex1  = 34;
const int flex2  = 35;
const int ledPin = 2;

// =========================================
// TIMER
// =========================================

unsigned long lastSend   = 0;
const int     sendInterval = 200; // 200ms = 5x per detik

// =========================================
// SETUP
// =========================================

void setup()
{
    Serial.begin(115200);
    pinMode(ledPin, OUTPUT);

    // =====================================
    // WIFI CONNECT
    // =====================================

    WiFi.begin(ssid, password);
    Serial.print("Connecting WiFi");

    while (WiFi.status() != WL_CONNECTED)
    {
        delay(500);
        Serial.print(".");
        digitalWrite(ledPin, !digitalRead(ledPin));
    }

    digitalWrite(ledPin, HIGH);

    Serial.println("");
    Serial.println("WiFi Connected!");
    Serial.print("ESP32 IP : ");
    Serial.println(WiFi.localIP());

    // =====================================
    // MPU6050
    // =====================================

    Wire.begin(21, 22);
    mpu.initialize();

    if (mpu.testConnection())
        Serial.println("MPU6050 Connected");
    else
        Serial.println("MPU6050 Failed");
}

// =========================================
// LOOP
// =========================================

void loop()
{
    // =====================================
    // CHECK WIFI
    // =====================================

    if (WiFi.status() != WL_CONNECTED)
    {
        Serial.println("WiFi Disconnected, reconnecting...");
        WiFi.reconnect();
        delay(1000);
        return;
    }

    // =====================================
    // KIRIM SETIAP 200ms
    // =====================================

    if (millis() - lastSend >= sendInterval)
    {
        lastSend = millis();

        // =================================
        // BACA SENSOR FLEX
        // =================================

        int f1 = analogRead(flex1);
        int f2 = analogRead(flex2);

        // =================================
        // BACA MPU6050
        // =================================

        int16_t ax, ay, az;
        mpu.getAcceleration(&ax, &ay, &az);

        // =================================
        // DEBUG SERIAL
        // =================================

        Serial.println("\n========================");
        Serial.print("F1 : "); Serial.println(f1);
        Serial.print("F2 : "); Serial.println(f2);
        Serial.print("AX : "); Serial.println(ax);
        Serial.print("AY : "); Serial.println(ay);
        Serial.print("AZ : "); Serial.println(az);

        // =================================
        // BUAT JSON BODY
        // Format yang diharapkan Laravel:
        // {"f1":525,"f2":807,"ax":4104,"ay":3764,"az":18892}
        // =================================

        StaticJsonDocument<200> doc;
        doc["f1"] = f1;
        doc["f2"] = f2;
        doc["ax"] = (int)ax;
        doc["ay"] = (int)ay;
        doc["az"] = (int)az;

        String jsonBody;
        serializeJson(doc, jsonBody);

        // =================================
        // HTTP POST KE LARAVEL
        // =================================

        HTTPClient http;
        http.begin(serverName);
        http.addHeader("Content-Type", "application/json");
        http.addHeader("Accept", "application/json");

        int httpCode = http.POST(jsonBody);

        Serial.print("HTTP Code : ");
        Serial.println(httpCode);

        if (httpCode > 0)
        {
            String response = http.getString();
            Serial.println("Response:");
            Serial.println(response);
        }
        else
        {
            Serial.print("Error : ");
            Serial.println(http.errorToString(httpCode));
        }

        http.end();
    }
}
