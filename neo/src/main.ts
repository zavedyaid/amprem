import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn', 'log'] });
  app.enableCors();

  const port = Number(process.env.PORT || 3400);
  await app.listen(port, '0.0.0.0');
  // eslint-disable-next-line no-console
  console.log(`panel zavedya jalan di http://localhost:${port}`);
}

bootstrap();
