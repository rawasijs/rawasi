import { createHmac, randomUUID } from 'node:crypto';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { runAssistant, type AiMessage } from '@rawasi/ai';
import type { ListQuery } from '@rawasi/nest-common';
import { addressKey, generateToken, hashToken, type Visitor } from '@rawasi/server';
import {
  businessToday,
  paginated,
  pickLocalized,
  truncateText,
  type Locale,
  type Localized,
} from '@rawasi/shared';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { ENV, type Env } from '../../config/env';
import { AiCalls } from '../ai/ai-calls';
// rawasi:feature audit
import { AUDIT, type IAuditTrail } from '../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import {
  CMS_MESSAGES_SERVICE,
  type ICmsMessagesService,
} from '../cms/messages/interfaces/messages.service.interface';
import { saidOf } from './answer';
import { requestText, systemPrompt, TOOLS } from './chat-prompt';
import type { ChatSettings } from './chat-settings';
import type {
  AskChatDto,
  ChatAnswerDto,
  ChatListQueryDto,
  ChatRequestDto,
  ChatSettingsDto,
  UpdateChatSettingsDto,
  VisitorChatDto,
  VisitorChatSummaryDto,
} from './dto/visitor-chat.dto';
import {
  VISITOR_CHAT_REPOSITORY,
  type IVisitorChatRepository,
  type IVisitorChatService,
} from './interfaces/visitor-chat.interface';
import { withoutPhones } from './phones';
import { SiteKnowledge } from '../site-knowledge/site-knowledge';

/** Whose tokens the chat's are, counted apart from the team's assistant. */
const FEATURE = 'visitor-chat';
/** How long a visitor may leave a chat and still go on with it. */
const OPEN_MS = 24 * 3_600_000;
/** How long the chats are kept for the team. */
const KEPT_MS = 90 * OPEN_MS;
/** How long a day's count is needed: the day itself, and a little for the clocks. */
const COUNTED_MS = 2 * OPEN_MS;
/** Whose count is everyone's together. */
const EVERYONE = 'everyone';
/** The turns the model is reminded of: the last ten questions and their answers. */
const REMEMBERED = 20;
const TITLE = 120;
/** Looking things up, then answering. */
const MAX_TURNS = 5;
/** Room for the model to think and answer in one call. */
const MAX_TOKENS = 8000;
/** What the team reads of the chat with the request: its last questions. */
const ASKED_KEPT = 5;
const ABOUT_MAX = 300;
const NAME_MAX = 80;
const ANSWER_MAX = 6000;

/** Where a number was, in what is kept and what the model reads. */
const NUMBER = { ar: '‹رقم›', en: '‹number›' };
/** What the team's list calls a message left in the chat. */
const SUBJECT = 'محادثة الموقع';
const SORRY = {
  ar: 'لم أستطع الإجابة عن هذا. تواصل معنا وسيساعدك أحد فريقنا.',
  en: 'I could not answer this. Contact us and one of our team will help you.',
};

/** The site's chat: answers visitors from what the site publishes, and hands them to the team. */
@Injectable()
export class VisitorChatService implements IVisitorChatService {
  constructor(
    @Inject(VISITOR_CHAT_REPOSITORY) private readonly repo: IVisitorChatRepository,
    private readonly ai: AiCalls,
    private readonly site: SiteKnowledge,
    @Inject(CMS_MESSAGES_SERVICE) private readonly messages: ICmsMessagesService,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly now: Clock,
    // rawasi:feature audit
    @Inject(AUDIT) private readonly audit: IAuditTrail,
    // rawasi:end audit
  ) {}

  async status(locale: Locale) {
    const s = await this.repo.settings();
    if (!s.enabled) return { chat: null };
    const [{ enabled, spent }, contacts] = await Promise.all([
      this.ai.status(FEATURE),
      this.site.contacts(locale),
    ]);
    if (!enabled || spent || contacts.isClosed) return { chat: null };
    const say = (text: Localized) => pickLocalized(text, locale);
    return {
      chat: {
        name: say(s.name),
        greeting: say(s.greeting),
        suggestions: s.suggestions[locale],
        whatsapp: s.offerWhatsapp ? contacts.whatsapp : null,
        thanks: say(s.thanks),
      },
    };
  }

