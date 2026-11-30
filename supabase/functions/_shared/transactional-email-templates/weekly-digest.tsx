import * as React from 'npm:react@18.3.1'
import { Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'
import { RevvinShell, ctaButton, heading, paragraph } from './revvin-shell.tsx'

interface Stats { profile_views: number; referral_views: number; site_views?: number; quote_requests: number; referrals: number; new_reviews: number }
interface Props { businessName?: string; stats?: Stats; nextStep?: string | null; dashboardUrl?: string; unsubscribeUrl?: string }

const LINES: [keyof Stats, string][] = [
  ['profile_views', 'Marketplace profile views'],
  ['referral_views', 'Referral page views'],
  ['site_views', 'Website views'],
  ['quote_requests', 'Quote requests'],
  ['referrals', 'Referrals'],
  ['new_reviews', 'New reviews'],
]

// Real rows only. Lines that are zero are left out; with no activity at all we say so plainly.
const Email = ({ businessName, stats, nextStep, dashboardUrl, unsubscribeUrl }: Props) => {
  const shown = stats ? LINES.filter(([k]) => Number(stats[k]) > 0) : []
  return (
    <RevvinShell previewText="Your Revvin profile over the last 7 days." unsubscribeUrl={unsubscribeUrl}>
      <Text style={heading}>{businessName ? `${businessName} this week` : 'Your profile this week'}</Text>
      {shown.length === 0
        ? <Text style={paragraph}>No profile views, referrals, quote requests or reviews in the last 7 days.</Text>
        : <>
            <Text style={paragraph}>Here is what happened in the last 7 days.</Text>
            {shown.map(([k, label]) => <Text key={k} style={{ ...paragraph, margin: '0 0 6px' }}><strong>{Number(stats![k])}</strong> {label.toLowerCase()}</Text>)}
          </>}
      <Text style={{ ...paragraph, fontSize: '13px', color: '#64748b' }}>Views exclude bots and your own visits. Marketplace search counts are not included because they cannot yet be matched reliably to a trade and service area.</Text>
      {nextStep ? <Text style={paragraph}><strong>Next step:</strong> {nextStep}</Text> : null}
      {dashboardUrl ? <Text style={{ margin: '0 0 20px' }}>{ctaButton(dashboardUrl, 'Open my dashboard')}</Text> : null}
      <Text style={paragraph}>The Revvin team</Text>
    </RevvinShell>
  )
}

export const template = {
  component: Email,
  subject: (d: Record<string, any>) => (d.businessName ? `${d.businessName}: your profile this week` : 'Your profile this week'),
  displayName: 'Weekly profile digest',
  previewData: {
    businessName: 'Summit Roofing',
    stats: { profile_views: 4, referral_views: 2, site_views: 3, quote_requests: 1, referrals: 0, new_reviews: 0 },
    nextStep: 'Add 3 photos of your work. Fills the photo row on your marketplace profile.',
    dashboardUrl: 'https://revvin.co/dashboard',
    unsubscribeUrl: 'https://revvin.co/unsubscribe?token=sample',
  },
} satisfies TemplateEntry
