import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
const allowedOrigins = (process.env.CORS_ORIGINS ??
    'http://localhost:5173,http://localhost:5174')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
async function bootstrap() {
    const app = await NestFactory.create(AppModule);
    app.enableCors({ origin: allowedOrigins });
    app.enableShutdownHooks();
    await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
//# sourceMappingURL=main.js.map