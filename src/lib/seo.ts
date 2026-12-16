import type { Metadata } from 'next';
import type { Locale } from './locale';
import { getLocalizedProduct, type Product } from '@/data/products';

export const SITE_URL = 'https://www.yurigloweg.com';
export const GOOGLE_SITE_VERIFICATION = 'Znm7Z7JfOmTOf43V3ypyW-3RzYXgWQyvBjHE4UzjggQ';

export function getLocalizedPath(locale: Locale, path: string): string {
  const normalized = path === '/' ? '' : path.startsWith('/') ? path : `/${path}`;
  if (locale === 'en') {
    return `/en${normalized}` || '/en';
  }
  return normalized || '/';
}

export function getLocalizedUrl(locale: Locale, path: string): string {
  return `${SITE_URL}${getLocalizedPath(locale, path)}`;
}

export function getLocaleLanguageLinks(path: string): {
  'ar-EG': string;
  en: string;
  'x-default': string;
} {
  const arUrl = getLocalizedUrl('ar', path);
  const enUrl = getLocalizedUrl('en', path);

  return {
    'ar-EG': arUrl,
    en: enUrl,
    'x-default': arUrl,
  };
}

export function buildLocaleAlternates(locale: Locale, path: string): NonNullable<Metadata['alternates']> {
  const languages = getLocaleLanguageLinks(path);

  return {
    canonical: locale === 'en' ? languages.en : languages['ar-EG'],
    languages,
  };
}

export function toAbsoluteImageUrl(imageUrl: string): string {
  if (!imageUrl) return `${SITE_URL}/hero.jpg`;
  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
    return imageUrl;
  }
  return `${SITE_URL}${imageUrl.startsWith('/') ? imageUrl : `/${imageUrl}`}`;
}

export function getRootLayoutMetadata(locale: Locale): Metadata {
  const isEn = locale === 'en';
  const defaultTitle = isEn
    ? 'Yuri Glow - Authentic Korean Skincare Products in Egypt'
    : 'Yuri Glow - مستحضرات العناية بالبشرة الكورية الأصلية في مصر';
  const description = isEn
    ? 'Discover authentic Korean skincare & haircare products in Egypt at Yuri Glow. Shop Korean serums, creams, cleansers, and eye care with nationwide delivery.'
    : 'اكتشفي سر جمالك مع أفضل منتجات العناية بالبشرة الكورية الأصلية في مصر (Yuri Glow). تسوقي الآن أحدث صيحات الجمال الكوري، كريمات، سيروم، وغسول كوري بأفضل الأسعار.';

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      template: '%s | Yuri Glow',
      default: defaultTitle,
    },
    description,
    keywords: isEn
      ? [
          'Yuri Glow',
          'Korean skincare Egypt',
          'K-Beauty Egypt',
          'Korean serum',
          'Korean moisturizer',
          'Korean sunscreen Egypt',
          'authentic Korean cosmetics',
        ]
      : [
          'يوري جلو',
          'Yuri Glow',
          'عناية بالبشرة',
          'منتجات كورية',
          'تجميل كوري',
          'سيروم كوري',
          'مستحضرات كورية في مصر',
          'سكين كير كوري',
          'كريم الحلزون',
          'كوريا',
        ],
    openGraph: {
      title: isEn
        ? 'Yuri Glow - Authentic Korean Skincare in Egypt'
        : 'Yuri Glow - مستحضرات العناية بالبشرة الكورية',
      description,
      url: getLocalizedUrl(locale, '/'),
      siteName: 'Yuri Glow Egypt',
      images: [
        {
          url: '/hero.jpg',
          width: 1200,
          height: 630,
          alt: isEn
            ? 'Yuri Glow - Korean Skincare Store in Egypt'
            : 'Yuri Glow - مستحضرات التجميل الكورية',
        },
      ],
      locale: isEn ? 'en_US' : 'ar_EG',
      alternateLocale: isEn ? ['ar_EG'] : ['en_US'],
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: isEn
        ? 'Yuri Glow - Authentic Korean Skincare in Egypt'
        : 'Yuri Glow - مستحضرات العناية بالبشرة الكورية',
      description,
      images: ['/hero.jpg'],
    },
    verification: {
      google: GOOGLE_SITE_VERIFICATION,
    },
  };
}

