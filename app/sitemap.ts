import type { MetadataRoute } from 'next';
import { categories } from '@/lib/all-categories';
import { CATALOG_PAGE_SIZE, filterBrowseProducts } from '@/lib/product-visibility';
import { publishedProducts } from '@/lib/products';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:5000';
  const indexableProducts = filterBrowseProducts(publishedProducts);
  const totalPages = Math.max(1, Math.ceil(indexableProducts.length / CATALOG_PAGE_SIZE));

  const paths = [
    '/',
    '/products',
    '/consult',
    '/guide/welfare-equipment',
    '/guide/copay',
    ...Array.from({ length: totalPages - 1 }, (_, index) => `/products?page=${index + 2}`),
    ...categories.filter((category) => indexableProducts.some((product) => product.category === category.name))
      .map((category) => `/categories/${category.slug}`),
    ...indexableProducts.map((product) => `/products/${product.slug}`),
  ];

  if (['WAG02', 'SPORTY'].every((model) => indexableProducts.some((product) => product.model === model))) {
    paths.push('/compare/wag02-vs-sporty');
  }

  // A catalog verification date is not necessarily the page's last substantive modification.
  // Omit lastModified until a reliable content-change timestamp is available.
  return [...new Set(paths.map((path) => new URL(path, baseUrl).href))]
    .map((url) => ({ url }));
}
