import { integer, text, sqliteTable, primaryKey, index } from "drizzle-orm/sqlite-core";

export const scores = sqliteTable("scores",{
  mode: text("mode").notNull(),
  owner: text("owner").notNull(),
  route: text("route").notNull(),
  alias: text("alias").notNull(),
  platform: text("platform").notNull(),
  wave: integer("wave").notNull(),
  ms: integer("ms").notNull(),
  checked:integer("checked").notNull().default(0),
  recorded: integer("recorded").notNull(),
},t=>[
  primaryKey({columns:[t.mode,t.owner,t.route]}),
  index("route_rank").on(t.mode,t.route,t.wave,t.ms),
]);
export const limits = sqliteTable("limits",{
  bucket:text("bucket").primaryKey(),
  start:integer("start").notNull(),
  count:integer("count").notNull()
},t=>[index("limit_expiration").on(t.start)]);

// A key can enter exactly one edition. At most one attempt is live per key.
export const runners = sqliteTable("runners",{
  owner:text("owner").primaryKey(),
  edition:text("edition").notNull(),
  build:text("build").notNull(),
  ticket:text("ticket"),
  route:text("route"),
  wave:integer("wave"),
  opened:integer("opened"),
  receipt:text("receipt"),
  updated:integer("updated").notNull(),
},t=>[index("runner_activity").on(t.updated)]);
export const campaigns = sqliteTable("campaigns",{
  owner:text("owner").primaryKey(),
  edition:text("edition").notNull(),
  revision:text("revision").notNull(),
  unlock:integer("unlock").notNull(),
  state:text("state").notNull()
});
