import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';

const MAP: Record<string, [number, string]> = {
  P2002: [HttpStatus.CONFLICT, 'AN ITEM WITH THAT NAME ALREADY EXISTS'],
  P2003: [HttpStatus.CONFLICT, 'ITEM IS STILL IN USE AND CANNOT BE DELETED'],
  P2025: [HttpStatus.NOT_FOUND, 'ITEM NOT FOUND'],
};

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  catch(e: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const [status, message] = MAP[e.code] ?? [HttpStatus.INTERNAL_SERVER_ERROR, 'DATABASE ERROR'];
    if (status === HttpStatus.INTERNAL_SERVER_ERROR) console.error(e);
    host.switchToHttp().getResponse<Response>().status(status).json({ statusCode: status, message });
  }
}
