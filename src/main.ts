import { ValidationPipe, VersioningType } from '@nestjs/common';

import { NestFactory } from '@nestjs/core';

import { ConfigService } from '@nestjs/config';

import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';

import { AppModule } from './app.module';

import { HttpExceptionFilter } from './common/filters/http-exception.filter';

import { ResponseInterceptor } from './common/interceptors/response.interceptor';

/**
 * Creates and configures the NestJS HTTP application.
 *
 * Global validation, error formatting, response envelopes, URI versioning,
 * CORS, optional Swagger, and graceful shutdown are wired here so feature
 * modules can remain focused on application behavior.
 */
async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const configService = app.get(ConfigService);

  /*
   * Global prefix
   */
  app.setGlobalPrefix(configService.get<string>('api.prefix', 'api'));

  /*
   * API versioning
   */
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: configService.get<string>('api.version', '1'),
  });

  /*
   * Validation
   */
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,

      forbidNonWhitelisted: true,

      transform: true,

      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  /*
   * Errors
   */
  app.useGlobalFilters(new HttpExceptionFilter());

  /*
   * Standard response
   */
  app.useGlobalInterceptors(new ResponseInterceptor());

  /*
   * CORS
   */
  const corsOrigin = configService.get<string>('cors.origin', '*');

  app.enableCors({
    origin:
      corsOrigin === '*'
        ? true
        : corsOrigin.split(',').map((origin) => origin.trim()),

    credentials: corsOrigin !== '*',
  });

  /*
   * Swagger
   */
  const swaggerEnabled = configService.get<boolean>('swagger.enabled', true);

  if (swaggerEnabled) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('E-commerce API')
      .setDescription('E-commerce REST API')
      .setVersion('1.0')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
        'access-token',
      )
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);

    SwaggerModule.setup(
      configService.get<string>('swagger.path', 'docs'),
      app,
      document,
    );
  }

  /*
   * Graceful shutdown
   */
  app.enableShutdownHooks();

  const port = configService.get<number>('port', 3000);

  await app.listen(port);
}

bootstrap();
