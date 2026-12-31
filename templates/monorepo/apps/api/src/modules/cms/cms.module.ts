import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { OutsideModule } from '../../common/outside.module';
import { ENV, type Env } from '../../config/env';
import { CmsCategoriesController } from './categories/categories.controller';
import { CmsCategoriesRepository } from './categories/categories.repository';
import { CmsCategoriesService } from './categories/categories.service';
import { CMS_CATEGORIES_REPOSITORY } from './categories/interfaces/categories.repository.interface';
import { CMS_CATEGORIES_SERVICE } from './categories/interfaces/categories.service.interface';
import { CMS_CONTENT_REPOSITORY, CmsContentRepository } from './common/content.repository';
import { CmsEntries } from './common/entries';
import { MediaUrls } from './common/media-urls';
import { CmsCalendarController } from './calendar/calendar.controller';
import { CmsCalendarRepository } from './calendar/calendar.repository';
import { CmsCalendarService } from './calendar/calendar.service';
import { CMS_CALENDAR_REPOSITORY } from './calendar/interfaces/calendar.repository.interface';
import { CMS_CALENDAR_SERVICE } from './calendar/interfaces/calendar.service.interface';
import { CmsChecklistController } from './checklist/checklist.controller';
import { CMS_CHECKLIST_REPOSITORY, CmsChecklistRepository } from './checklist/checklist.repository';
import { CMS_CHECKLIST_SERVICE, CmsChecklistService } from './checklist/checklist.service';
import { CmsFormsController } from './forms/forms.controller';
import { CmsFormsRepository } from './forms/forms.repository';
import { CmsFormsService } from './forms/forms.service';
import { CMS_FORMS_REPOSITORY } from './forms/interfaces/forms.repository.interface';
import { CMS_FORMS_SERVICE } from './forms/interfaces/forms.service.interface';
import { CMS_LINKS_REPOSITORY } from './links/interfaces/links.repository.interface';
import { CMS_LINKS_SERVICE } from './links/interfaces/links.service.interface';
import { CmsLinksController } from './links/links.controller';
import { CmsLinksRepository } from './links/links.repository';
import { CmsLinksService } from './links/links.service';
import { CMS_LOOK_SERVICE } from './look/interfaces/look.service.interface';
import { CmsLookController } from './look/look.controller';
import { CmsLookService } from './look/look.service';
import { CmsSectionsController } from './sections/sections.controller';
import { CMS_SEO_REPOSITORY } from './seo/interfaces/seo.repository.interface';
import { CMS_SEO_SERVICE } from './seo/interfaces/seo.service.interface';
import { CmsSeoController } from './seo/seo.controller';
import { CmsSeoRepository } from './seo/seo.repository';
import { IndexNow } from './seo/indexnow/indexnow';
import { IndexNowHandler } from './seo/indexnow/indexnow.handler';
import { CmsSeoService } from './seo/seo.service';
import { PreviewTokens } from './common/preview-tokens';
import { CMS_STORAGE, storageDriver } from './common/storage';
import { CMS_MEDIA_REPOSITORY } from './media/interfaces/media.repository.interface';
import { CMS_MEDIA_SERVICE } from './media/interfaces/media.service.interface';
import { CmsMediaController } from './media/media.controller';
import { CmsMediaRepository } from './media/media.repository';
import { CmsMediaService } from './media/media.service';
import { CMS_MENUS_REPOSITORY } from './menus/interfaces/menus.repository.interface';
import { CMS_MENUS_SERVICE } from './menus/interfaces/menus.service.interface';
import { CmsMenusController } from './menus/menus.controller';
import { CmsMenusRepository } from './menus/menus.repository';
import { CmsMenusService } from './menus/menus.service';
import { CMS_MESSAGES_REPOSITORY } from './messages/interfaces/messages.repository.interface';
import { CMS_MESSAGES_SERVICE } from './messages/interfaces/messages.service.interface';
import { MessageReceivedHandler } from './messages/jobs/message-received.handler';
import { CmsMessagesController } from './messages/messages.controller';
import { CmsMessagesRepository } from './messages/messages.repository';
import { CmsMessagesService } from './messages/messages.service';
import { CMS_OPTIONS_SERVICE } from './options/interfaces/options.service.interface';
import { CmsOptionsController } from './options/options.controller';
import { CmsOptionsService } from './options/options.service';
import { CMS_PAGES_REPOSITORY } from './pages/interfaces/pages.repository.interface';
import { CMS_PAGES_SERVICE } from './pages/interfaces/pages.service.interface';
import { CmsPagesController } from './pages/pages.controller';
import { CmsPagesRepository } from './pages/pages.repository';
import { CmsPagesService } from './pages/pages.service';
import { CMS_POSTS_REPOSITORY } from './posts/interfaces/posts.repository.interface';
import { CMS_POSTS_SERVICE } from './posts/interfaces/posts.service.interface';
import { CmsPostsController } from './posts/posts.controller';
import { CmsPostsRepository } from './posts/posts.repository';
import { CmsPostsService } from './posts/posts.service';
import { CMS_MISSING_REPOSITORY } from './missing/interfaces/missing.repository.interface';
import { CMS_MISSING_SERVICE } from './missing/interfaces/missing.service.interface';
import { PruneMissingPathsHandler } from './missing/jobs/prune-missing-paths.handler';
import { CmsMissingController } from './missing/missing.controller';
import { CmsMissingRepository } from './missing/missing.repository';
import { CmsMissingService } from './missing/missing.service';
import { CMS_REDIRECTS_REPOSITORY } from './redirects/interfaces/redirects.repository.interface';
import { CMS_REDIRECTS_SERVICE } from './redirects/interfaces/redirects.service.interface';
import { CmsRedirectsController } from './redirects/redirects.controller';
import { CmsRedirectsRepository } from './redirects/redirects.repository';
import { CmsRedirectsService } from './redirects/redirects.service';
import { CMS_SETTINGS_REPOSITORY } from './settings/interfaces/settings.repository.interface';
import { CMS_SETTINGS_SERVICE } from './settings/interfaces/settings.service.interface';
import { CmsSettingsController } from './settings/settings.controller';
import { CmsSettingsRepository } from './settings/settings.repository';
import { CmsSettingsService } from './settings/settings.service';
import { CMS_SHARED_SECTIONS_REPOSITORY } from './shared-sections/interfaces/shared-sections.repository.interface';
import { CMS_SHARED_SECTIONS_SERVICE } from './shared-sections/interfaces/shared-sections.service.interface';
import { CmsSharedSectionsController } from './shared-sections/shared-sections.controller';
import { CmsSharedSectionsRepository } from './shared-sections/shared-sections.repository';
import { CmsSharedSectionsService } from './shared-sections/shared-sections.service';
import { CMS_SITE_REPOSITORY } from './site/interfaces/site.repository.interface';
import { CMS_SITE_SERVICE } from './site/interfaces/site.service.interface';
import { CmsSiteController } from './site/site.controller';
import { CmsSiteRepository } from './site/site.repository';
import { CmsSiteService } from './site/site.service';
import { CMS_TRACKING_SERVICE } from './tracking/interfaces/tracking.service.interface';
import { CmsTrackingController } from './tracking/tracking.controller';
import { CmsTrackingService } from './tracking/tracking.service';
import { CMS_VISITS_REPOSITORY } from './visits/interfaces/visits.repository.interface';
import { CMS_VISITS_SERVICE } from './visits/interfaces/visits.service.interface';
import { CmsVisitsController } from './visits/visits.controller';
import { CmsVisitsRepository } from './visits/visits.repository';
import { CmsVisitsService } from './visits/visits.service';
import { CMS_WORDS_SERVICE } from './words/interfaces/words.service.interface';
import { CmsWordsController } from './words/words.controller';
import { CmsWordsService } from './words/words.service';

