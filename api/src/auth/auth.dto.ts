import { IsEmail, IsOptional, IsString, Length, MaxLength } from 'class-validator';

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
