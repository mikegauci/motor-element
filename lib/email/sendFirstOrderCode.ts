import { getResend, reportEmailFailure } from './resend'
import {
  button,
  emailFrom,
  emailReplyTo,
  escapeHtml,
  link,
  mutedParagraph,
  paragraph,
  renderLayout,
  siteUrl,
} from './layout'
import { FIRST_ORDER_PERCENT_OFF } from '@/lib/conversion/offer'
import { marketingFooterHtml, marketingFooterText } from './templates/marketingEmails'
import {
  hasUnsubscribeSecret,
  listUnsubscribeHeaders,
  unsubscribePageUrl,
} from '@/lib/marketing/unsubscribeToken'
import { SUPPORT_EMAIL } from '@/lib/shop/siteInfo'

const DATE_FORMAT = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

function codeLine(code: string) {
  return `<p style="margin:0 0 20px;font-family:'SFMono-Regular',Menlo,Consolas,monospace;font-size:18px;font-weight:700;letter-spacing:0.08em;color:#0A0A0A;">${escapeHtml(code)}</p>`
}

function plainLink(url: string) {
  return `<p style="margin:-12px 0 20px;font-size:13px;line-height:1.6;word-break:break-all;">${link(url, url)}</p>`
}

function savedCodeUrl(code: string) {
  return `${siteUrl()}/products?code=${encodeURIComponent(code)}`
}

const SIGNUP_REASON = "You're getting this because you asked for a first-order code on motorelement.com."

function renderFirstOrderEmail({ to, code, expiresAt }: { to: string; code: string; expiresAt: Date }) {
  const unsubscribeUrl = hasUnsubscribeSecret() ? unsubscribePageUrl(to) : null
  const expires = DATE_FORMAT.format(expiresAt)
  const url = savedCodeUrl(code)
  const heading = 'Your Motor Element code'
  const intro = `Thanks for signing up. Here's your code. It takes ${FIRST_ORDER_PERCENT_OFF}% off your first order and works once, until ${expires}.`
  const howTo =
    'Open the shop with the link below and the code is added at checkout for you. You can also type it in yourself.'
  const bodyHtml = [
    paragraph(intro),
    codeLine(code),
    paragraph(howTo),
    button('Open the shop', url),
    plainLink(url),
    mutedParagraph(
      unsubscribeUrl
        ? "We'll occasionally email you about new designs and drops. You can unsubscribe at any time with the link below."
        : `${SIGNUP_REASON} We'll occasionally email you about new designs and drops; reply to unsubscribe at any time.`
    ),
  ].join('')

  return {
    subject: `Your Motor Element code: ${code}`,
    html: renderLayout({
      preheader: `Here's the code you asked for: ${code}. It works until ${expires}.`,
      heading,
      bodyHtml,
      ...(unsubscribeUrl && { footerHtml: marketingFooterHtml(unsubscribeUrl, SIGNUP_REASON) }),
    }),
    text: [
      heading,
      '',
      intro,
      '',
      code,
      '',
      howTo,
      url,
      unsubscribeUrl ? marketingFooterText(unsubscribeUrl, SIGNUP_REASON) : '',
    ].join('\n'),
  }
}

export async function sendFirstOrderCode(input: {
  to: string
  code: string
  expiresAt: Date
}): Promise<{ id: string | null; error: string | null }> {
  const email = renderFirstOrderEmail(input)
  try {
    const { data, error } = await getResend().emails.send({
      from: emailFrom(),
      to: input.to,
      replyTo: emailReplyTo(),
      subject: email.subject,
      html: email.html,
      text: email.text,
      ...(hasUnsubscribeSecret() && { headers: listUnsubscribeHeaders(input.to, SUPPORT_EMAIL) }),
    })
    if (error) {
      await reportEmailFailure('first_order_code', error)
      return { id: null, error: error.message }
    }
    return { id: data?.id ?? null, error: null }
  } catch (err) {
    await reportEmailFailure('first_order_code', err)
    return { id: null, error: err instanceof Error ? err.message : String(err) }
  }
}

export async function addSignupContact(email: string): Promise<string | null> {
  const segmentId = process.env.RESEND_SIGNUP_SEGMENT_ID
  const resend = getResend()
  const created = await resend.contacts.create({ email, unsubscribed: false })
  if (created.error && !/already exists/i.test(created.error.message)) {
    throw new Error(`contact: ${created.error.message}`)
  }
  if (segmentId) {
    const added = await resend.contacts.segments.add({ email, segmentId })
    if (added.error) throw new Error(`segment: ${added.error.message}`)
  }
  return created.data?.id ?? null
}