/**
 * The site's content: the admin's routes under /cms (each with its permission, `publish` its
 * own), the public site's under /site (no sign-in, published content only), the media library's
 * files kept by STORAGE_DRIVER. Every rule a body or a menu keeps comes from @rawasi/cms.
 */
@Module({
  imports: [
    OutsideModule,
    // Uploads stay in memory (checked, then stored); bigger than the largest (a film) is a 413.
    MulterModule.registerAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        limits: {
          fileSize: Math.max(env.MEDIA_MAX_MB, env.FILM_MAX_MB) * 1024 * 1024,
          files: 1,
          fields: 10,
        },
      }),
    }),
  ],
  controllers: [
    CmsPagesController,
    CmsPostsController,
    CmsCategoriesController,
    CmsMediaController,
    CmsMenusController,
    CmsSettingsController,
    CmsLookController,
    CmsOptionsController,
    CmsTrackingController,
    CmsWordsController,
    CmsLinksController,
    CmsCalendarController,
    CmsChecklistController,
    CmsSeoController,
    CmsSectionsController,
    CmsSharedSectionsController,
    CmsMissingController,
    CmsRedirectsController,
    CmsFormsController,
    CmsMessagesController,
    CmsVisitsController,
    CmsSiteController,
  ],
  providers: [
    { provide: CMS_STORAGE, inject: [ENV], useFactory: (env: Env) => storageDriver(env) },
    { provide: CMS_CONTENT_REPOSITORY, useClass: CmsContentRepository },
    MediaUrls,
    PreviewTokens,
    CmsEntries,
    { provide: CMS_PAGES_REPOSITORY, useClass: CmsPagesRepository },
    { provide: CMS_PAGES_SERVICE, useClass: CmsPagesService },
    { provide: CMS_POSTS_REPOSITORY, useClass: CmsPostsRepository },
    { provide: CMS_POSTS_SERVICE, useClass: CmsPostsService },
    { provide: CMS_CATEGORIES_REPOSITORY, useClass: CmsCategoriesRepository },
    { provide: CMS_CATEGORIES_SERVICE, useClass: CmsCategoriesService },
    { provide: CMS_MEDIA_REPOSITORY, useClass: CmsMediaRepository },
    { provide: CMS_MEDIA_SERVICE, useClass: CmsMediaService },
    { provide: CMS_MENUS_REPOSITORY, useClass: CmsMenusRepository },
    { provide: CMS_MENUS_SERVICE, useClass: CmsMenusService },
    { provide: CMS_SETTINGS_REPOSITORY, useClass: CmsSettingsRepository },
    { provide: CMS_SETTINGS_SERVICE, useClass: CmsSettingsService },
    { provide: CMS_LOOK_SERVICE, useClass: CmsLookService },
    { provide: CMS_OPTIONS_SERVICE, useClass: CmsOptionsService },
    { provide: CMS_WORDS_SERVICE, useClass: CmsWordsService },
    { provide: CMS_TRACKING_SERVICE, useClass: CmsTrackingService },
    { provide: CMS_LINKS_REPOSITORY, useClass: CmsLinksRepository },
    { provide: CMS_LINKS_SERVICE, useClass: CmsLinksService },
    { provide: CMS_CALENDAR_REPOSITORY, useClass: CmsCalendarRepository },
    { provide: CMS_CALENDAR_SERVICE, useClass: CmsCalendarService },
    { provide: CMS_CHECKLIST_REPOSITORY, useClass: CmsChecklistRepository },
    { provide: CMS_CHECKLIST_SERVICE, useClass: CmsChecklistService },
    { provide: CMS_SEO_REPOSITORY, useClass: CmsSeoRepository },
    { provide: CMS_SEO_SERVICE, useClass: CmsSeoService },
    IndexNow,
    IndexNowHandler,
    { provide: CMS_MISSING_REPOSITORY, useClass: CmsMissingRepository },
    { provide: CMS_MISSING_SERVICE, useClass: CmsMissingService },
    PruneMissingPathsHandler,
    { provide: CMS_REDIRECTS_REPOSITORY, useClass: CmsRedirectsRepository },
    { provide: CMS_REDIRECTS_SERVICE, useClass: CmsRedirectsService },
    { provide: CMS_SHARED_SECTIONS_REPOSITORY, useClass: CmsSharedSectionsRepository },
    { provide: CMS_SHARED_SECTIONS_SERVICE, useClass: CmsSharedSectionsService },
    { provide: CMS_FORMS_REPOSITORY, useClass: CmsFormsRepository },
    { provide: CMS_FORMS_SERVICE, useClass: CmsFormsService },
    { provide: CMS_MESSAGES_REPOSITORY, useClass: CmsMessagesRepository },
    { provide: CMS_MESSAGES_SERVICE, useClass: CmsMessagesService },
    MessageReceivedHandler,
    { provide: CMS_VISITS_REPOSITORY, useClass: CmsVisitsRepository },
    { provide: CMS_VISITS_SERVICE, useClass: CmsVisitsService },
    { provide: CMS_SITE_REPOSITORY, useClass: CmsSiteRepository },
    { provide: CMS_SITE_SERVICE, useClass: CmsSiteService },
  ],
  exports: [
    CMS_STORAGE,
    // rawasi:feature visitor-chat|articles
    CMS_SITE_SERVICE,
    // rawasi:end visitor-chat|articles
    // rawasi:feature visitor-chat
    CMS_MESSAGES_SERVICE,
    // rawasi:end visitor-chat
    // rawasi:feature articles
    CMS_POSTS_SERVICE,
    CMS_SEO_SERVICE,
    // rawasi:end articles
    // rawasi:feature marketing
    CMS_PAGES_SERVICE,
    CMS_TRACKING_SERVICE,
    // rawasi:end marketing
  ],
})
export class CmsModule {}
