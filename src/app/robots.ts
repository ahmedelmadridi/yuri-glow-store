import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin',
        '/admin/*',
        '/api',
        '/api/*',
        '/ar',
        '/ar/*',
        '/checkout',
        '/checkout/*',
        '/en/checkout',
        '/en/checkout/*',
        '/cart',
        '/en/cart',
        '/wishlist',
        '/en/wishlist',
        '/track',
        '/en/track',
      ],
    },
    sitemap: 'https://www.yurigloweg.com/sitemap.xml',
  };
}
