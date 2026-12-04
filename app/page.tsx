import Link from 'next/link';
import CopayCalculator from '@/components/CopayCalculator';
import ProductCard from '@/components/ProductCard';
import { ProductImage } from '@/components/ProductMedia';
import { categories } from '@/lib/all-categories';
import { getCategoryEmoji } from '@/lib/category-ui';
import { filterBrowseProducts } from '@/lib/product-visibility';
import { getBenefitMode, publishedProducts, type Product } from '@/lib/products';

const featuredCategories = ['adult-walker', 'shower-chair', 'manual-wheelchair', 'electric-bed', 'safety-handle', 'pressure-cushion'];
const needs = [
  { icon: '👣', title: '걷기가 힘들어요', links: [['adult-walker', '성인용보행기'], ['cane', '지팡이']] },
  { icon: '🛁', title: '목욕이 불편해요', links: [['shower-chair', '목욕의자'], ['safety-handle', '안전손잡이']] },
  { icon: '♿', title: '이동이 어려워요', links: [['manual-wheelchair', '수동휠체어'], ['indoor-ramp', '실내용 경사로']] },
  { icon: '🛏', title: '누워 있는 시간이 많아요', links: [['electric-bed', '전동침대'], ['pressure-mattress', '욕창예방매트리스']] },
];

function featuredProducts(products: Product[], categoryOrder: string[], limit: number) {
  const selected = new Map<string, Product>();
  for (const slug of categoryOrder) {
    const category = categories.find((item) => item.slug === slug);
    const product = products.find((item) => item.category === category?.name);
    if (product && selected.size < limit) selected.set(product.slug, product);
  }
  for (const product of products) {
    if (selected.size >= limit) break;
    selected.set(product.slug, product);
  }
  return [...selected.values()];
}

