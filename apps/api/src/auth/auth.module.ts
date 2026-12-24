import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';

import { AdminModule } from '../admin/admin.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthCoreModule } from './core/auth-core.module';
import { EmailVerificationService } from './email-verification.service';
import { InviteRegistrationService } from './invite-registration.service';
import { InvitesController } from './invites.controller';
import { CredentialsService } from './login/credentials.service';
import { LoginAttemptsService } from './login/login-attempts.service';
import { PasswordRecoveryService } from './password-recovery.service';
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({
  imports: [
    AdminModule,
    AuthCoreModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('jwt.accessSecret'),
        signOptions: {
          expiresIn: config.get<string>('jwt.accessExpiresIn', '15m'),
        },
      }),
    }),
  ],
  controllers: [AuthController, InvitesController],
  providers: [
    AuthService,
    CredentialsService,
    EmailVerificationService,
    InviteRegistrationService,
    JwtStrategy,
    LoginAttemptsService,
    PasswordRecoveryService,
  ],
  // JwtModule: RateLimitGuard reads who the token belongs to.
  exports: [AuthService, EmailVerificationService, JwtModule, PasswordRecoveryService],
})
export class AuthModule {}
