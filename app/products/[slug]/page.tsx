import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ProductCard from '@/components/ProductCard';
import ProductDetailContent from '@/components/ProductDetailContent';
import ProductDetailVisual from '@/components/ProductDetailVisual';
import { getDisplayHeroUrl, ProductDetailMedia, ProductHeroGallery } from '@/components/ProductMedia';
import { categories } from '@/lib/all-categories';
import { getBenefitModeEmoji, getBenefitModeLabel, getCategoryEmoji } from '@/lib/category-ui';
import { getProductDisplayTitle, isSameProductNameAndModel } from '@/lib/product-display';
import { getProductMedia } from '@/lib/product-images';
import { isSearchOnlyProduct } from '@/lib/product-visibility';
import {
  getBenefitMode,
  getCopays,
  getPriceSuffix,
  getPrimaryPriceLabel,
  publishedProducts,
  type Product,
} from '@/lib/products';

const formatter = new Intl.NumberFormat('ko-KR');

function selectRelatedProducts(product: Product, peers: Product[]): Product[] {
  const mode = getBenefitMode(product);
  const ordered = peers
    .filter((item) => item.category === product.category && !isSearchOnlyProduct(item) && item.status === 'ACTIVE')
    .sort((a, b) => getBenefitMode(a).localeCompare(getBenefitMode(b))
      || a.benefitPrice - b.benefitPrice || a.slug.localeCompare(b.slug));
  const currentIndex = ordered.findIndex((item) => item.slug === product.slug);
  const selected = new Map<string, Product>();
  const add = (item: Product | undefined) => {
    if (item && item.slug !== product.slug && selected.size < 4) selected.set(item.slug, item);
  };
  // Preserve links across the category, even when many products share a price.
  if (currentIndex >= 0 && ordered.length > 1) {
    add(ordered[(currentIndex + 1) % ordered.length]);
    add(ordered[(currentIndex + ordered.length - 1) % ordered.length]);
  }
  // Fill remaining slots with comparable benefit modes and nearby prices.
  const ranked = [...ordered].sort((a, b) =>
    Number(getBenefitMode(b) === mode) - Number(getBenefitMode(a) === mode)
    || Math.abs(a.benefitPrice - product.benefitPrice) - Math.abs(b.benefitPrice - product.benefitPrice)
    || Number(b.manufacturer === product.manufacturer) - Number(a.manufacturer === product.manufacturer)
    || a.slug.localeCompare(b.slug));
  for (const item of ranked) add(item);
  return [...selected.values()];
}

function searchTitleBase(product: Product) {
  const label = getProductDisplayTitle(product);
  const withCategory = label.includes(product.category) ? label : `${label} ${product.category}`;
  const mode = getBenefitMode(product);
  const modeText = mode === 'RENTAL' ? '대여' : mode === 'PURCHASE_OR_RENTAL' ? '구입·대여' : '구입';
  return `${withCategory} ${modeText}`;
}

function buildProductSearchMetadata(product: Product, catalog: Product[]) {
  const base = searchTitleBase(product);
  const duplicate = catalog.some((item) => item.slug !== product.slug && searchTitleBase(item) === base);
  const title = `${base}${duplicate ? ` (${product.benefitCode})` : ''} | 급여가격·본인부담금`;
  const suffix = getPriceSuffix(product);
  const copays = getCopays(product.benefitPrice);
  const core = `${base} (${product.benefitCode}) · ${product.manufacturer}. ${getPrimaryPriceLabel(product)} ${formatter.format(product.benefitPrice)}원${suffix}, 15% ${formatter.format(copays.copay15)}원${suffix} · 9% ${formatter.format(copays.copay9)}원${suffix} · 6% ${formatter.format(copays.copay6)}원${suffix}.`;
  const specs = [
    product.dimensions?.trim() ? `규격 ${product.dimensions.trim()}` : '',
    product.material?.trim() ? `재질 ${product.material.trim()}` : '',
    typeof product.weightKg === 'number' && Number.isFinite(product.weightKg) && product.weightKg > 0 ? `중량 ${product.weightKg}kg` : '',
  ].filter(Boolean);
  // Add whole verified facts only; do not truncate a measurement or infer missing specifications.
  let description = core;
  for (const spec of specs) {
    if (description.length + spec.length + 2 <= 170) description += ` ${spec}.`;
  }
  return { title, description };
}

