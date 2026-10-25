export const messagesPage = {
  title: "Messages",
  intro: "Messages sent through the contact form on the website, newest first.",
  nounPlural: "messages",
  searchLabel: "Search messages",
  searchPlaceholder: "Name, email, phone, subject or words in the message",
  empty: "No messages yet. New messages from the contact form will show up here.",
  noMatch: (query: string) =>
    `No messages match “${query}”. Try a different name, email, phone number or word.`,
  noSubject: "No subject",
  columns: { from: "From", subject: "Subject", message: "Message", received: "Received" },
};

export const messageDetail = {
  back: "All messages",
  fields: { name: "Name", email: "Email", phone: "Phone", received: "Received" },
  none: "Not given",
  replyByEmail: "Reply by email",
  whatsapp: "WhatsApp",
  call: "Call",
  messageHeading: "Message",
  handled: "Handled",
  markHandled: "Mark as handled",
  saving: "Saving…",
};
