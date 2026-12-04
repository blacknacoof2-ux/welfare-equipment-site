import type { Metadata } from 'next';
import CareConsultation from '@/components/CareConsultation';
import { getProductDisplayTitle } from '@/lib/product-display';
import { getProductMedia } from '@/lib/product-images';
import { filterBrowseProducts } from '@/lib/product-visibility';
import { getBenefitMode, getPriceSuffix, publishedProducts } from '@/lib/products';

export const metadata: Metadata = {
  title: '수급자 맞춤 복지용구 상담·추천',
  description: '사용환경에 맞는 복지용구를 추천받고 구입 또는 대여 상담을 확인하세요.',
  alternates: { canonical: '/consult' },
};

export default function ConsultPage() {
  const candidates = filterBrowseProducts(publishedProducts).map((product) => ({
    slug: product.slug,
    title: getProductDisplayTitle(product),
    manufacturer: product.manufacturer,
    benefitCode: product.benefitCode,
    benefitPrice: product.benefitPrice,
    category: product.category,
    benefitMode: getBenefitMode(product),
    priceSuffix: getPriceSuffix(product),
    imageUrl: getProductMedia(product)?.heroUrl,
    description: product.description,
    dimensions: product.dimensions,
    weightKg: product.weightKg,
  }));

  return <>
    <section className="container" style={{ margin: '24px auto', padding: '20px', maxWidth: '1120px', background: '#f5f7f3', borderRadius: '12px' }}>
      <h2>개인·기관 복지용구 상담</h2>
      <p>구입·대여 상담 안내 및 온라인 신청 가능 여부를 확인하세요.</p>
      <a className="button primary" href="/consult/request">상담 신청 안내</a>
    </section>
    <CareConsultation candidates={candidates} />
  </>;
}
