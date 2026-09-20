import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
/**
 * Provides the root application endpoint used for basic availability checks.
 */
export class AppController {
  constructor(private readonly appService: AppService) {}

  /**
   * Returns the application greeting supplied by the root service.
   */
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }
}
