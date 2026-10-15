import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import dotenv from "dotenv";
dotenv.config();
async function bootstrap() {
    const app = await NestFactory.create(AppModule);
    await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
//# sourceMappingURL=main.js.map