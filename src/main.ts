import { ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { join } from 'node:path';

import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';

/**
 * Creates and configures the NestJS HTTP application.
 *
 * Global validation, error formatting, response envelopes, URI versioning,
 * CORS, static media serving, optional Swagger, and graceful shutdown are
 * configured here so feature modules can remain focused on application
 * behavior.
 *
 * @returns A promise that resolves after the HTTP server has started.
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const configService = app.get(ConfigService);

  /**
   * Global API prefix.
   */
  app.setGlobalPrefix(configService.get<string>('api.prefix', 'api'));

  /**
   * URI-based API versioning.
   */
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: configService.get<string>('api.version', '1'),
  });

  /**
   * Publishes uploaded media files from the local static directory.
   *
   * A database path such as `media/example.webp` is therefore publicly
   * accessible under `/static/media/example.webp`.
   */
  app.useStaticAssets(join(process.cwd(), 'public', 'static'), {
    prefix: '/static/',
  });

  /**
   * Global request validation.
   *
   * `whitelist` removes properties that do not have validation decorators,
   * while `forbidNonWhitelisted` explicitly rejects unexpected properties.
   *
   * Implicit conversion is enabled for compatible primitive values.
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

  /**
   * Global HTTP exception formatting.
   */
  app.useGlobalFilters(new HttpExceptionFilter());

  /**
   * Wraps successful responses in the application's standard
   * response structure.
   */
  app.useGlobalInterceptors(new ResponseInterceptor());

  /**
   * Configures Cross-Origin Resource Sharing.
   *
   * A wildcard origin is supported for development or APIs that
   * do not use browser credentials. Explicit origins enable
   * credential support.
   */
  const corsOrigin = configService.get<string>('cors.origin', '*');

  app.enableCors({
    origin:
      corsOrigin === '*'
        ? true
        : corsOrigin.split(',').map((origin) => origin.trim()),

    credentials: corsOrigin !== '*',
  });

  /**
   * Configures Swagger/OpenAPI documentation when enabled.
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

  /**
   * Enables graceful shutdown hooks for application
   * lifecycle termination.
   */
  app.enableShutdownHooks();

  /**
   * Starts the HTTP server.
   */
  const port = configService.get<number>('port', 3000);

  await app.listen(port);
}

/**
 * Starts the application.
 */
void bootstrap();
