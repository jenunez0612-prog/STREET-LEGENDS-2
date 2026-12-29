# Probar Street Legends en celular (PWA y APK Android)

Este proyecto ya incluye todo lo necesario para instalarse en **Android e iOS** de dos formas:

---

## Opción 1: Instalar ahora mismo sin compilar APK (recomendado)

El juego es una **PWA completa** a pantalla completa y con soporte sin conexión:

- **Android (Chrome):** Abre la URL publicada del juego, toca el botón **Instalar** (en la barra superior del garaje o en **Ajustes**) o abre el menú `⋮` → **Instalar aplicación**.
- **iPhone / iPad (Safari):** Abre la URL publicada del juego, toca **Compartir** → **Añadir a pantalla de inicio**.

Una vez instalada, se abre a pantalla completa sin barras del navegador y guarda tu progreso localmente.

---

## Opción 2: Generar el archivo `.apk` para Android (automático con GitHub)

Como el entorno web de desarrollo no incluye Android SDK ni Gradle, ya se dejó listo el workflow de GitHub Actions en `.github/workflows/build-apk.yml`:

1. Sube o sincroniza este proyecto a un repositorio en **GitHub**.
2. Ve a la pestaña **Actions** → selecciona **Build Android APK** → pulsa **Run workflow** (también se ejecuta automáticamente al hacer `push` a `main`).
3. Cuando termine (~3 minutos), descarga el artefacto **`street-legends-debug-apk`**.
4. Descomprime el `.zip`, copia `app-debug.apk` a tu teléfono Android e instálalo (activa *"Instalar apps de fuentes desconocidas"* si Android lo solicita).

---

## Opción 3: Compilar el `.apk` en tu PC (con Android Studio)

Requisitos: Node.js 20+, Java 21 y Android Studio.

```bash
npm install --legacy-peer-deps
npm run build
npm install --no-save --legacy-peer-deps @capacitor/core@7 @capacitor/cli@7 @capacitor/android@7
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug --no-daemon
```

El archivo generado quedará en:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```
