import { PartialType } from '@nestjs/swagger';

import { CreateShippingMethodDto } from './create-shipping-method.dto';

/**
 * Defines the optional fields accepted when an administrator updates
 * an existing shipping method.
 */
export class UpdateShippingMethodDto extends PartialType(
  CreateShippingMethodDto,
) {}