  async ask(dto: AskChatDto, visitor: Visitor): Promise<ChatAnswerDto> {
    const settings = await this.repo.settings();
    if (!settings.enabled) throw off();
    const now = this.now();
    const { locale } = dto;
    // A number they write goes to the form under the answer, never to the model or the kept chat.
    const { text: question, phone } = withoutPhones(dto.text, NUMBER[locale]);
    return this.ai.with(FEATURE, async (model, onUsage) => {
      const who = await this.count(settings, visitor, now);
      const chat = await this.open({ ...dto, text: question }, who, now);
      const asked = await this.repo.takeQuestion(chat.id, settings.questionsPerChat, now);
      if (asked === null)
        throw enough('This chat is long enough: start another, or leave a number');
      const [contacts, history, page] = await Promise.all([
        this.site.contacts(locale),
        this.repo.history(chat.id, REMEMBERED),
        this.site.pageAt(dto.page, { locale, now }),
      ]);
      if (contacts.isClosed) throw off();
      let handover = false;
      let about: string | null = null;
      let theirName: string | null = null;
      const result = await runAssistant({
        model,
        system: systemPrompt({
          settings,
          contacts,
          locale,
          today: businessToday(now),
          page,
          requested: chat.requested,
        }),
        messages: [...history.map(toTurn), toTurn({ role: 'visitor', text: question })],
        tools: TOOLS,
        maxTurns: MAX_TURNS,
        maxTokens: MAX_TOKENS,
        onUsage,
        // None of them changes anything: contact is only offered.
        isReadOnly: () => true,
        execute: async (name, input) => {
          if (name === 'offer_contact') {
            handover = true;
            about = lineOf(input.about, ABOUT_MAX) ?? about;
            theirName = lineOf(input.name, NAME_MAX) ?? theirName;
            return read(
              chat.requested
                ? 'The ways to reach a person are under your answer.'
                : 'The form for their name and mobile is under your answer.',
            );
          }
          if (name === 'read_item')
            return read(
              (await this.site.read(String(input.ref), { locale, now })) ??
                'Nothing published has this ref.',
            );
          const found = await this.site.search({
            query: typeof input.query === 'string' ? input.query : '',
            source: typeof input.source === 'string' ? input.source : undefined,
            locale,
            now,
          });
          return read(found.length > 0 ? found : 'Nothing published matches this.');
        },
      });
      // It declined, or never got to an answer: a person does.
      const said = saidOf(result.stopped === 'answered' ? result.text : '');
      handover ||= said.text === '';
      const text = truncateText(said.text, ANSWER_MAX) || SORRY[locale];
      await this.repo.add(chat.id, { question, answer: text, handedOver: handover, at: now });
      // The form: when a person is needed, a number was written, or it is time to offer it.
      const offered = handover || phone !== null || asked === settings.askAfter;
      return {
        chatId: chat.id,
        token: chat.token,
        text,
        replies: handover ? [] : said.replies,
        handover,
        contact: offered && !chat.requested ? { name: theirName, phone, about } : null,
        left: Math.max(0, settings.questionsPerChat - asked),
      };
    });
  }

  /**
   * It asks nothing of the model, so it is taken with the chat off, spent or out of questions too:
   * whoever got as far as leaving a number is never turned away.
   */
  async request(
    dto: ChatRequestDto,
    // rawasi:feature marketing
    visitor: Visitor | null = null,
    // rawasi:end marketing
  ) {
    // A robot filled the field people never see: answered like anyone, kept by no one.
    if (dto.website) return { id: randomUUID() };
    const now = this.now();
    const { locale } = dto;
    const [chat, page] = await Promise.all([
      this.known(dto, now),
      this.site.pageAt(dto.page, { locale, now }),
    ]);
    // Pressed twice: the one it made, not another.
    if (chat?.messageId) return { id: chat.messageId };
    const asked = chat
      ? (await this.repo.history(chat.id, REMEMBERED))
          .filter((m) => m.role === 'visitor')
          .slice(-ASKED_KEPT)
          .map((m) => truncateText(m.text, 200))
      : [];
    const { id } = await this.messages.receive(
      {
        name: dto.name,
        mobile: dto.phone,
        subject: SUBJECT,
        body: requestText({ about: dto.about, page: page?.title, asked }),
        locale,
        pageId: page?.source === 'pages' ? page.id : undefined,
        // rawasi:feature marketing
        source: dto.source,
        // rawasi:end marketing
      },
      // rawasi:feature marketing
      visitor,
      // rawasi:end marketing
    );
    if (chat) await this.repo.requested(chat.id, id);
    return { id };
  }

  async settings(): Promise<ChatSettingsDto> {
    const [settings, { enabled }] = await Promise.all([
      this.repo.settings(),
      this.ai.status(FEATURE),
    ]);
    return { ...settings, hasModel: enabled };
  }

