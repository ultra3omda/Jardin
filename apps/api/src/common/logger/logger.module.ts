import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LoggerModule as PinoLoggerModule } from 'nestjs-pino';

import { httpLog } from './http-log';

@Module({
  imports: [
    PinoLoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        pinoHttp: httpLog(config.get<string>('nodeEnv') === 'production'),
      }),
    }),
  ],
  exports: [PinoLoggerModule],
})
export class LoggerModule {}