export function generateStaticParams() {
  return publishedProducts.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = publishedProducts.find((item) => item.slug === slug);
  if (!product) return {};

  const displayTitle = getProductDisplayTitle(product);
  const media = getProductMedia(product);
  const { title, description } = buildProductSearchMetadata(product, publishedProducts);
  const heroUrl = getDisplayHeroUrl(product, media?.heroUrl);

  return {
    title,
    description,
    alternates: { canonical: `/products/${product.slug}` },
    robots: isSearchOnlyProduct(product) ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      title: `${displayTitle} | ${product.category}`,
      description,
      type: 'website',
      url: `/products/${product.slug}`,
      ...(heroUrl ? { images: [{ url: heroUrl, alt: `${displayTitle} 제품사진` }] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: `${displayTitle} | ${product.category}`,
      description,
      ...(heroUrl ? { images: [heroUrl] } : {}),
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = publishedProducts.find((item) => item.slug === slug);
  if (!product) notFound();

  const displayTitle = getProductDisplayTitle(product);
  const showModelBesideName = !isSameProductNameAndModel(product);
  const benefitMode = getBenefitMode(product);
  const copays = getCopays(product.benefitPrice);
  const priceSuffix = getPriceSuffix(product);
  const primaryPriceLabel = getPrimaryPriceLabel(product);
  const rentalCopays = product.rentalMonthlyPrice ? getCopays(product.rentalMonthlyPrice) : null;
  const category = categories.find((item) => item.name === product.category);
  const categoryPeers = publishedProducts.filter(
    (item) => item.category === product.category,
  );
  const relatedProducts = selectRelatedProducts(product, categoryPeers);
  const categoryPrices = categoryPeers.map((item) => item.benefitPrice);
  const categoryMinPrice = Math.min(...categoryPrices);
  const categoryMaxPrice = Math.max(...categoryPrices);
  const categoryPricePosition = categoryPeers.length > 1
    ? product.benefitPrice === categoryMinPrice
      ? '현재 공개 제품 중 급여가격이 가장 낮은 편입니다.'
      : product.benefitPrice === categoryMaxPrice
        ? '현재 공개 제품 중 급여가격이 가장 높은 편입니다.'
        : `현재 공개된 ${product.category} ${categoryPeers.length}개 중 중간 가격대에 해당합니다.`
    : '현재 이 품목에서 공개 중인 단일 검증 제품입니다.';
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:5000';
  const categoryUrl = category ? `${baseUrl}/categories/${category.slug}` : `${baseUrl}/products`;
  const productUrl = `${baseUrl}/products/${product.slug}`;
  const media = getProductMedia(product);
  // Use the same audited hero shown to visitors, not unrendered supplier detail sheets.
  const heroUrl = getDisplayHeroUrl(product, media?.heroUrl);
  const structuredImages = heroUrl ? [heroUrl] : [];
  const categoryEmoji = getCategoryEmoji(product.category);

  const additionalProperty = [
    { '@type': 'PropertyValue', name: '급여코드', value: product.benefitCode },
    { '@type': 'PropertyValue', name: '급여방식', value: getBenefitModeLabel(benefitMode) },
    { '@type': 'PropertyValue', name: primaryPriceLabel, value: `${product.benefitPrice} KRW${priceSuffix}` },
    { '@type': 'PropertyValue', name: `15% 본인부담금${priceSuffix}`, value: `${copays.copay15} KRW${priceSuffix}` },
    { '@type': 'PropertyValue', name: `9% 본인부담금${priceSuffix}`, value: `${copays.copay9} KRW${priceSuffix}` },
    { '@type': 'PropertyValue', name: `6% 본인부담금${priceSuffix}`, value: `${copays.copay6} KRW${priceSuffix}` },
  ];

  if (product.rentalMonthlyPrice && rentalCopays) {
    additionalProperty.push(
      { '@type': 'PropertyValue', name: '월 대여 급여가격', value: `${product.rentalMonthlyPrice} KRW/월` },
      { '@type': 'PropertyValue', name: '월 대여 15% 본인부담금', value: `${rentalCopays.copay15} KRW/월` },
      { '@type': 'PropertyValue', name: '월 대여 9% 본인부담금', value: `${rentalCopays.copay9} KRW/월` },
      { '@type': 'PropertyValue', name: '월 대여 6% 본인부담금', value: `${rentalCopays.copay6} KRW/월` },
    );
  }

  const productLd = benefitMode === 'RENTAL' ? null : {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${productUrl}#product`,
    name: displayTitle,
    model: product.model,
    brand: { '@type': 'Brand', name: product.manufacturer },
    manufacturer: { '@type': 'Organization', name: product.manufacturer },
    category: product.category,
    description: product.description,
    sku: product.benefitCode,
    url: productUrl,
    offers: {
      '@type': 'Offer',
      price: product.benefitPrice,
      priceCurrency: 'KRW',
      url: productUrl,
    },
    additionalProperty,
    ...(structuredImages.length > 0 ? { image: structuredImages } : {}),
  };

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '홈', item: baseUrl },
      { '@type': 'ListItem', position: 2, name: product.category, item: categoryUrl },
      { '@type': 'ListItem', position: 3, name: displayTitle, item: productUrl },
    ],
  };

  return (
    <section className="section">
      {productLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productLd).replace(/</g, '\\u003c') }} />}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd).replace(/</g, '\\u003c') }} />

      <nav aria-label="breadcrumb" className="muted" style={{ marginBottom: 16 }}>
        <Link href="/">홈</Link> · {category ? <Link href={`/categories/${category.slug}`}>{product.category}</Link> : <Link href="/products">복지용구</Link>} · <span>{displayTitle}</span>
      </nav>

      <div className="product-detail-hero">
        <ProductHeroGallery product={product} />
        <div className="product-detail-copy">
          <div className="detail-badges">
            <span className="category-chip"><span aria-hidden="true">{categoryEmoji}</span>{product.category}</span>
            <span className={`benefit-mode-badge mode-${benefitMode.toLowerCase()}`}>
              <span aria-hidden="true">{getBenefitModeEmoji(benefitMode)}</span>{getBenefitModeLabel(benefitMode)}
            </span>
          </div>
          <h1>
            {product.name}
            {showModelBesideName && <span className="muted"> {product.model}</span>}
          </h1>
          <p>{product.description}</p>
          <div className="product-price-highlight">
            <span>{benefitMode === 'RENTAL' ? '월 일반 본인부담금 15%' : '일반 본인부담금 15%'}</span>
            <strong>{formatter.format(copays.copay15)}원{priceSuffix}</strong>
            <small>감경 9% {formatter.format(copays.copay9)}원{priceSuffix} · 감경 6% {formatter.format(copays.copay6)}원{priceSuffix}</small>
          </div>
          <div className="product-quick-info">
            <span>급여방식 <strong>{getBenefitModeLabel(benefitMode)}</strong></span>
            <span>급여코드 <strong>{product.benefitCode}</strong></span>
            <span>제조·공급사 <strong>{product.manufacturer}</strong></span>
            <span>유통상태 <strong>정상 유통 확인</strong></span>
          </div>
        </div>
      </div>

      <ProductDetailVisual product={product} />
      <ProductDetailMedia product={product} />
      <ProductDetailContent product={product} />

      <div className="content-card" style={{ marginTop: 28 }}>
        <h2>{getBenefitModeEmoji(benefitMode)} {benefitMode === 'RENTAL' ? '월 대여 본인부담금' : '본인부담금'}</h2>
        <p className="muted">사이트에서는 0%를 제외하고 15%·9%·6% 기준만 표시합니다.</p>
        <table className="price-table">
          <tbody>
            <tr><th>{primaryPriceLabel}</th><td>{formatter.format(product.benefitPrice)}원{priceSuffix}</td></tr>
            <tr><th>일반 15%</th><td><strong>{formatter.format(copays.copay15)}원{priceSuffix}</strong></td></tr>
            <tr><th>감경 9%</th><td><strong>{formatter.format(copays.copay9)}원{priceSuffix}</strong></td></tr>
            <tr><th>감경 6%</th><td><strong>{formatter.format(copays.copay6)}원{priceSuffix}</strong></td></tr>
          </tbody>
        </table>
      </div>

      {product.rentalMonthlyPrice && rentalCopays && (
        <div className="content-card" style={{ marginTop: 20 }}>
          <h2>🔁 월 대여 시 본인부담금</h2>
          <table className="price-table">
            <tbody>
              <tr><th>월 대여 급여가격</th><td>{formatter.format(product.rentalMonthlyPrice)}원/월</td></tr>
              <tr><th>일반 15%</th><td><strong>{formatter.format(rentalCopays.copay15)}원/월</strong></td></tr>
              <tr><th>감경 9%</th><td><strong>{formatter.format(rentalCopays.copay9)}원/월</strong></td></tr>
              <tr><th>감경 6%</th><td><strong>{formatter.format(rentalCopays.copay6)}원/월</strong></td></tr>
            </tbody>
          </table>
        </div>
      )}

      <div className="content-card" style={{ marginTop: 20 }}>
        <h2>{categoryEmoji} 같은 {product.category} 안에서 비교하면</h2>
        <p>
          현재 공개 중인 {product.category}은(는) {categoryPeers.length}개이며,
          급여가격 범위는 {formatter.format(categoryMinPrice)}원{priceSuffix}부터 {formatter.format(categoryMaxPrice)}원{priceSuffix}입니다.
          {' '}{displayTitle}의 {primaryPriceLabel}은 {formatter.format(product.benefitPrice)}원{priceSuffix}으로, {categoryPricePosition}
        </p>
        <p className="muted">
          가격만으로 선택하지 말고 규격·중량·재질·사용환경과 실제 본인부담금을 함께 비교하세요.
        </p>
      </div>

      <div className="content-card" style={{ marginTop: 20 }}>
        <h2>{categoryEmoji} 제품 상세정보</h2>
        <table className="price-table">
          <tbody>
            <tr><th>급여방식</th><td>{getBenefitModeLabel(benefitMode)}</td></tr>
            <tr><th>제조·공급사</th><td>{product.manufacturer}</td></tr>
            <tr><th>모델명</th><td>{product.model}</td></tr>
            <tr><th>급여코드</th><td>{product.benefitCode}</td></tr>
            {product.material && <tr><th>재질</th><td>{product.material}</td></tr>}
            {product.dimensions && <tr><th>규격</th><td>{product.dimensions}</td></tr>}
            {product.weightKg !== undefined && <tr><th>중량</th><td>{product.weightKg}kg</td></tr>}
            {product.purchaseCycleYears && <tr><th>사용 가능 햇수</th><td>{product.purchaseCycleYears}년</td></tr>}
            {product.maxQuantityPerCycle !== undefined && <tr><th>급여한도</th><td>최대 {product.maxQuantityPerCycle}개</td></tr>}
            <tr><th>유통상태</th><td><strong>정상 유통 확인</strong></td></tr>
            <tr><th>최종 확인일</th><td>{product.sourceCheckedAt}</td></tr>
          </tbody>
        </table>
      </div>

      {relatedProducts.length > 0 && (
        <div style={{ marginTop: 28 }}>
          <h2>{categoryEmoji} 같은 {product.category} 제품 비교</h2>
          <div className="product-list">
            {relatedProducts.map((item) => <ProductCard product={item} key={item.slug} />)}
          </div>
        </div>
      )}

      <div className="content-card" style={{ marginTop: 28 }}>
        <h2>검증 기록</h2>
        <p className="muted">유통 상태와 급여코드·급여가격을 교차 확인한 기록입니다.</p>
        <ul>
          {product.verificationSources.map((source) => (
            <li key={source.url} style={{ marginBottom: 10 }}>
              <a href={source.url} target="_blank" rel="noreferrer">{source.label}</a>
              <span className="muted"> · {source.checkedAt}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
