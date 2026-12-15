# @rawasi/events

Typed event bus and the transactional outbox.

```bash
pnpm add @rawasi/events
```

```ts
type Events = { 'task.created': { id: string } };
const bus = new EventBus<Events>((f) => logger.error(f));
bus.on('task.created', notifyAssignee);
await bus.emit('task.created', { id });

// outbox: write the event in the change's transaction, relay it from a job
await outbox.insert([newOutboxEvent('order.paid', { orderId })], tx);
await relayOutbox({ store: outbox, publish: (e) => queue.add(e.name, e.payload) });
```

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
