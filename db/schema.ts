import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const reviews = sqliteTable('reviews', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  authorId: text('author_id').notNull(),
  kind: text('kind', { enum: ['customer', 'employee'] }).notNull(),
  subject: text('subject').notNull(),
  rating: integer('rating').notNull(),
  displayName: text('display_name').notNull(),
  body: text('body').notNull(),
  updatedAt: integer('updated_at').notNull(),
}, t => [
  uniqueIndex('reviews_author_subject').on(t.authorId, t.kind, t.subject),
  index('reviews_subject_date').on(t.kind, t.subject, t.updatedAt),
]);
