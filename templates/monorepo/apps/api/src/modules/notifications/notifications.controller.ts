import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CurrentPrincipal,
  RequirePermissions,
  SkipPermissionCheck,
  type Principal,
} from '@rawasi/nest-auth';
import { ApiPaginatedResponse } from '@rawasi/nest-common';
import { actorOf } from '../../common/authority';
import { PERMISSIONS } from '../../common/permissions';
import {
  NotificationDeliveriesQueryDto,
  NotificationDeliveryDto,
  MarkNotificationsReadDto,
  NotificationDto,
  NotificationPreferenceDto,
  NotificationsQueryDto,
  PushDeviceDto,
  SetNotificationPreferenceDto,
  UnreadNotificationsDto,
} from './dto/notification.dto';
import {
  NOTIFICATIONS_SERVICE,
  type INotificationsService,
} from './interfaces/notifications.service.interface';

/** A person's bell and the notifications they choose; the staff's log of what was sent. */
@ApiTags('notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(
    @Inject(NOTIFICATIONS_SERVICE) private readonly notifications: INotificationsService,
  ) {}

  @Get()
  @SkipPermissionCheck() // a person's own notifications
  @ApiOperation({ summary: 'My notifications, newest first (unread only with unread=true)' })
  @ApiPaginatedResponse(NotificationDto)
  list(@CurrentPrincipal() me: Principal, @Query() q: NotificationsQueryDto) {
    return this.notifications.list(me.userId, q);
  }

  @Get('unread')
  @SkipPermissionCheck() // a person's own notifications
  @ApiOperation({ summary: 'How many of mine are unread: the bell’s badge' })
  @ApiOkResponse({ type: UnreadNotificationsDto })
  unread(@CurrentPrincipal() me: Principal) {
    return this.notifications.unread(me.userId);
  }

  @Post('read')
  @SkipPermissionCheck() // a person's own notifications
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark mine read: these, or every unread one' })
  @ApiOkResponse({ type: UnreadNotificationsDto, description: 'How many were marked' })
  markRead(@CurrentPrincipal() me: Principal, @Body() body: MarkNotificationsReadDto) {
    return this.notifications.markRead(me.userId, body.ids);
  }

  @Get('preferences')
  @SkipPermissionCheck() // a person's own choices
  @ApiOperation({ summary: 'The notifications I may turn off, and on which channels I get them' })
  @ApiOkResponse({ type: [NotificationPreferenceDto] })
  preferences(@CurrentPrincipal() me: Principal) {
    return this.notifications.preferences(actorOf(me));
  }

  @Put('preferences')
  @SkipPermissionCheck() // a person's own choices
  @ApiOperation({ summary: 'Turn one notification on or off on one channel' })
  @ApiOkResponse({ type: [NotificationPreferenceDto] })
  setPreference(@CurrentPrincipal() me: Principal, @Body() body: SetNotificationPreferenceDto) {
    return this.notifications.setPreference(actorOf(me), body);
  }

  @Post('devices')
  @SkipPermissionCheck() // a person's own phone
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'This phone gets my notifications as pushes (Expo’s push token)' })
  @ApiNoContentResponse()
  addDevice(@CurrentPrincipal() me: Principal, @Body() body: PushDeviceDto) {
    return this.notifications.addDevice(me.userId, body.token, body.platform ?? null);
  }

  @Post('devices/forget')
  @SkipPermissionCheck() // a person's own phone
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'This phone no longer gets my pushes (signing out)' })
  @ApiNoContentResponse()
  removeDevice(@CurrentPrincipal() me: Principal, @Body() body: PushDeviceDto) {
    return this.notifications.removeDevice(me.userId, body.token);
  }

  @Get('deliveries')
  @RequirePermissions(PERMISSIONS.notificationLog.view)
  @ApiOperation({ summary: 'Every message sent, newest first (addresses masked): for support' })
  @ApiPaginatedResponse(NotificationDeliveryDto)
  deliveries(@Query() q: NotificationDeliveriesQueryDto) {
    return this.notifications.deliveries(q);
  }
}