export type StaticSeoPageKey =
  | 'home'
  | 'products'
  | 'bundles'
  | 'about'
  | 'contact'
  | 'privacy-policy'
  | 'return-policy'
  | 'wishlist';

const STATIC_PAGE_SEO: Record<
  StaticSeoPageKey,
  {
    path: string;
    ar: { title?: string; description: string };
    en: { title?: string; description: string };
    noIndex?: boolean;
  }
> = {
  home: {
    path: '/',
    ar: {
      description:
        'اكتشفي سر جمالك مع أفضل منتجات العناية بالبشرة الكورية الأصلية في مصر (Yuri Glow). تسوقي الآن أحدث صيحات الجمال الكوري، كريمات، سيروم، وغسول كوري بأفضل الأسعار.',
    },
    en: {
      description:
        'Discover authentic Korean skincare & haircare products in Egypt at Yuri Glow. Shop Korean serums, creams, cleansers, and eye care with fast delivery across Egypt.',
    },
  },
  products: {
    path: '/products',
    ar: {
      title: 'تسوق جميع منتجات العناية بالبشرة الكورية',
      description:
        'تصفحي مجموعتنا الكاملة من منتجات العناية بالبشرة والشعر الكورية الأصلية، سيروم، كريمات، ماسكات وغسول في مصر من يوري جلو.',
    },
    en: {
      title: 'Shop All Korean Skincare & Haircare Products',
      description:
        'Browse our complete collection of authentic Korean skincare and haircare products in Egypt, including serums, creams, cleansers, and masks at Yuri Glow.',
    },
  },
  bundles: {
    path: '/bundles',
    ar: {
      title: 'مجموعات العناية والروتين الكورية (خصم 5% إضافي)',
      description:
        'تسوقي مجموعات العناية والروتين الكورية المتكاملة (باندلز وروتينز) من يوري جلو بخصم 5% إضافي على أسعار القطع الفردية.',
    },
    en: {
      title: 'Skincare & Haircare Bundles & Routines (Extra 5% Off)',
      description:
        'Shop curated Korean skincare and haircare bundles and complete routines at Yuri Glow with an extra 5% discount off individual prices.',
    },
  },
  about: {
    path: '/about',
    ar: {
      title: 'من نحن',
      description:
        'تعرفي على قصة يوري جلو، وجهتك الأولى لمنتجات العناية بالبشرة والشعر الكورية الأصلية في مصر.',
    },
    en: {
      title: 'About Us',
      description:
        'Learn about Yuri Glow, your trusted destination for 100% authentic Korean skincare and beauty products in Egypt.',
    },
  },
  contact: {
    path: '/contact',
    ar: {
      title: 'اتصل بنا',
      description:
        'تواصلي مع فريق يوري جلو للاستفسار عن منتجات العناية بالبشرة الكورية وطلباتك في مصر.',
    },
    en: {
      title: 'Contact Us',
      description:
        'Get in touch with the Yuri Glow team for skincare recommendations and order inquiries in Egypt.',
    },
  },
  'privacy-policy': {
    path: '/privacy-policy',
    ar: {
      title: 'سياسة الخصوصية',
      description: 'تعرفي على كيفية حماية بياناتك الشخصية وخصوصيتك في متجر Yuri Glow.',
    },
    en: {
      title: 'Privacy Policy',
      description: 'Learn how Yuri Glow collects, uses, and protects your personal information.',
    },
  },
  'return-policy': {
    path: '/return-policy',
    ar: {
      title: 'سياسة الاسترجاع والاستبدال',
      description:
        'تعرفي على سياسة الاسترجاع والاستبدال الخاصة بمتجر Yuri Glow لضمان تجربة تسوق آمنة.',
    },
    en: {
      title: 'Return & Exchange Policy',
      description:
        'Read Yuri Glow return and exchange policy for safe and reliable online shopping in Egypt.',
    },
  },
  wishlist: {
    path: '/wishlist',
    ar: {
      title: 'المفضلة',
      description: 'قائمة منتجاتك المفضلة من Yuri Glow.',
    },
    en: {
      title: 'Wishlist',
      description: 'Your saved favorite Korean skincare products at Yuri Glow.',
    },
    noIndex: true,
  },
};

