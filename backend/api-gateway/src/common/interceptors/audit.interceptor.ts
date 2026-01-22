import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AuditLog, AuditLogDocument } from '../schemas/audit-log.schema';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    @InjectModel(AuditLog.name) private auditLogModel: Model<AuditLogDocument>,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const { method, path, user } = request;
    const userId = user?.userId || null;
    const timestamp = new Date();

    // Log asynchronously without blocking the request
    return next.handle().pipe(
      tap(() => {
        // TODO: Implement audit log creation
        // Create audit log entry in background
        const auditLog = new this.auditLogModel({
          path,
          method,
          userId,
          timestamp,
        });
        auditLog.save().catch((err) => {
          // TODO: Log error to error tracking service
          console.error('Failed to save audit log:', err);
        });
      }),
    );
  }
}
