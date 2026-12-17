import type { NextConfig } from 'next'

const r2PublicUrl = process.env.NEXT_PUBLIC_R2_PUBLIC_URL
let r2Hostname: string | null = null

if (r2PublicUrl) {
  let parsed: URL
  try {
    parsed = new URL(r2PublicUrl)
  } catch {
    throw new Error(
      `NEXT_PUBLIC_R2_PUBLIC_URL inválida: "${r2PublicUrl}" não é uma URL válida (esperado https://...)`,
    )
  }
  if (parsed.protocol !== 'https:' || !parsed.hostname) {
    throw new Error(
      `NEXT_PUBLIC_R2_PUBLIC_URL inválida: "${r2PublicUrl}" deve ser uma URL https:// com hostname`,
    )
  }
  r2Hostname = parsed.hostname
}

// Rotas em português para SEO/UX, pastas em inglês para organização do código.
// Ex: /projetos → src/app/(public)/projects/, /animais → src/app/(public)/animals/
const nextConfig: NextConfig = {
  // @react-pdf/renderer deve rodar como pacote externo no Node runtime
  // (see diegomura/react-pdf#3285 — reconciler precisa resolver seu próprio react).
  serverExternalPackages: ['@react-pdf/renderer'],
  async rewrites() {
    return [
      { source: '/projetos', destination: '/projects' },
      { source: '/projetos/:path*', destination: '/projects/:path*' },
      { source: '/contato', destination: '/contact' },
      { source: '/sobre', destination: '/about' },
      { source: '/areas', destination: '/areas' },
      { source: '/areas/:path*', destination: '/areas/:path*' },
      { source: '/transparencia', destination: '/transparency' },
      { source: '/transparencia/:path*', destination: '/transparency/:path*' },
      { source: '/doacoes', destination: '/donations' },
      { source: '/animais', destination: '/animals' },
      { source: '/animais/:path*', destination: '/animals/:path*' },
      { source: '/blog', destination: '/blog' },
      { source: '/blog/:path*', destination: '/blog/:path*' },
    ]
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'source.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'i.pravatar.cc',
      },
      {
        protocol: 'https',
        hostname: 'cdn.shadcnstudio.com',
      },
      {
        protocol: 'https',
        hostname: 'placehold.co',
      },
      {
        protocol: 'https',
        hostname: 'api.dicebear.com',
      },
        {
          protocol: 'https',
          hostname: 'cdn.ascesa.org',
        },
        ...(r2Hostname
          ? [
              {
                protocol: 'https' as const,
                hostname: r2Hostname,
              },
            ]
          : []),
    ],
  },
}

export default nextConfig