  async saveSettings(dto: UpdateChatSettingsDto): Promise<ChatSettingsDto> {
    // rawasi:feature audit
    const before = await this.repo.settings();
    // rawasi:end audit
    const both = (t: { ar: string; en?: string | null }) => ({ ar: t.ar, en: t.en || null });
    const after: ChatSettings = {
      enabled: dto.enabled,
      name: both(dto.name),
      greeting: both(dto.greeting),
      suggestions: { ar: dto.suggestions.ar, en: dto.suggestions.en },
      instructions: dto.instructions,
      handover: dto.handover,
      askAfter: dto.askAfter,
      thanks: both(dto.thanks),
      offerWhatsapp: dto.offerWhatsapp,
      questionsPerChat: dto.questionsPerChat,
      questionsPerVisitor: dto.questionsPerVisitor,
      questionsPerDay: dto.questionsPerDay,
    };
    await this.repo.saveSettings(after);
    // rawasi:feature audit
    await this.audit.record({
      entityType: 'visitor-chat-settings',
      entityId: 'site',
      action: 'updated',
      before: { ...before },
      after: { ...after },
    });
    // rawasi:end audit
    return this.settings();
  }

  async list(q: ListQuery<ChatListQueryDto>) {
    const { rows, total } = await this.repo.findPage({
      search: q.search,
      kind: q.kind,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated<VisitorChatSummaryDto>(rows, total, q.page, q.limit);
  }

  async get(id: string): Promise<VisitorChatDto> {
    const chat = await this.repo.findOne(id);
    if (!chat) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Chat not found');
    return chat;
  }

  async remove(id: string): Promise<void> {
    await this.get(id);
    await this.repo.delete(id);
    // rawasi:feature audit
    // What was said goes with it: the log keeps only that one was deleted.
    await this.audit.record({ entityType: 'visitor-chat', entityId: id, action: 'deleted' });
    // rawasi:end audit
  }

  prune(): Promise<number> {
    const now = this.now().getTime();
    return this.repo.prune({
      chats: new Date(now - KEPT_MS),
      counts: new Date(now - COUNTED_MS),
    });
  }

  /** The chat its holder may still go on with. */
  private known({ chatId, token }: { chatId?: string; token?: string }, now: Date) {
    if (!chatId || !token) return Promise.resolve(null);
    return this.repo.find(chatId, hashToken(token), new Date(now.getTime() - OPEN_MS));
  }

  /**
   * Counts a question against its visitor's day, then everyone's: before the model is asked, so many
   * at once are each counted. The visitor is kept as a hash with the app's secret, never an address.
   */
  private async count(settings: ChatSettings, visitor: Visitor, now: Date): Promise<string> {
    const who = createHmac('sha256', this.env.JWT_SECRET)
      .update(`visitor-chat:${addressKey(visitor.ip) || 'unknown'}`)
      .digest('hex');
    const day = businessToday(now);
    if ((await this.repo.countQuestion(day, who)) > settings.questionsPerVisitor)
      throw enough('You asked many questions today: leave a number, or come back tomorrow');
    if ((await this.repo.countQuestion(day, EVERYONE)) > settings.questionsPerDay)
      throw enough('The chat answered all it may today: leave a number, or come back tomorrow');
    return who;
  }

  /** The chat to go on with, or a new one. */
  private async open(
    dto: AskChatDto,
    who: string,
    now: Date,
  ): Promise<{ id: string; token: string; requested: boolean }> {
    const known = await this.known(dto, now);
    if (known) return { id: known.id, token: dto.token!, requested: known.messageId !== null };
    const token = generateToken('chat');
    const { id } = await this.repo.create({
      tokenHash: hashToken(token),
      visitor: who,
      locale: dto.locale,
      // The path alone: what follows «?» may be anyone's.
      page: dto.page?.split(/[?#]/)[0] ?? null,
      title: truncateText(dto.text, TITLE),
      at: now,
    });
    return { id, token, requested: false };
  }
}

const off = () =>
  AppError.of(HttpStatus.SERVICE_UNAVAILABLE, ERROR_CODES.CHAT_OFF, 'The chat is off');

const enough = (message: string) =>
  AppError.of(HttpStatus.TOO_MANY_REQUESTS, ERROR_CODES.CHAT_ENOUGH, message);

/** What a tool found, as the model reads it. */
const read = (found: unknown) => ({
  text: typeof found === 'string' ? found : JSON.stringify(found),
  isError: false,
});

/** A line the model wrote for the form, or none. */
const lineOf = (value: unknown, most: number): string | null =>
  typeof value === 'string' && value.trim()
    ? truncateText(value.replace(/\s+/g, ' ').trim(), most)
    : null;

const toTurn = (m: { role: string; text: string }): AiMessage => ({
  role: m.role === 'assistant' ? 'assistant' : 'user',
  content: [{ type: 'text', text: m.text }],
});
