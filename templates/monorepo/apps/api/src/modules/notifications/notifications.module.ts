import { Module } from '@nestjs/common';
import { NOTIFICATIONS_REPOSITORY } from './interfaces/notifications.repository.interface';
import { NOTIFICATIONS_SERVICE } from './interfaces/notifications.service.interface';
import { PruneNotificationsHandler } from './jobs/prune-notifications.handler';
import { NotificationsController } from './notifications.controller';
import { NotificationsRepository } from './notifications.repository';
import { NotificationsService } from './notifications.service';

@Module({
  controllers: [NotificationsController],
  providers: [
    { provide: NOTIFICATIONS_REPOSITORY, useClass: NotificationsRepository },
    { provide: NOTIFICATIONS_SERVICE, useClass: NotificationsService },
    PruneNotificationsHandler,
  ],
})
export class NotificationsModule {}
