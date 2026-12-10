# Colador — reglas para Claude Code

La spec completa está en `SPEC.md`. Leela entera antes de empezar y seguí sus checkpoints en orden.

- Nada de planes largos ni preguntas obvias: decidí lo razonable y avanzá por checkpoints.
- Commit + push de cada feature (la plataforma chequea que los commits sean de hoy). Al terminar cada checkpoint avisá "CHECKPOINT N listo" con qué probar.
- Si algo te traba más de 5 minutos, avisá y recortamos.
- Antes de usar una API de Supabase o Next.js que no tengas 100% clara, consultá la doc actual.
- Las claves que pega el usuario se usan SOLO en el servidor, solo durante el escaneo: nunca se guardan, nunca se loguean, nunca vuelven al navegador.
- Nunca commitear `.env*` ni claves. Agregar `.env*` al `.gitignore` antes del primer commit.
- El repo de GitHub va **público** (lo pide la plataforma del Builder Day).
- Nada fuera de la spec. Ningún extra antes de que CP5 esté listo y deployado.
