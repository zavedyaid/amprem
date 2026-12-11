import Head from 'next/head'
import type { ReactNode } from 'react'

export const FONT_HREF =
  'https://fonts.googleapis.com/css2?family=Anton&family=DM+Mono:wght@400;500&family=Nunito:wght@400;600;700&family=Zen+Kaku+Gothic+New:wght@400;500;700;900&display=swap'

type Meta = {
  title: string
  description: string
  ogImage: string
  ogAlt: string
  twitterDescription?: string
}

type Props = {
  meta: Meta
  /** '' = home, 'docs', 'statushd' */
  variant?: '' | 'docs' | 'statushd'
  children: ReactNode
}

const SITE = 'https://am.zavedya.id'

/** Head + favicon/manifest/font untuk semua halaman (pengganti <head> di HTML lama). */
export default function Shell({ meta, variant = '', children }: Props) {
  const path = variant === 'docs' ? '/docs' : variant === 'statushd' ? '/statushd' : '/'
  return (
    <>
      <Head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content={variant === 'statushd' ? '#f02719' : '#f8f6f1'} />
        <link rel="icon" href="/favicon.ico" sizes="48x48 32x32 16x16" />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/site.webmanifest" />
        <title>{meta.title}</title>
        <meta name="description" content={meta.description} />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="am activate by zavedya" />
        <meta property="og:title" content={meta.title} />
        <meta property="og:description" content={meta.description} />
        <meta property="og:url" content={SITE + path} />
        <meta property="og:image" content={SITE + meta.ogImage} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content={meta.ogAlt} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={meta.title} />
        <meta name="twitter:description" content={meta.twitterDescription || meta.description} />
        <meta name="twitter:image" content={SITE + meta.ogImage} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href={FONT_HREF} rel="stylesheet" />
      </Head>
      {children}
    </>
  )
}
