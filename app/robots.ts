import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:5000';
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin,
      },
    ],
    sitemap: new URL('/sitemap.xml', baseUrl).href,
  };
}
, '/admin/', '/internal,
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
, '/internal/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
