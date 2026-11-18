import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator';

import { AddressesService } from './addresses.service';
import { CreateAddressDto } from './dto/create-address.dto';
import { UpdateAddressDto } from './dto/update-address.dto';

/**
 * Handles self-service address management for authenticated users.
 *
 * @remarks
 * Every endpoint in this controller operates exclusively on addresses
 * belonging to the currently authenticated user.
 *
 * Authentication and current-user validation are handled by the
 * application-wide guards.
 *
 * Unlike UsersController, this controller is not restricted to ADMIN users.
 *
 * @see AddressesService
 * @see CurrentUser
 * @see CreateAddressDto
 * @see UpdateAddressDto
 */
@ApiTags('User Addresses')
@ApiBearerAuth()
@Controller('users/me/addresses')
export class AddressesController {
  /**
   * Creates an instance of AddressesController.
   *
   * @param addressesService - Service responsible for address management.
   */
  constructor(private readonly addressesService: AddressesService) {}

  /**
   * Retrieves all addresses belonging to the authenticated user.
   *
   * @param userId - ID extracted from the authenticated JWT payload.
   *
   * @returns The user's saved addresses, with the default address first.
   *
   * @throws UnauthorizedException If the request is not authenticated.
   *
   * @example
   * GET /users/me/addresses
   */
  @Get()
  @ApiOperation({
    summary: 'Get my saved addresses',
  })
  findAll(@CurrentUser('sub') userId: number) {
    return this.addressesService.findAllForUser(userId);
  }

  /**
   * Creates a new address for the authenticated user.
   *
   * @remarks
   * The user ID is obtained from the authentication context.
   * Clients cannot assign an address to another user.
   *
   * @param userId - ID extracted from the authenticated JWT payload.
   * @param dto - Address creation data.
   *
   * @returns The newly created address.
   *
   * @throws UnauthorizedException If the request is not authenticated.
   * @throws NotFoundException If the authenticated user no longer exists.
   *
   * @example
   * POST /users/me/addresses
   */
  @Post()
  @ApiOperation({
    summary: 'Create a saved address',
  })
  create(@CurrentUser('sub') userId: number, @Body() dto: CreateAddressDto) {
    return this.addressesService.createForUser(userId, dto);
  }

  /**
   * Updates an address belonging to the authenticated user.
   *
   * @remarks
   * The address ID is validated as an integer.
   * Address ownership is checked by the service.
   *
   * Default-address changes must use the dedicated default endpoint.
   *
   * @param userId - ID extracted from the authenticated JWT payload.
   * @param id - ID of the address to update.
   * @param dto - Partial address update data.
   *
   * @returns The updated address.
   *
   * @throws BadRequestException If the address ID is not a valid integer.
   * @throws NotFoundException If the address does not exist or belongs to another user.
   * @throws UnauthorizedException If the request is not authenticated.
   *
   * @example
   * PATCH /users/me/addresses/12
   */
  @Patch(':id')
  @ApiOperation({
    summary: 'Update a saved address',
  })
  @ApiParam({
    name: 'id',
    type: Number,
    description: 'Address ID',
  })
  update(
    @CurrentUser('sub') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAddressDto,
  ) {
    return this.addressesService.updateForUser(userId, id, dto);
  }

  /**
   * Deletes an address belonging to the authenticated user.
   *
   * @remarks
   * If the deleted address is the default address, the service promotes
   * the oldest remaining address automatically.
   *
   * @param userId - ID extracted from the authenticated JWT payload.
   * @param id - ID of the address to delete.
   *
   * @returns An object confirming the deletion.
   *
   * @throws BadRequestException If the address ID is not a valid integer.
   * @throws NotFoundException If the address does not exist or belongs to another user.
   * @throws UnauthorizedException If the request is not authenticated.
   *
   * @example
   * DELETE /users/me/addresses/12
   */
  @Delete(':id')
  @ApiOperation({
    summary: 'Delete a saved address',
  })
  @ApiParam({
    name: 'id',
    type: Number,
    description: 'Address ID',
  })
  remove(
    @CurrentUser('sub') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.addressesService.deleteForUser(userId, id);
  }

  /**
   * Sets an address as the default address for the authenticated user.
   *
   * @remarks
   * The service clears the previous default address in the same
   * database transaction before setting the requested address.
   *
   * @param userId - ID extracted from the authenticated JWT payload.
   * @param id - ID of the address to make default.
   *
   * @returns The updated default address.
   *
   * @throws BadRequestException If the address ID is not a valid integer.
   * @throws NotFoundException If the address does not exist or belongs to another user.
   * @throws UnauthorizedException If the request is not authenticated.
   *
   * @example
   * PATCH /users/me/addresses/12/default
   */
  @Patch(':id/default')
  @ApiOperation({
    summary: 'Set a saved address as default',
  })
  @ApiParam({
    name: 'id',
    type: Number,
    description: 'Address ID',
  })
  setDefault(
    @CurrentUser('sub') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.addressesService.setDefaultForUser(userId, id);
  }
}
