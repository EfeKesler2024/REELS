Uygulama özelliklerinin temsili klipleri (Remotion, İngilizce arayüz). calorie_photo.html: kalori fotoğrafı klibi (tarayıcıda renderAt(t) ile kare kare kaydedilir). Fontlar için önce:
  mkdir -p public && cp ../../assets/fonts/Inter-Medium.otf ../../assets/fonts/InterDisplay-*.otf public/
Kurulum ve çıktı:
  npm install
  npx remotion render src/index.ts meal-log out/meal-log.mp4
Kompozisyonlar: meal-log, workout-log, ai-coach, program, stats (720x1410, 30 fps, 3.2 sn).
Çıktıyı assets/app/<özellik>.mp4 olarak kopyala (meal_log, workout_log, ai_coach, program, stats).
