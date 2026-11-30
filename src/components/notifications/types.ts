/** One inbox item as the nav and the notifications page show it (text already in my language). */
export type InboxEntry = {
  id: string
  title: string
  body: string
  url: string
  /** Short time, formatted on the server ("5 min ago", "Mon 24 Nov"). */
  when: string
  unread: boolean
}