export default function HomePage() {
  const browseProducts = filterBrowseProducts(publishedProducts);
  const purchaseProducts = browseProducts.filter((product) => getBenefitMode(product) === 'PURCHASE');
  const rentalProducts = browseProducts.filter((product) => getBenefitMode(product) === 'RENTAL');
  const mixedProducts = browseProducts.filter((product) => getBenefitMode(product) === 'PURCHASE_OR_RENTAL');
  const activeCategories = categories.filter((category) => browseProducts.some((product) => product.category === category.name));
  const orderedCategories = [...activeCategories].sort((a, b) => {
    const rank = (slug: string) => featuredCategories.includes(slug) ? featuredCategories.indexOf(slug) : featuredCategories.length;
    return rank(a.slug) - rank(b.slug);
  });
  const heroProduct = purchaseProducts.find((product) => product.category === '성인용보행기') ?? browseProducts[0];
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:5000';
  const websiteLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: '아톰케어랩 복지용구',
    url: baseUrl,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${baseUrl}/products?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };

  return (
    <div className="aw-home">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteLd).replace(/</g, '\\u003c') }} />
      <section className="aw-hero aw-shell" aria-labelledby="aw-home-title">
        <div className="aw-hero-copy">
          <p className="eyebrow">BETTER CARE, BETTER LIFE</p>
          <h1 id="aw-home-title">편안한 일상을 위한<br />우리 가족의 복지용구</h1>
          <p>장기요양 복지용구 검색부터 제품 비교, 본인부담금 확인까지 한곳에서.</p>
          <div className="aw-actions">
            <Link href="/consult" className="button primary">나에게 맞는 제품 찾기</Link>
            <Link href="#contact" className="button secondary">전문 상담 신청</Link>
          </div>
          <p className="aw-hero-count">공개 상품 {browseProducts.length}개 · 품목별 검색과 비교</p>
        </div>
        {heroProduct && <div className="aw-hero-visual">
          <div className="aw-hero-photo"><ProductImage product={heroProduct} variant="detail" /></div>
          <Link href={`/products/${heroProduct.slug}`} className="aw-hero-caption">
            <span>일상에 필요한 보행 보조</span><strong>{heroProduct.name} 제품 보기 →</strong>
          </Link>
        </div>}
      </section>

      <nav className="aw-quick aw-shell" aria-label="복지용구 빠른 메뉴">
        {[
          ['🛒', '구입 제품', '#purchase', purchaseProducts.length + '개'],
          ['🛏', '대여 제품', '#rental', rentalProducts.length + '개'],
          ['⇄', '제품 비교', '/compare', '규격·가격 비교'],
          ['₩', '부담금 계산', '#calculator', '15%·9%·6%'],
        ].map(([icon, title, href, detail]) => <Link key={title} href={href} className="aw-quick-card">
          <span className="aw-icon" aria-hidden="true">{icon}</span><div><strong>{title}</strong><small>{detail}</small></div>
        </Link>)}
      </nav>

      <section className="aw-shell aw-section" aria-labelledby="aw-needs-title">
        <div className="aw-heading"><div><p className="eyebrow">FIND YOUR CARE</p><h2 id="aw-needs-title">어떤 도움이 필요하세요?</h2><p>불편한 상황에 맞는 복지용구를 찾아보세요.</p></div></div>
        <div className="aw-needs-grid">
          {needs.map((need) => <article key={need.title} className="aw-need">
            <span className="aw-icon" aria-hidden="true">{need.icon}</span>
            <h3>{need.title}</h3>
            <div className="aw-need-links">{need.links.filter(([slug]) => activeCategories.some((category) => category.slug === slug)).map(([slug, label]) => <Link key={slug} href={`/categories/${slug}`}>{label} →</Link>)}</div>
          </article>)}
        </div>
      </section>

      <section className="aw-tint" id="categories">
        <div className="aw-shell aw-section">
          <div className="aw-heading"><div><p className="eyebrow">CATEGORY</p><h2>품목별 복지용구</h2><p>현재 공개 중인 제품을 품목별로 확인하세요.</p></div><Link className="aw-more" href="/products">전체 제품 보기 →</Link></div>
          <div className="aw-category-grid">
            {orderedCategories.map((category) => {
              const products = browseProducts.filter((product) => product.category === category.name);
              return <Link className="aw-category" key={category.slug} href={`/categories/${category.slug}`}>
                {products[0] ? <ProductImage product={products[0]} /> : <span aria-hidden="true">{getCategoryEmoji(category.name)}</span>}
                <strong>{category.name}</strong><small>제품 {products.length}개</small>
              </Link>;
            })}
          </div>
          <Link className="button secondary aw-all" href="/products">전체 복지용구 제품 보기</Link>
        </div>
      </section>

      {[
        { id: 'purchase', label: '구입 복지용구', en: 'PURCHASE', products: purchaseProducts, mode: 'PURCHASE', description: '제품별 급여가격과 본인부담금을 비교하세요.', order: ['adult-walker', 'shower-chair', 'safety-handle', 'anti-slip'] },
        { id: 'rental', label: '대여 복지용구', en: 'RENTAL', products: rentalProducts, mode: 'RENTAL', description: '월 대여료와 월 본인부담금을 확인하세요.', order: ['electric-bed', 'manual-wheelchair'] },
        { id: 'mixed', label: '구입·대여 가능 복지용구', en: 'PURCHASE · RENTAL', products: mixedProducts, mode: 'PURCHASE_OR_RENTAL', description: '구입과 대여 조건을 함께 확인하세요.', order: [] },
      ].filter((group) => group.id !== 'mixed' || group.products.length > 0).map((group) => <section className="aw-shell aw-section" key={group.id} id={group.id}>
        <div className="aw-heading"><div><p className="eyebrow">{group.en}</p><h2>{group.label}</h2><p>{group.description}</p></div><Link href={`/products?mode=${group.mode}`} className="aw-more">전체 보기 →</Link></div>
        {group.products.length ? <div className="product-list aw-product-list">{featuredProducts(group.products, group.order, 8).map((product) => <ProductCard product={product} key={product.slug} />)}</div> : <div className="empty-state">검증 완료된 제품을 등록 중입니다.</div>}
      </section>)}

      <div className="aw-shell aw-section" id="calculator"><CopayCalculator /></div>

      <section className="aw-tint" id="guide">
        <div className="aw-shell aw-section aw-guide">
          <div className="aw-heading"><div><p className="eyebrow">WELFARE GUIDE</p><h2>장기요양 복지용구 이용 안내</h2><p>신청과 급여 기준을 미리 알아보세요.</p></div></div>
          <div className="aw-guide-links">
            {[
              ['복지용구는 어떻게 신청하나요?', '/guide/welfare-equipment'],
              ['연간 급여한도는 어떻게 확인하나요?', '/guide/welfare-equipment'],
              ['구입과 대여는 무엇이 다른가요?', '/guide/welfare-equipment'],
              ['장기요양 본인부담금은 얼마인가요?', '/guide/copay'],
            ].map(([title, href]) => <Link key={title} href={href}>{title}<span aria-hidden="true">→</span></Link>)}
          </div>
        </div>
      </section>

      <section className="aw-shell aw-section" id="contact">
        <div className="aw-contact">
          <div><p className="eyebrow">CARE CONSULTATION</p><h2>복지용구 선택이 어려우신가요?</h2><p>제품 선택부터 구입·대여 상담까지 도와드립니다.</p></div>
          <div className="aw-actions"><Link className="button primary" href="/consult">맞춤 상담 신청</Link><a className="button secondary" href="tel:0319753335">031-975-3335</a></div>
        </div>
        <div className="aw-institution" id="institution">
          <div><strong>요양기관·복지용구 사업소 문의</strong><p>제품 공급 및 협력 상담</p></div>
          <div className="aw-institution-links"><a href="mailto:atomcare@naver.com?subject=기관%20및%20사업소%20문의">이메일 문의 →</a><a href="tel:0319753335">전화 문의 →</a></div>
        </div>
      </section>
    </div>
  );
}
