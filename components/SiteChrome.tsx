'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import FloatingConsultCart from '@/components/FloatingConsultCart';
import FloatingPhoneCall from '@/components/FloatingPhoneCall';
import ProductCompareTray from '@/components/ProductCompareTray';

const navigation = [
  ['전체 제품', '/products'],
  ['구입', '/#purchase'],
  ['대여', '/#rental'],
  ['품목 찾기', '/#categories'],
  ['제품 비교', '/compare'],
  ['급여 안내', '/guide/copay'],
  ['맞춤 추천', '/consult'],
  ['신청목록', '/consult/cart'],
];

export default function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');

  if (isAdmin) return <main>{children}</main>;

  return (
    <div className="aw-site">
      <a className="aw-skip" href="#main-content">본문으로 이동</a>
      <header className="site-header aw-header">
        <div className="aw-top"><div className="aw-shell aw-top-inner">
          <span>장기요양 복지용구 전문기업</span>
          <Link href="/#institution">기관·사업소 문의</Link>
        </div></div>
        <div className="aw-shell aw-header-main">
          <Link className="aw-brand" href="/" aria-label="아톰케어 복지용구 홈"><strong>ATOMCARE</strong><span>아톰케어 복지용구</span></Link>
          <form className="aw-search" action="/products" method="get" role="search">
            <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>
            <input type="search" name="q" aria-label="제품명·모델명·급여코드 검색" placeholder="제품명·모델명·급여코드 검색"/>
            <button type="submit">검색</button>
          </form>
          <a className="aw-header-phone" href="tel:0319753335"><span>전문 상담센터</span><strong>031-975-3335</strong></a>
        </div>
        <nav className="aw-shell aw-nav" aria-label="주요 메뉴">
          {navigation.map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}
          <Link href="/#calculator">부담금 계산</Link>
        </nav>
      </header>
      <main id="main-content">{children}</main>
      <FloatingConsultCart />
      <ProductCompareTray />
      <div className="aw-desktop-phone"><FloatingPhoneCall /></div>
      <nav className="aw-mobile-nav" aria-label="모바일 빠른 메뉴">
        {[
          ['홈', '/', '⌂'],
          ['상품', '/products', '⌕'],
          ['비교', '/compare', '⇄'],
          ['상담', '/#contact', '☎'],
        ].map(([label, href, icon]) => <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}><span aria-hidden="true">{icon}</span>{label}</Link>)}
      </nav>
      <footer className="site-footer aw-footer">
        <div className="aw-shell">
          <strong className="aw-footer-brand">ATOMCARE</strong>
          <p>주식회사 아톰케어</p>
          <div className="site-footer-contact" aria-label="아톰케어 연락처">
            <a href="tel:0319753335">031-975-3335</a>
            <a href="mailto:atomcare@naver.com">atomcare@naver.com</a>
          </div>
          <p>복지용구 제품 정보는 최신 유통상태와 공단 고시를 확인하여 순차적으로 업데이트합니다.</p>
          <nav className="aw-footer-nav" aria-label="하단 메뉴">
            <Link href="/guide/welfare-equipment">이용안내</Link><Link href="/guide/copay">급여 안내</Link><Link href="/#institution">기관 문의</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
