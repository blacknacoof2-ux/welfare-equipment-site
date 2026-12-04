import type { Metadata } from 'next';
import Link from 'next/link';
import ProductCard from '@/components/ProductCard';
import { categories } from '@/lib/all-categories';
import { CATALOG_PAGE_SIZE as PAGE_SIZE, filterBrowseProducts } from '@/lib/product-visibility';
import { getBenefitMode, publishedProducts, type BenefitMode } from '@/lib/products';

type QueryValue = string | string[] | undefined;
type ListSearchParams = { category?: QueryValue; q?: QueryValue; mode?: QueryValue; page?: QueryValue };

const validModes = new Set<BenefitMode>(['PURCHASE', 'RENTAL', 'PURCHASE_OR_RENTAL']);

// Keep ordinary pagination discoverable, without indexing search or filter combinations.
function firstParam(value: QueryValue): string | undefined{return Array.isArray(value)?value[0]:value}

function getListPagination(params: ListSearchParams, totalPages: number){
  const raw=firstParam(params.page);
  const n=raw===undefined?1:/^[1-9]\d*$/.test(raw)?Number(raw):NaN;
  const validPage=!Array.isArray(params.page)&&Number.isSafeInteger(n)&&n>=1&&n<=totalPages;
  const currentPage=Number.isFinite(n)?Math.min(Math.max(n,1),totalPages):1;
  const filtered=params.category!==undefined||params.q!==undefined||params.mode!==undefined;
  return {currentPage,indexable:!filtered&&validPage,canonical:!filtered&&currentPage>1?`/products?page=${currentPage}`:'/products'};
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<ListSearchParams>;
}): Promise<Metadata> {
  const params = await searchParams;
  const totalPages = Math.max(1, Math.ceil(filterBrowseProducts(publishedProducts).length / PAGE_SIZE));
  const { currentPage, indexable, canonical } = getListPagination(params, totalPages);
  const pageTitle = currentPage > 1 && indexable ? `복지용구 제품 찾기 - ${currentPage}페이지` : '복지용구 제품 찾기';

  return {
    title: pageTitle,
    description: '정상 유통이 확인된 장기요양 복지용구를 품목·구입·대여로 구분해 찾고, 제품별 15%·9%·6% 본인부담금을 확인하세요.',
    alternates: { canonical },
    robots: { index: indexable, follow: true },
  };
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<ListSearchParams>;
}) {
  const params = await searchParams;
  const category = firstParam(params.category);
  const q = firstParam(params.q);
  const mode = firstParam(params.mode);
  const query = q?.trim().toLocaleLowerCase('ko-KR') ?? '';
  const selectedMode = mode && validModes.has(mode as BenefitMode) ? mode as BenefitMode : undefined;
  const browseProducts = filterBrowseProducts(publishedProducts);
  const sourceProducts = query ? publishedProducts : browseProducts;

  const filtered = sourceProducts.filter((product) => {
    const categoryMatches = !category || product.category === category;
    const modeMatches = !selectedMode || getBenefitMode(product) === selectedMode;
    if (!categoryMatches || !modeMatches) return false;
    if (!query) return true;

    return [product.name, product.model, product.manufacturer, product.benefitCode, product.category]
      .some((value) => value.toLocaleLowerCase('ko-KR').includes(query));
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const { currentPage } = getListPagination(params, totalPages);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const activeCategories = categories.filter((item) =>
    browseProducts.some((product) => product.category === item.name),
  );

  const makeHref = ({ nextMode = selectedMode, nextPage = 1 }: { nextMode?: BenefitMode | null; nextPage?: number } = {}) => {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (q?.trim()) params.set('q', q.trim());
    if (nextMode) params.set('mode', nextMode);
    if (nextPage > 1) params.set('page', String(nextPage));
    const queryString = params.toString();
    return queryString ? `/products?${queryString}` : '/products';
  };

  const title = selectedMode === 'RENTAL'
    ? '대여 복지용구'
    : selectedMode === 'PURCHASE_OR_RENTAL'
      ? '구입·대여 가능 복지용구'
      : selectedMode === 'PURCHASE'
        ? '구입 복지용구'
        : category
          ? `${category} 복지용구`
          : '복지용구 제품 찾기';

  return (
    <section className="section">
      <p className="eyebrow">PRODUCTS</p>
      <h1>{title}</h1>
      <p className="muted">정상 유통이 확인된 상품만 노출하며, 품목·구입·대여 여부와 15%·9%·6% 본인부담금을 한 화면에서 확인할 수 있습니다.</p>

      <nav className="category-link-cloud" aria-label="복지용구 주요 품목" style={{ marginTop: 18 }}>
        {activeCategories.map((item) => (
          <Link href={`/categories/${item.slug}`} key={item.slug}>{item.name} 제품 보기</Link>
        ))}
      </nav>

      <div className="mode-filter-tabs" aria-label="구입 대여 구분">
        <Link className={!selectedMode ? 'active' : ''} href={makeHref({ nextMode: null })}>전체</Link>
        <Link className={selectedMode === 'PURCHASE' ? 'active purchase' : ''} href={makeHref({ nextMode: 'PURCHASE' })}>🛒 구입</Link>
        <Link className={selectedMode === 'RENTAL' ? 'active rental' : ''} href={makeHref({ nextMode: 'RENTAL' })}>🔁 대여</Link>
        <Link className={selectedMode === 'PURCHASE_OR_RENTAL' ? 'active mixed' : ''} href={makeHref({ nextMode: 'PURCHASE_OR_RENTAL' })}>↔️ 구입·대여</Link>
      </div>

      <form action="/products" method="get" className="content-card product-search-panel">
        {selectedMode && <input type="hidden" name="mode" value={selectedMode} />}
        <div className="product-search-fields">
          <label>
            <strong>품목</strong>
            <select name="category" defaultValue={category ?? ''}>
              <option value="">전체 품목</option>
              {activeCategories.map((item) => {
                const count = browseProducts.filter((product) => product.category === item.name).length;
                return <option value={item.name} key={item.slug}>{item.name} ({count})</option>;
              })}
            </select>
          </label>
          <label className="product-search-query" htmlFor="product-search">
            <strong>제품 검색</strong>
            <input
              id="product-search"
              name="q"
              defaultValue={q ?? ''}
              placeholder="제품명, 모델명, 제조사, 급여코드"
            />
          </label>
          <button className="button primary" type="submit">검색</button>
        </div>
      </form>

      <div className="catalog-result-summary">
        <p><strong>검색 결과 {filtered.length}개</strong> <span className="muted">· 기본 노출 {browseProducts.length}개</span></p>
        {(category || query || selectedMode) && <Link href="/products">필터 초기화</Link>}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">검색 조건과 일치하는 검증 완료 상품이 없습니다.</div>
      ) : (
        <>
          <div className="product-list">
            {paginated.map((product) => <ProductCard product={product} showCode key={product.slug} />)}
          </div>

          {totalPages > 1 && (
            <nav className="catalog-pagination" aria-label="제품 목록 페이지">
              {currentPage > 1 && <Link href={makeHref({ nextPage: currentPage - 1 })}>← 이전</Link>}
              {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNumber) => (
                <Link
                  aria-current={pageNumber === currentPage ? 'page' : undefined}
                  className={pageNumber === currentPage ? 'active' : ''}
                  href={makeHref({ nextPage: pageNumber })}
                  key={pageNumber}
                >
                  {pageNumber}
                </Link>
              ))}
              {currentPage < totalPages && <Link href={makeHref({ nextPage: currentPage + 1 })}>다음 →</Link>}
            </nav>
          )}
        </>
      )}
    </section>
  );
}
