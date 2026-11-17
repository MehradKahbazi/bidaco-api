import { ArrayUnique, IsArray, IsString } from 'class-validator';

export class ReplaceUserPermissionsDto {
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  permissionCodes: string[];
}