export function getPageMetadata(key: StaticSeoPageKey, locale: Locale): Metadata {
  const entry = STATIC_PAGE_SEO[key];
  const copy = entry[locale];
  const metadata: Metadata = {
    ...(copy.title ? { title: copy.title } : {}),
    description: copy.description,
    alternates: buildLocaleAlternates(locale, entry.path),
    openGraph: {
      ...(copy.title ? { title: `${copy.title} | Yuri Glow` } : {}),
      description: copy.description,
      url: getLocalizedUrl(locale, entry.path),
      locale: locale === 'en' ? 'en_US' : 'ar_EG',
    },
  };

  if (entry.noIndex) {
    metadata.robots = { index: false, follow: true };
  }

  return metadata;
}

export function buildHomeJsonLd(locale: Locale) {
  const isEn = locale === 'en';
  const searchTarget = `${getLocalizedUrl(locale, '/products')}?q={search_term_string}`;

  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Store',
      name: 'Yuri Glow',
      alternateName: 'يوري جلو',
      url: SITE_URL,
      logo: `${SITE_URL}/logo.png`,
      image: `${SITE_URL}/hero.jpg`,
      description: isEn
        ? 'Authentic Korean skincare and haircare online store in Egypt.'
        : 'متجر إلكتروني مصري متخصص في منتجات العناية بالبشرة والشعر الكورية الأصلية.',
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Cairo',
        addressCountry: 'EG',
      },
      areaServed: {
        '@type': 'Country',
        name: 'Egypt',
      },
      telephone: '+201505432061',
      sameAs: [
        'https://instagram.com/yuri.glow.eg',
        'https://tiktok.com/@yuri.glow.eg',
        'https://facebook.com/yuriglowegy',
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'Yuri Glow',
      url: getLocalizedUrl(locale, '/'),
      inLanguage: isEn ? 'en' : 'ar-EG',
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: searchTarget,
        },
        'query-input': 'required name=search_term_string',
      },
    },
  ];
}

export function buildProductJsonLd(
  rawProduct: Product,
  reviews: Array<{ rating?: number }>,
  locale: Locale,
  productSlug: string
) {
  const product = getLocalizedProduct(rawProduct, locale);
  const productUrl = getLocalizedUrl(locale, `/products/${productSlug}`);

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: [rawProduct.image, ...(rawProduct.gallery_images || [])]
      .filter(Boolean)
      .map(toAbsoluteImageUrl),
    description: product.description,
    sku: `YG-${rawProduct.id}`,
    inLanguage: locale === 'en' ? 'en' : 'ar-EG',
    brand: {
      '@type': 'Brand',
      name: 'Yuri Glow',
    },
    offers: {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: 'EGP',
      price: rawProduct.price,
      priceValidUntil: '2027-12-31',
      validFrom: rawProduct.created_at
        ? new Date(rawProduct.created_at).toISOString().split('T')[0]
        : '2024-01-01',
      itemCondition: 'https://schema.org/NewCondition',
      availability:
        rawProduct.stock_quantity !== undefined &&
        rawProduct.stock_quantity !== null &&
        rawProduct.stock_quantity <= 0
          ? 'https://schema.org/OutOfStock'
          : 'https://schema.org/InStock',
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingRate: {
          '@type': 'MonetaryAmount',
          value: 80,
          currency: 'EGP',
        },
        shippingDestination: {
          '@type': 'DefinedRegion',
          addressCountry: 'EG',
        },
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: {
            '@type': 'QuantitativeValue',
            minValue: 1,
            maxValue: 2,
            unitCode: 'DAY',
          },
          transitTime: {
            '@type': 'QuantitativeValue',
            minValue: 2,
            maxValue: 4,
            unitCode: 'DAY',
          },
        },
      },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'EG',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 14,
        returnMethod: 'https://schema.org/ReturnByMail',
        returnFees: 'https://schema.org/ReturnFeesCustomerResponsibility',
        url: getLocalizedUrl(locale, '/return-policy'),
      },
    },
    ...(reviews && reviews.length > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: (
              reviews.reduce((acc, r) => acc + (r.rating || 5), 0) / reviews.length
            ).toFixed(1),
            reviewCount: reviews.length,
          },
        }
      : {}),
  };
}
