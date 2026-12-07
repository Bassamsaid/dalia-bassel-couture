// Which right every API route needs. The server refuses any route that is
// not listed here, so a new endpoint is closed until someone decides who may
// use it. Each entry is one of:
//   PUBLIC                          anyone, signed in or not
//   { app, level }                  at least that level in that app
//   { any: [{ app, level }, ...] }  at least one of these
// The gate is the minimum; a handler narrows further (own rows, money, client
// names) with the helpers in rights.js.
const PUBLIC = { public: true };
const ROUTES = {
  'GET /api/rights/meta': { app: 'me', level: 'own' },
  'GET /api/users/:id/rights': { app: 'settings', level: 'full' },
  'PUT /api/users/:id/rights': { app: 'settings', level: 'full' },
  'GET /api/rights/log': { app: 'settings', level: 'full' },
  'POST /api/login': PUBLIC, // the sign-in itself; one answer for every failure
  'POST /api/passkey/register/start': { app: 'me', level: 'own' }, // her own device, her own account
  'POST /api/passkey/register/finish': { app: 'me', level: 'own' }, // her own device, her own account
  'POST /api/passkey/login/start': PUBLIC, // part of signing in
  'POST /api/passkey/login/finish': PUBLIC, // part of signing in
  'GET /api/passkeys': { app: 'me', level: 'own' }, // her own devices only
  'DELETE /api/passkeys/:id': { app: 'me', level: 'own' }, // her own devices only
  'POST /api/logout': PUBLIC, // ends only the caller's own session
  'GET /api/me': PUBLIC, // who am I (null when signed out)
  'POST /api/otp/request': PUBLIC, // part of signing in; same answer for unknown emails
  'POST /api/otp/verify': PUBLIC, // part of signing in
  'POST /api/register': PUBLIC, // a new email joins as a visitor
  'PUT /api/profile': { app: 'me', level: 'own' }, // her own name, phone, photo, password
  'GET /api/users': { any: [{ app: 'academy', level: 'view' }, { app: 'hr', level: 'view' }] }, // academy reads students; HR alone reads only the team; clients need the clients flag
  'POST /api/users': { any: [{ app: 'academy', level: 'edit' }, { app: 'hr', level: 'edit' }, { app: 'settings', level: 'full' }] }, // handler: what she may add depends on the new role
  'PUT /api/users/:id': { any: [{ app: 'academy', level: 'view' }, { app: 'hr', level: 'edit' }, { app: 'settings', level: 'full' }] }, // academy View: a student's/client's contact info only; more by role in the handler
  'DELETE /api/users/:id': { app: 'settings', level: 'full' }, // removes a person and all her records
  'GET /api/finance/sheet': { app: 'academy', level: 'edit' }, // course money: whoever records fees (manager, from a student's record), not academy View; the Payments page itself needs Approve (app.js)
  'GET /api/payments': { app: 'me', level: 'own' }, // her own; every student's needs academy Edit (handler)
  'POST /api/payments': { app: 'academy', level: 'edit' }, // recording course fees
  'PUT /api/payments/:id': { app: 'academy', level: 'edit' }, // correcting course fees
  'DELETE /api/payments/:id': { app: 'academy', level: 'edit' }, // the manager may delete a fee today
  'GET /api/reminders': { app: 'me', level: 'own' }, // her own due dates; all of them with academy Edit (handler)
  'POST /api/reminders/plan': { app: 'academy', level: 'edit' }, // writing a student's instalments
  'POST /api/reminders': { app: 'academy', level: 'edit' }, // writing a due date
  'PUT /api/reminders/:id': { app: 'academy', level: 'edit' }, // ticking a due date off
  'DELETE /api/reminders/:id': { app: 'academy', level: 'edit' }, // removing a due date
  'GET /api/rounds': { any: [{ app: 'academy', level: 'view' }, { app: 'classroom', level: 'own' }] }, // staff, and students for their own round
  'GET /api/groups': { any: [{ app: 'academy', level: 'view' }, { app: 'classroom', level: 'own' }] }, // staff, and students for their own group
  'POST /api/rounds': { app: 'academy', level: 'edit' }, // running the academy
  'PUT /api/rounds/:id': { app: 'academy', level: 'edit' }, // running the academy
  'DELETE /api/rounds/:id': { app: 'academy', level: 'edit' }, // the manager may remove a round today
  'POST /api/groups': { app: 'academy', level: 'edit' }, // running the academy
  'DELETE /api/groups/:id': { app: 'academy', level: 'edit' }, // the manager may remove a group today
  'GET /api/videos': { any: [{ app: 'classroom', level: 'own' }, { app: 'academy', level: 'view' }] }, // students get their round/group's; the academy's round page lists them all (handler)
  'POST /api/videos': { app: 'classroom', level: 'view' }, // staff (classroom View) have always uploaded course videos/photos
  'DELETE /api/videos/:id': { app: 'classroom', level: 'view' }, // as uploading: staff remove course media today
  'GET /api/homeworks': { app: 'classroom', level: 'own' }, // students their own tasks; classroom View all, with counts (handler)
  'POST /api/homeworks': { app: 'classroom', level: 'edit' }, // setting a task (managers too, on purpose)
  'DELETE /api/homeworks/:id': { app: 'classroom', level: 'full' }, // takes every student's handed-in work with it
  'GET /api/homeworks/:id/submissions': { app: 'classroom', level: 'view' }, // following who handed in
  'POST /api/homeworks/:id/submit': { app: 'classroom', level: 'own' }, // a student hands in her own work
  'DELETE /api/submission-images/:id': { app: 'classroom', level: 'own' }, // her own photo; anyone's with classroom Edit (handler)
  'PUT /api/submissions/:id': { app: 'classroom', level: 'approve' }, // grading stays above the manager's Edit (admin-only today)
  'GET /api/quizzes': { any: [{ app: 'classroom', level: 'own' }, { app: 'academy', level: 'view' }] }, // students the open ones of their round; the round page lists them all (handler)
  'POST /api/quizzes': { app: 'classroom', level: 'edit' }, // admin + manager write quizzes
  'DELETE /api/quizzes/:id': { app: 'classroom', level: 'edit' }, // admin + manager remove quizzes
  'GET /api/quizzes/:id': { app: 'classroom', level: 'own' }, // students only an open quiz of their round; answers only with Edit (handler)
  'POST /api/quizzes/:id/attempt': { app: 'classroom', level: 'own' }, // a student takes a quiz once (handler)
  'GET /api/quizzes/:id/results': { app: 'classroom', level: 'own' }, // the class's results board, open to the class on purpose
  'GET /api/notes': { app: 'classroom', level: 'own' }, // students the notes meant for them; classroom View all (handler)
  'POST /api/notes': { app: 'classroom', level: 'edit' }, // writing a note (managers too, on purpose)
  'DELETE /api/notes/:id': { app: 'classroom', level: 'edit' }, // removing a note
  'GET /api/about': PUBLIC, // the About page is shown before sign-in
  'PUT /api/about': { app: 'feed', level: 'approve' }, // the studio's public page: admin-only today, above a manager's feed Edit
  'PUT /api/about/frame': { app: 'feed', level: 'approve' }, // framing the About photo, as above
  'PUT /api/home-cover': { app: 'feed', level: 'approve' }, // the first thing everyone sees, as above
  'GET /api/dalia': { app: 'feed', level: 'view' }, // every signed-in person, visitors too, reads the feed
  'POST /api/dalia': { app: 'feed', level: 'approve' }, // publishing to everyone (and notifying them all): admin-only today
  'PUT /api/dalia/:id': { app: 'feed', level: 'approve' }, // changing a published post, as above
  'DELETE /api/dalia/:id': { app: 'feed', level: 'approve' }, // taking a post down, as above
  'PUT /api/dalia-media/:id': { app: 'feed', level: 'approve' }, // a post's video still, as above
  'DELETE /api/dalia-media/:id': { app: 'feed', level: 'approve' }, // a post's photo/video, as above
  'GET /api/dresses': { app: 'dresses', level: 'own' }, // clients read their own dresses; View+ reads the book (handler hides money/clients/studio notes)
  'POST /api/dresses': { app: 'dresses', level: 'edit' }, // booking a dress; handler also needs the clients flag (staff never could)
  'PUT /api/dresses/:id': { app: 'dresses', level: 'edit' }, // changing a dress, as above; re-linking her account takes Approve, the price the money flag
  'DELETE /api/dresses/:id': { app: 'dresses', level: 'edit' }, // removing a dress, as above; one with payments on it takes Full
  'DELETE /api/dresses': { app: 'dresses', level: 'full' }, // emptying the whole book (admin-only today); with its invoices also purchases Full
  'GET /api/dresses/:id/purchases': { app: 'purchases', level: 'view' }, // material bought for the dress (admin + manager today); handler also needs dresses View
  'GET /api/dresses/:id/costs': { app: 'dresses', level: 'approve' }, // a dress's real cost and profit: whoever sees its price (handler also needs the money flag)
  'GET /api/dresses/:id/payments': { app: 'dresses', level: 'approve' }, // a dress's money is admin-only today; manager has only Edit
  'PUT /api/dresses/:id/write-off': { app: 'dresses', level: 'approve' }, // giving up a balance, as above
  'POST /api/dresses/:id/payments': { app: 'dresses', level: 'approve' }, // recording her deposit/instalment, as above
  'DELETE /api/dress-payments/:id': { app: 'dresses', level: 'approve' }, // removing a payment record, as above
  'POST /api/dresses/:id/fittings': { app: 'dresses', level: 'edit' }, // her fitting dates; handler also needs the clients flag (staff never could)
  'DELETE /api/fittings/:id': { app: 'dresses', level: 'edit' }, // as above
  'POST /api/dresses/:id/images': { app: 'dresses', level: 'edit' }, // the dress's photos; handler also needs the clients flag (staff never could)
  'PUT /api/dresses/:id/image-order': { app: 'dresses', level: 'edit' }, // as above
  'DELETE /api/dress-images/:id': { app: 'dresses', level: 'edit' }, // as above
  'GET /api/attendance': { any: [{ app: 'hr', level: 'view' }, { app: 'academy', level: 'view' }, { app: 'me', level: 'own' }] }, // her own days; academy View adds the students' registers, HR View the team's hours
  'GET /api/attendance/log': { app: 'hr', level: 'view' }, // the whole team's comings and goings
  'GET /api/clock': { app: 'me', level: 'own' }, // the studio's clock, for anyone's check-in screen
  'POST /api/attendance/check': { app: 'me', level: 'own' }, // her own check-in/out only
  'GET /api/attendance-requests': { any: [{ app: 'hr', level: 'view' }, { app: 'me', level: 'own' }] }, // HR reads all; an employee her own (handler)
  'POST /api/attendance-requests': { app: 'me', level: 'own' }, // her own forgotten check-in; handler: employees only
  'PUT /api/attendance-requests/:id/decide': { app: 'hr', level: 'approve' }, // deciding writes the day into the timesheet
  'DELETE /api/attendance-requests/:id': { app: 'hr', level: 'full' }, // removes someone else's request outright
  'POST /api/attendance': { app: 'hr', level: 'edit' }, // writes or corrects anyone's day
  'GET /api/salaries': { any: [{ app: 'payroll', level: 'view' }, { app: 'me', level: 'own' }] }, // payroll reads all; anyone else her own
  'POST /api/salaries': { app: 'payroll', level: 'edit' }, // adds a salary row
  'PUT /api/salaries/:id': { app: 'payroll', level: 'approve' }, // marks a month paid
  'DELETE /api/salaries/:id': { app: 'payroll', level: 'full' }, // removes a salary record
  'GET /api/leaves': { any: [{ app: 'hr', level: 'view' }, { app: 'me', level: 'own' }] }, // HR reads all; anyone else her own
  'POST /api/leaves': { app: 'me', level: 'own' }, // asks for her own (employees only); HR Approve writes anyone's, decided
  'DELETE /api/leaves/:id': { app: 'hr', level: 'full' }, // removes somebody's leave
  'PUT /api/leaves/:id': { app: 'hr', level: 'approve' }, // approves or rejects
  'GET /api/permissions': { app: 'settings', level: 'full' }, // the old per-role switches (kept for old phones)
  'PUT /api/permissions': { app: 'settings', level: 'full' }, // the old per-role switches (kept for old phones)
  'GET /api/my-permissions': { app: 'me', level: 'own' }, // old phones ask; always nothing hidden now
  'GET /api/settings': { app: 'me', level: 'own' }, // screens' safe keys for everyone; the rest with settings View (handler)
  'PUT /api/settings': { app: 'settings', level: 'edit' }, // changes studio configuration
  'PUT /api/advances/:id': { app: 'hr', level: 'approve' }, // approves or rejects somebody's advance (and its instalments)
  'POST /api/geo/resolve': { app: 'settings', level: 'edit' }, // part of setting the studio's pin
  'GET /api/storage': { app: 'settings', level: 'full' }, // where the data lives
  'GET /api/backup': { app: 'settings', level: 'full' }, // the whole database
  'GET /api/backup.json': { app: 'settings', level: 'full' }, // the whole database
  'GET /api/uploads.zip': { app: 'settings', level: 'full' }, // every photo the studio has
  'POST /api/restore': { app: 'settings', level: 'full' }, // writes a whole backup back
  'GET /api/absences': { any: [{ app: 'hr', level: 'view' }, { app: 'me', level: 'own' }] }, // HR reads everybody's; an employee her own (handler)
  'POST /api/absences': { app: 'me', level: 'own' }, // an employee reports her own, pending; HR Approve records anyone's, confirmed (handler)
  'PUT /api/absences/:id/confirm': { app: 'hr', level: 'approve' }, // confirming makes it cost a day's pay
  'DELETE /api/absences/:id': { app: 'hr', level: 'full' }, // removes somebody's absence outright
  'GET /api/adjustments': { app: 'payroll', level: 'view' }, // everybody's bonuses and deductions
  'POST /api/adjustments': { app: 'payroll', level: 'edit' }, // adds a bonus or deduction to somebody's month
  'DELETE /api/adjustments/:id': { app: 'payroll', level: 'full' }, // removes a bonus or deduction already given
  'GET /api/advances': { any: [{ app: 'payroll', level: 'view' }, { app: 'hr', level: 'approve' }, { app: 'me', level: 'own' }] }, // payroll View and the HR approvers who decide them read everybody's; anyone else her own (handler)
  'POST /api/advances': { app: 'me', level: 'own' }, // an employee asks for her own, pending; HR Approve grants anyone's (handler)
  'PUT /api/advances/:id/paid': { app: 'payroll', level: 'edit' }, // ticks an instalment off as taken from a salary
  'DELETE /api/advances/:id': { app: 'hr', level: 'full' }, // removes somebody's advance and its instalments
  'GET /api/staff/:id/salary': { any: [{ app: 'payroll', level: 'view' }, { app: 'me', level: 'own' }] }, // her own month; anyone's with payroll View (handler)
  'GET /api/staff/:id/settlement': { app: 'payroll', level: 'view' }, // what is owed to somebody who has left
  'POST /api/staff/:id/settlement': { app: 'payroll', level: 'approve' }, // signs off the leaving pay and settles her advances
  'GET /api/purchases': { app: 'purchases', level: 'view' }, // material invoices (admin + manager today); client names on lines only with the clients flag
  'POST /api/purchases': { app: 'purchases', level: 'edit' }, // a manager files material invoices
  'PUT /api/purchases/:id': { app: 'purchases', level: 'edit' }, // a manager corrects her invoices
  'PUT /api/purchase-lines/:id': { app: 'purchases', level: 'edit' }, // moving a mis-filed line to the right dress
  'POST /api/purchases/:id/lines': { app: 'purchases', level: 'edit' }, // a forgotten item added afterwards
  'DELETE /api/purchase-lines/:id': { app: 'purchases', level: 'edit' }, // a line entered twice (manager can today)
  'PUT /api/purchase-lines/:id/split': { app: 'purchases', level: 'edit' }, // one material line shared over several dresses; the invoice total never changes
  'DELETE /api/purchases/:id': { app: 'purchases', level: 'edit' }, // a manager removes an invoice today; kept
  // Stock (server.js, section STOCK). Seeing and using stock is the workroom's
  // (dresses View: admin, manager, staff); money on it (avg cost, values) only
  // with purchases View or the money flag (handler). Running the shelf —
  // items, opening counts, count fixes — is admin's and managers': purchases
  // Edit, or dresses Edit (managers; staff have View), so a studio that hides
  // Purchases from managers still lets them run the shelf. Buying into stock
  // stays a purchase (purchases Edit).
  'GET /api/stock': { any: [{ app: 'dresses', level: 'view' }, { app: 'purchases', level: 'view' }] }, // the shelf; values only with stock money (handler)
  'GET /api/stock/low': { any: [{ app: 'dresses', level: 'view' }, { app: 'purchases', level: 'view' }] }, // running-low list for Today and the Purchases badge
  'GET /api/stock/items/:id': { any: [{ app: 'dresses', level: 'view' }, { app: 'purchases', level: 'view' }] }, // one item and its history; dresses by number without the clients flag
  'POST /api/stock/items': { any: [{ app: 'purchases', level: 'edit' }, { app: 'dresses', level: 'edit' }] }, // a new material on the shelf (admin + manager)
  'PUT /api/stock/items/:id': { any: [{ app: 'purchases', level: 'edit' }, { app: 'dresses', level: 'edit' }] }, // name, photo, warn level, archive
  'DELETE /api/stock/items/:id': { any: [{ app: 'purchases', level: 'edit' }, { app: 'dresses', level: 'edit' }] }, // only an item with no history at all (handler)
  'POST /api/stock/items/:id/opening': { any: [{ app: 'purchases', level: 'edit' }, { app: 'dresses', level: 'edit' }] }, // the one opening count of a new item
  'POST /api/stock/items/:id/count': { any: [{ app: 'purchases', level: 'edit' }, { app: 'dresses', level: 'edit' }] }, // fix the count (write-off or found extra)
  'POST /api/dresses/:id/stock-uses': { app: 'dresses', level: 'view' }, // take stock onto an open dress; employees only (handler)
  'GET /api/dresses/:id/stock-uses': { app: 'dresses', level: 'view' }, // what was taken from stock for a dress; costs only with stock money
  'POST /api/stock/moves/:id/undo': { any: [{ app: 'dresses', level: 'view' }, { app: 'purchases', level: 'view' }] }, // a use: admin/managers any time, else her own the same studio day; counts: admin/managers (handler)
  'GET /api/stock/writeoffs': { app: 'finance', level: 'view' }, // stock written off = a studio cost (finance)
  'GET /api/salary-payments': { any: [{ app: 'payroll', level: 'view' }, { app: 'me', level: 'own' }] }, // payroll reads all; an employee her own (handler)
  'POST /api/salary-payments': { app: 'payroll', level: 'edit' }, // sends a salary (and writes its cost)
  'PUT /api/salary-payments/:id/confirm': { app: 'me', level: 'own' }, // she confirms her own; payroll Approve may confirm for her (handler)
  'DELETE /api/salary-payments/:id': { app: 'payroll', level: 'full' }, // removes a salary already sent, and its cost
  'GET /api/books': { app: 'finance', level: 'view' }, // the whole statement: owner only today
  'GET /api/vendors': { app: 'purchases', level: 'approve' }, // supplier register: owner only today, above a manager's Edit; expense totals need finance View
  'GET /api/vendors/:id/report': { app: 'purchases', level: 'approve' }, // as GET /api/vendors; expenses need finance View, client names the clients flag
  'GET /api/vendors/unlinked-shops': { app: 'purchases', level: 'approve' }, // part of the supplier register (owner only today)
  'POST /api/vendors/link-shop': { app: 'purchases', level: 'full' }, // re-files every matching invoice at once
  'POST /api/vendors': { app: 'purchases', level: 'full' }, // adding a supplier: owner only today
  'PUT /api/vendors/:id': { app: 'purchases', level: 'full' }, // changing a supplier: owner only today
  'DELETE /api/vendors/:id': { app: 'purchases', level: 'full' }, // removing a supplier: owner only today
  'GET /api/expense-types': { app: 'finance', level: 'view' }, // float holders get the names through GET /api/floats/:id
  'POST /api/expense-types': { app: 'finance', level: 'edit' }, // a new cost heading
  'DELETE /api/expense-types/:id': { app: 'finance', level: 'full' }, // removing a heading others file under
  'GET /api/floats': { app: 'finance', level: 'view' }, // everyone holding studio cash
  'GET /api/floats/:id': { app: 'me', level: 'own' }, // her own float; anyone else's needs finance View (handler)
  'POST /api/floats/spend': { app: 'me', level: 'own' }, // she settles her own float; handler refuses anyone never handed one
  'DELETE /api/floats/spend/:id': { app: 'me', level: 'own' }, // her own entry, the same day only (handler)
  'POST /api/floats': { app: 'finance', level: 'edit' }, // handing cash out or taking it back
  'PUT /api/floats/:id': { app: 'finance', level: 'edit' }, // correcting a cash movement
  'DELETE /api/floats/:id': { app: 'finance', level: 'full' }, // a cash movement disappears from somebody's float
  'GET /api/expenses': { app: 'finance', level: 'view' }, // wages appear per person only with payroll View; otherwise one 'Salaries' line per month (handler)
  'POST /api/expenses': { app: 'finance', level: 'edit' }, // recording a studio cost
  'PUT /api/expenses/:id': { app: 'finance', level: 'edit' }, // putting a cost right (wages refused in handler)
  'DELETE /api/expenses/:id': { app: 'finance', level: 'full' }, // removing a cost others recorded
  'PUT /api/expenses/:id/dresses': { any: [{ app: 'finance', level: 'edit' }, { app: 'me', level: 'own' }] }, // which dresses a cost is on; without finance Edit only her own cash spend, the day she wrote it, with dresses View (handler)
  'POST /api/dress-hours': { any: [{ app: 'dresses', level: 'view' }, { app: 'hr', level: 'edit' }] }, // her own hours on an open dress (employees with dresses View); somebody else's needs HR Edit or Dresses Approve (handler)
  'GET /api/dress-hours': { app: 'me', level: 'own' }, // her own hours (employees); everybody's with HR View or Dresses Approve (handler); hours only, never money
  'DELETE /api/dress-hours/:id': { app: 'me', level: 'own' }, // her own entry for a week; anybody's with HR Edit or Dresses Approve (handler)
  'GET /api/my-dresses-to-log': { any: [{ app: 'dresses', level: 'view' }, { app: 'finance', level: 'edit' }] }, // the open dresses for the hours and cost pickers; client names only with the clients flag
  'POST /api/users/:id/invite-link': { any: [{ app: 'academy', level: 'edit' }, { app: 'hr', level: 'edit' }, { app: 'settings', level: 'full' }] }, // handler: only for accounts she may manage, never an admin
  'POST /api/dresses/:id/invite-client': { app: 'dresses', level: 'edit' }, // the front desk links her account; handler also needs the clients flag (admin + manager today)
  'POST /api/invite/accept': PUBLIC, // she is not signed in yet; the token in the link is the proof
  'GET /api/invite/:token': PUBLIC, // the set-a-password screen, before sign-in; shows only that link's name/email/role
  'GET /api/public/rounds': { app: 'me', level: 'own' }, // what is on offer: any signed-in person, visitors included (as today)
  'GET /api/chats': { app: 'messages', level: 'own' }, // her own help threads; messages View reads every thread (handler)
  'POST /api/chats': { app: 'messages', level: 'own' }, // anyone, visitors too, starts her own enquiry
  'GET /api/chats/:id': { app: 'messages', level: 'own' }, // her own thread; messages View any (handler)
  'POST /api/chats/:id/messages': { app: 'messages', level: 'own' }, // she writes in her own thread; answering as the studio needs Edit (handler)
  'PUT /api/chats/:id': { app: 'messages', level: 'edit' }, // marking a thread handled is the studio's side (admin, manager, staff today)
  'GET /api/notifications': { app: 'me', level: 'own' }, // her own notifications only
  'GET /api/notifications/count': PUBLIC, // the badge poll; answers 0 when signed out rather than an error
  'POST /api/notifications/read-all': { app: 'me', level: 'own' }, // her own notifications only
  'POST /api/notifications/:id/read': { app: 'me', level: 'own' }, // her own notifications only
  'GET /api/dresses/:id/updates': { app: 'dresses', level: 'own' }, // the client reads her own dress's thread; View+ any (no client names without the clients flag)
  'POST /api/dresses/:id/updates': { app: 'dresses', level: 'own' }, // the client writes about her own dress; the studio side needs Edit (handler)
};
module.exports = { ROUTES, PUBLIC };
