import { ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { join } from 'node:path';

import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { NextFunction, Response, Request } from 'express';

/**
 * Creates and configures the NestJS HTTP application.
 *
 * Global validation, error formatting, response envelopes, URI versioning,
 * security headers, CORS, static media serving, optional Swagger, and
 * graceful shutdown are configured here.
 *
 * @returns A promise that resolves after the HTTP server has started.
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const configService = app.get(ConfigService);

  const nodeEnv = configService.get<string>('nodeEnv', 'development');

  const isProduction = nodeEnv === 'production';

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
   * Adds baseline security headers to HTTP responses.
   */
  app.use((_request: Request, response: Response, next: NextFunction): void => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('X-Frame-Options', 'DENY');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=()',
    );
    response.setHeader('X-Permitted-Cross-Domain-Policies', 'none');

    if (isProduction) {
      response.setHeader('Strict-Transport-Security', 'max-age=31536000');
    }

    next();
  });

  /**
   * Publishes uploaded public media files.
   *
   * Private payment evidence must not be stored in this directory.
   */
  app.useStaticAssets(join(process.cwd(), 'public', 'static'), {
    prefix: '/static/',
  });

  /**
   * Global request validation.
   *
   * Unexpected properties are rejected, and compatible primitive values
   * are converted before reaching route handlers.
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
   * Wraps successful responses in the application's standard structure.
   */
  app.useGlobalInterceptors(new ResponseInterceptor());

  /**
   * Configures Cross-Origin Resource Sharing.
   *
   * Production origins are validated by the environment schema and must
   * be explicit HTTP(S) origins. Wildcard CORS is only supported outside
   * production.
   */
  const corsOrigin = configService.get<string>('cors.origin', '*');

  const allowedOrigins =
    corsOrigin === '*'
      ? true
      : corsOrigin.split(',').map((origin) => origin.trim());

  if (isProduction && allowedOrigins === true) {
    throw new Error(
      'Wildcard CORS is not allowed in production. Configure explicit CORS_ORIGIN values.',
    );
  }

  app.enableCors({
    origin: allowedOrigins,
    credentials: corsOrigin !== '*',
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  });

  /**
   * Configures Swagger/OpenAPI documentation.
   *
   * Swagger is explicitly disabled in production, even if an unexpected
   * configuration value reaches this point.
   */
  const swaggerEnabled =
    !isProduction && configService.get<boolean>('swagger.enabled', false);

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
   * Enables graceful shutdown hooks for application lifecycle termination.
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
