import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from './enums/user-role.enum';

import { UsersService } from './users.service';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateUserRoleDto } from './dto/update-user-role.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';

/**
 * Handles administrative operations for user management.
 *
 * @remarks
 * This controller provides endpoints for retrieving users,
 * creating staff accounts, and updating user roles and statuses.
 *
 * All endpoints in this controller require authentication
 * and are restricted to users with the ADMIN role.
 *
 * @see UsersService
 * @see UserRole
 */
@ApiTags('Users')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('users')
export class UsersController {
  /**
   * Creates an instance of UsersController.
   *
   * @param usersService - Service responsible for user management operations.
   */
  constructor(private readonly usersService: UsersService) {}

  /**
   * Retrieves all users.
   *
   * @remarks
   * This endpoint is restricted to ADMIN users.
   *
   * @returns A promise containing the user list and total count.
   *
   * @throws UnauthorizedException If the request is not authenticated.
   * @throws ForbiddenException If the current user does not have the ADMIN role.
   *
   * @example
   * GET /users
   */
  @Get()
  @ApiOperation({ summary: 'Get all users' })
  findAll() {
    return this.usersService.findAll();
  }

  /**
   * Retrieves a user by their unique identifier.
   *
   * @remarks
   * The user ID is parsed and validated as an integer
   * before being passed to the service.
   *
   * This endpoint is restricted to ADMIN users.
   *
   * @param id - Unique identifier of the target user.
   *
   * @returns A promise containing the requested user.
   *
   * @throws BadRequestException If the provided ID is not a valid integer.
   * @throws NotFoundException If the user does not exist.
   * @throws UnauthorizedException If the request is not authenticated.
   * @throws ForbiddenException If the current user does not have the ADMIN role.
   *
   * @example
   * GET /users/12
   */
  @Get(':id')
  @ApiOperation({ summary: 'Get user by ID' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.findOne(id);
  }

  /**
   * Creates a new STAFF account.
   *
   * @remarks
   * Only ADMIN users are allowed to create staff accounts.
   *
   * The service is responsible for validating the provided
   * account information, hashing the password, and creating
   * the associated user and authentication account records.
   *
   * @param dto - Staff account creation data.
   *
   * @returns A promise containing the created staff user's information.
   *
   * @throws BadRequestException If the provided account data is invalid.
   * @throws ConflictException If the mobile number or email is already registered.
   * @throws UnauthorizedException If the request is not authenticated.
   * @throws ForbiddenException If the current user does not have the ADMIN role.
   *
   * @example
   * POST /users/staff
   */
  @Post('staff')
  @ApiOperation({ summary: 'Create a STAFF account' })
  createStaff(@Body() dto: CreateStaffDto) {
    return this.usersService.createStaff(dto);
  }

  /**
   * Updates the role assigned to a user.
   *
   * @remarks
   * Only ADMIN users can change user roles.
   *
   * The service also handles the removal of previously assigned
   * permissions when the user's new role is not STAFF.
   *
   * @param id - Unique identifier of the target user.
   * @param dto - Payload containing the new user role.
   *
   * @returns A promise containing the updated user's information.
   *
   * @throws BadRequestException If the last active ADMIN is being demoted.
   * @throws NotFoundException If the target user does not exist.
   * @throws UnauthorizedException If the request is not authenticated.
   * @throws ForbiddenException If the current user does not have the ADMIN role.
   *
   * @example
   * PATCH /users/12/role
   */
  @Patch(':id/role')
  @ApiOperation({ summary: 'Update user role' })
  updateRole(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserRoleDto,
  ) {
    return this.usersService.updateRole(id, dto);
  }

  /**
   * Updates the account status of a user.
   *
   * @remarks
   * Only ADMIN users can change account statuses.
   *
   * Blocking a user prevents access to protected endpoints
   * when the current user status is checked by CurrentUserGuard.
   *
   * @param id - Unique identifier of the target user.
   * @param dto - Payload containing the new account status.
   *
   * @returns A promise containing the updated user's information.
   *
   * @throws BadRequestException If the last active ADMIN is being blocked.
   * @throws NotFoundException If the target user does not exist.
   * @throws UnauthorizedException If the request is not authenticated.
   * @throws ForbiddenException If the current user does not have the ADMIN role.
   *
   * @example
   * PATCH /users/12/status
   */
  @Patch(':id/status')
  @ApiOperation({ summary: 'Update user status' })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserStatusDto,
  ) {
    return this.usersService.updateStatus(id, dto);
  }
}
