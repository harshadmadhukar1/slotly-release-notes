// The release notes of Slotly, a fictional scheduling tool for small service businesses. Newest first.
// Each release lists its changes. A change has a type (feature, improvement or fix) and an area of the product.

export const AREAS = ['api', 'billing', 'booking', 'calendar', 'mobile', 'notifications'];
export const TYPES = ['feature', 'improvement', 'fix'];

export const RELEASES = [
  {
    version: '4.6.0',
    date: '2026-12-15',
    title: 'Team calendars and year-end invoices',
    changes: [
      { type: 'feature', area: 'calendar', text: 'Team calendar view shows every staff member side by side for a day or a week.' },
      { type: 'feature', area: 'billing', text: 'Year-end summary invoice lists all charges of a client for the year as one PDF.' },
      { type: 'improvement', area: 'booking', text: 'The booking page loads about 30 percent faster on slow mobile connections.' },
    ],
  },
  {
    version: '4.5.2',
    date: '2026-12-03',
    title: 'Reminder and invoice fixes',
    changes: [
      { type: 'fix', area: 'notifications', text: 'SMS reminders no longer send twice when a booking is moved within the same hour.' },
      { type: 'fix', area: 'billing', text: 'Invoices in Swiss francs now round to the nearest 0.05.' },
    ],
  },
  {
    version: '4.5.0',
    date: '2026-11-19',
    title: 'Usage-based plans',
    changes: [
      { type: 'feature', area: 'billing', text: 'Usage-based plans: charge clients per booking instead of a monthly fee.' },
      { type: 'improvement', area: 'billing', text: 'Invoice emails now carry a pay-now button that opens the hosted payment page.' },
      { type: 'improvement', area: 'api', text: 'List endpoints accept a limit up to 200 and return a link to the next page.' },
    ],
  },
  {
    version: '4.4.3',
    date: '2026-11-10',
    title: 'Billing and sync fixes',
    changes: [
      { type: 'fix', area: 'billing', text: 'Refunds on partly paid invoices now show the correct remaining balance.' },
      { type: 'fix', area: 'billing', text: 'Tax is no longer applied twice to invoices that use a discount code.' },
      { type: 'fix', area: 'calendar', text: 'Outlook sync no longer skips events that start at midnight.' },
    ],
  },
  {
    version: '4.4.0',
    date: '2026-11-04',
    title: 'Waitlists',
    changes: [
      { type: 'feature', area: 'booking', text: 'Waitlists: clients can join a full time slot and are offered it when someone cancels.' },
      { type: 'feature', area: 'notifications', text: 'Staff get a push notification when a waitlist slot is claimed.' },
      { type: 'improvement', area: 'mobile', text: 'The mobile app opens straight to today instead of the week view.' },
    ],
  },
  {
    version: '4.3.1',
    date: '2026-10-22',
    title: 'Mobile stability',
    changes: [
      { type: 'fix', area: 'mobile', text: 'The Android app no longer logs staff out after an update.' },
      { type: 'fix', area: 'mobile', text: 'Fixed a crash when opening a booking with more than ten notes.' },
      { type: 'improvement', area: 'notifications', text: 'Notification settings are grouped by channel: email, SMS and push.' },
    ],
  },
  {
    version: '4.3.0',
    date: '2026-10-13',
    title: 'Webhooks and payment retries',
    changes: [
      { type: 'feature', area: 'api', text: 'Webhooks for booking created, moved and cancelled, signed with an HMAC header.' },
      { type: 'improvement', area: 'billing', text: 'Failed card payments are retried three times over seven days before an invoice is marked overdue.' },
      { type: 'improvement', area: 'calendar', text: 'Drag to resize bookings in the day view.' },
    ],
  },
  {
    version: '4.2.1',
    date: '2026-10-02',
    title: 'Calendar sync fix',
    changes: [
      { type: 'fix', area: 'calendar', text: 'Google Calendar sync no longer drops recurring events after the first daylight saving change.' },
      { type: 'fix', area: 'calendar', text: 'Events moved in Google Calendar now update in Slotly within one minute instead of fifteen.' },
    ],
  },
  {
    version: '4.2.0',
    date: '2026-09-23',
    title: 'Custom reminders',
    changes: [
      { type: 'feature', area: 'notifications', text: 'Set your own reminder times per service, for example 48 hours and 2 hours before.' },
      { type: 'feature', area: 'booking', text: 'Services can require a deposit at the time of booking.' },
      { type: 'improvement', area: 'api', text: 'API errors now return a machine-readable code next to the message.' },
    ],
  },
  {
    version: '4.1.2',
    date: '2026-09-15',
    title: 'Small fixes',
    changes: [
      { type: 'fix', area: 'booking', text: 'Clients in time zones with a half-hour offset now see the correct slot times.' },
      { type: 'fix', area: 'billing', text: 'The invoice PDF no longer cuts off long service names.' },
    ],
  },
  {
    version: '4.1.0',
    date: '2026-09-08',
    title: 'Outlook calendar sync',
    changes: [
      { type: 'feature', area: 'calendar', text: 'Two-way sync with Outlook and Microsoft 365 calendars.' },
      { type: 'improvement', area: 'calendar', text: 'Busy times from a connected calendar block booking slots right away.' },
      { type: 'fix', area: 'mobile', text: 'Dark mode no longer shows white text on a white button in the iOS app.' },
    ],
  },
  {
    version: '4.0.1',
    date: '2026-08-27',
    title: 'Fixes after 4.0',
    changes: [
      { type: 'fix', area: 'billing', text: 'Clients with no email address can be invoiced again from the client page.' },
      { type: 'fix', area: 'api', text: 'The bookings endpoint no longer returns an empty list when a date filter uses a plus sign offset.' },
    ],
  },
  {
    version: '4.0.0',
    date: '2026-08-18',
    title: 'Slotly 4',
    changes: [
      { type: 'feature', area: 'booking', text: 'A new booking page with your logo, colors and a short intro, set up in about a minute.' },
      { type: 'feature', area: 'billing', text: 'Invoices can be created automatically when a booking is completed.' },
      { type: 'improvement', area: 'calendar', text: 'The calendar was rebuilt and handles 5,000 bookings a month without slowing down.' },
      { type: 'improvement', area: 'mobile', text: 'The mobile app was rebuilt with faster start-up and offline viewing of today.' },
    ],
  },
  {
    version: '3.9.2',
    date: '2026-08-06',
    title: 'Notification fixes and read-only API keys',
    changes: [
      { type: 'fix', area: 'notifications', text: 'Confirmation emails now use the business name as the sender instead of the account owner.' },
      { type: 'improvement', area: 'api', text: 'API keys can be limited to read only access.' },
    ],
  },
];

// What is planned. Dates are quarters, since the team does not promise exact days.
export const ROADMAP = [
  { title: 'Group classes with a fixed number of seats', area: 'booking', status: 'in progress', target: '2027 Q1' },
  { title: 'Automatic payment reminders for overdue invoices', area: 'billing', status: 'in progress', target: '2027 Q1' },
  { title: 'Apple Calendar sync', area: 'calendar', status: 'planned', target: '2027 Q1' },
  { title: 'WhatsApp reminders', area: 'notifications', status: 'planned', target: '2027 Q2' },
  { title: 'Public API for invoices', area: 'api', status: 'planned', target: '2027 Q2' },
];
