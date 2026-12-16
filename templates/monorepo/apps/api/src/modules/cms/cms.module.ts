import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { ENV, type Env } from '../../config/env';
import { CmsCategoriesController } from './categories/categories.controller';
import { CmsCategoriesRepository } from './categories/categories.repository';
import { CmsCategoriesService } from './categories/categories.service';
import { CMS_CATEGORIES_REPOSITORY } from './categories/interfaces/categories.repository.interface';
import { CMS_CATEGORIES_SERVICE } from './categories/interfaces/categories.service.interface';
import { CMS_CONTENT_REPOSITORY, CmsContentRepository } from './common/content.repository';
import { CmsEntries } from './common/entries';
import { MediaUrls } from './common/media-urls';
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
import { CMS_SITE_REPOSITORY } from './site/interfaces/site.repository.interface';
import { CMS_SITE_SERVICE } from './site/interfaces/site.service.interface';
import { CmsSiteController } from './site/site.controller';
import { CmsSiteRepository } from './site/site.repository';
import { CmsSiteService } from './site/site.service';

/**
 * The site's content: the admin's routes under /cms (each with its permission, `publish` its
 * own), the public site's under /site (no sign-in, published content only), the media library's
 * files kept by STORAGE_DRIVER. Every rule a body or a menu keeps comes from @rawasi/cms.
 */
@Module({
  imports: [
    // Uploads stay in memory (checked, then stored); bigger than MEDIA_MAX_MB is a 413.
    MulterModule.registerAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        limits: { fileSize: env.MEDIA_MAX_MB * 1024 * 1024, files: 1, fields: 10 },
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
    CmsRedirectsController,
    CmsMessagesController,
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
    { provide: CMS_REDIRECTS_REPOSITORY, useClass: CmsRedirectsRepository },
    { provide: CMS_REDIRECTS_SERVICE, useClass: CmsRedirectsService },
    { provide: CMS_MESSAGES_REPOSITORY, useClass: CmsMessagesRepository },
    { provide: CMS_MESSAGES_SERVICE, useClass: CmsMessagesService },
    MessageReceivedHandler,
    { provide: CMS_SITE_REPOSITORY, useClass: CmsSiteRepository },
    { provide: CMS_SITE_SERVICE, useClass: CmsSiteService },
  ],
  exports: [CMS_STORAGE],
})
export class CmsModule {}
