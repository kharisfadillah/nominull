import { IsEmail, IsOptional, IsString, Length, Matches, MaxLength, ValidateIf } from 'class-validator';

export class RegisterDto {
  @IsString() @Length(1, 60) name: string;
  @IsEmail() @MaxLength(200) email: string;
  @IsString() @Length(8, 200) password: string;
  @IsOptional() @IsString() @MaxLength(80) householdName?: string;
  @IsOptional() @IsString() @MaxLength(32) inviteCode?: string;
}

export class LoginDto {
  @IsEmail() email: string;
  @IsString() @Length(1, 200) password: string;
}

export class UpdateProfileDto {
  @IsOptional() @IsString() @Length(1, 60) name?: string;
  // null removes the photo.
  @ValidateIf((o: UpdateProfileDto) => o.avatar !== null && o.avatar !== undefined)
  @IsString()
  @MaxLength(80_000)
  @Matches(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/, { message: 'PHOTO MUST BE A JPEG, PNG OR WEBP IMAGE' })
  avatar?: string | null;
}

export class ChangePasswordDto {
  @IsString() @Length(1, 200) currentPassword: string;
  @IsString() @Length(8, 200) newPassword: string;
}
