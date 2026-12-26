import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Body } from '@/components/atoms/typography';
import type { CandidateProfile, CvDocument, CvTemplateId } from '../cv.types';
import { getCvPageMetrics, renderCvHtml } from '../cv-templates';

const A4_WIDTH_PX = 794; // 210mm at 96dpi
const A4_HEIGHT_PX = 1123; // 297mm at 96dpi
const PAGE_GAP_PX = 20;

export interface CvA4WebPreviewProps {
  profile: CandidateProfile;
  document?: CvDocument | null;
  templateId?: CvTemplateId;
  onPageCountChange?: (count: number) => void;
}

function buildPaginatedPreviewSrcDoc(
  rawHtml: string,
  marginVerticalMm: number,
  marginHorizontalMm: number,
  frameId: string
): string {
  const previewCss = `
    <style data-jobhub-preview>
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        background: transparent !important;
        overflow: hidden !important;
      }
      #jh-source {
        width: ${A4_WIDTH_PX}px;
        padding: ${marginVerticalMm}mm ${marginHorizontalMm}mm;
        visibility: hidden;
        position: absolute;
        left: -9999px;
        top: 0;
      }
      #jh-pages {
        width: ${A4_WIDTH_PX}px;
        display: flex;
        flex-direction: column;
        gap: ${PAGE_GAP_PX}px;
      }
      .jh-page {
        width: ${A4_WIDTH_PX}px;
        height: ${A4_HEIGHT_PX}px;
        padding: ${marginVerticalMm}mm ${marginHorizontalMm}mm;
        background: #FFFFFF;
        border: 1px solid #DDE2D7;
        border-radius: 10px;
        box-shadow: 0 2px 10px rgba(18, 18, 18, 0.06);
        overflow: hidden;
        position: relative;
      }
      .jh-page-inner {
        display: flow-root;
      }
      .jh-page-inner > :first-child {
        margin-top: 0 !important;
      }
      .jh-page-badge {
        position: absolute;
        right: ${marginHorizontalMm}mm;
        bottom: 4.5mm;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
        font-size: 7.5pt;
        font-weight: 600;
        color: #5A5D54;
        letter-spacing: 0.2px;
        line-height: 1;
      }
    </style>
  `;

  const paginatorScript = `
    <script>
      (function () {
        var FRAME_ID = ${JSON.stringify(frameId)};
        var PAGE_H = ${A4_HEIGHT_PX};
        var PAD_Y_PX = Math.round(${marginVerticalMm} * 3.7795275591);
        var BADGE_RESERVE_PX = 18;
        var CONTENT_MAX_H = PAGE_H - PAD_Y_PX * 2 - BADGE_RESERVE_PX;

        function createPage(index) {
          var page = document.createElement('div');
          page.className = 'jh-page';
          var inner = document.createElement('div');
          inner.className = 'jh-page-inner';
          page.appendChild(inner);
          page._inner = inner;
          page._index = index;
          return page;
        }

        function paginate() {
          var pagesRoot = document.getElementById('jh-pages');
          var source = document.getElementById('jh-source');
          if (!pagesRoot || !source) return;

          pagesRoot.innerHTML = '';
          var pages = [];
          var current = createPage(1);
          pages.push(current);
          pagesRoot.appendChild(current);

          function usedHeight(page) {
            return Math.ceil(page._inner.getBoundingClientRect().height);
          }

          function nextPage() {
            current = createPage(pages.length + 1);
            pages.push(current);
            pagesRoot.appendChild(current);
            return current;
          }

          function makeShell(cls, isContinuation) {
            var s = document.createElement('div');
            s.className = cls;
            if (isContinuation) {
              s.style.marginTop = '0px';
            }
            return s;
          }

          // Split large bulleted entry blocks cleanly at <li> boundaries so long roles never leave huge page gaps.
          function appendEntryWithBulletSplit(sectionEl, item, isContinuationRef, sectionCls, titleCloneForNewPage) {
            var fullClone = item.cloneNode(true);
            sectionEl.appendChild(fullClone);
            if (usedHeight(current) <= CONTENT_MAX_H) {
              return sectionEl;
            }
            sectionEl.removeChild(fullClone);

            var ul = item.querySelector(':scope > ul');
            var head = item.querySelector(':scope > .entry-head');
            var lis = ul ? Array.prototype.slice.call(ul.children) : [];

            // If short entry or no bullets, move intact to the next page.
            if (!head || lis.length < 3) {
              if (sectionEl.children.length > 0 || current._inner.children.length > 1) {
                nextPage();
                sectionEl = makeShell(sectionCls, true);
                current._inner.appendChild(sectionEl);
                if (titleCloneForNewPage) {
                  sectionEl.appendChild(titleCloneForNewPage);
                }
              }
              sectionEl.appendChild(fullClone);
              return sectionEl;
            }

            // Try keeping header + first bullet together on current page; otherwise start on next page.
            var entryShell = document.createElement('div');
            entryShell.className = item.className;
            var ulShell = document.createElement('ul');
            entryShell.appendChild(head.cloneNode(true));
            entryShell.appendChild(ulShell);
            ulShell.appendChild(lis[0].cloneNode(true));
            sectionEl.appendChild(entryShell);

            if (usedHeight(current) > CONTENT_MAX_H) {
              sectionEl.removeChild(entryShell);
              if (sectionEl.children.length === 0 && current._inner.children.length > 1) {
                current._inner.removeChild(sectionEl);
              }
              nextPage();
              sectionEl = makeShell(sectionCls, true);
              current._inner.appendChild(sectionEl);
              if (titleCloneForNewPage) {
                sectionEl.appendChild(titleCloneForNewPage);
              }
              sectionEl.appendChild(entryShell);
            }

            for (var bi = 1; bi < lis.length; bi++) {
              var liClone = lis[bi].cloneNode(true);
              ulShell.appendChild(liClone);
              if (usedHeight(current) > CONTENT_MAX_H) {
                ulShell.removeChild(liClone);
                nextPage();
                sectionEl = makeShell(sectionCls, true);
                current._inner.appendChild(sectionEl);
                entryShell = document.createElement('div');
                entryShell.className = item.className;
                entryShell.style.marginTop = '0px';
                ulShell = document.createElement('ul');
                ulShell.style.marginTop = '0px';
                entryShell.appendChild(ulShell);
                sectionEl.appendChild(entryShell);
                ulShell.appendChild(liClone);
              }
            }
            return sectionEl;
          }

          var topNodes = Array.prototype.slice.call(source.children);
          topNodes.forEach(function (node) {
            if (!node.classList || !node.classList.contains('section')) {
              var c = node.cloneNode(true);
              current._inner.appendChild(c);
              if (usedHeight(current) > CONTENT_MAX_H && current._inner.children.length > 1) {
                current._inner.removeChild(c);
                nextPage();
                current._inner.appendChild(c);
              }
              return;
            }

            var secChildren = Array.prototype.slice.call(node.children);
            if (secChildren.length === 0) return;

            var sectionShell = makeShell(node.className, false);
            current._inner.appendChild(sectionShell);

            var titleEl = secChildren[0] && secChildren[0].classList && secChildren[0].classList.contains('section-title')
              ? secChildren[0]
              : null;
            var bodyItems = titleEl ? secChildren.slice(1) : secChildren;

            if (titleEl && bodyItems.length > 0) {
              var firstItem = bodyItems[0];
              if (firstItem.classList && firstItem.classList.contains('entry-block')) {
                var tClone = titleEl.cloneNode(true);
                sectionShell.appendChild(tClone);
                // If heading + entry head + first bullet won't fit, move heading with entry to next page.
                var probe = document.createElement('div');
                probe.className = firstItem.className;
                var pHead = firstItem.querySelector(':scope > .entry-head');
                var pUl = firstItem.querySelector(':scope > ul');
                if (pHead) probe.appendChild(pHead.cloneNode(true));
                if (pUl && pUl.children[0]) {
                  var miniUl = document.createElement('ul');
                  miniUl.appendChild(pUl.children[0].cloneNode(true));
                  probe.appendChild(miniUl);
                } else {
                  probe = firstItem.cloneNode(true);
                }
                sectionShell.appendChild(probe);
                var fits = usedHeight(current) <= CONTENT_MAX_H;
                sectionShell.removeChild(probe);
                if (!fits && current._inner.children.length > 1) {
                  sectionShell.removeChild(tClone);
                  current._inner.removeChild(sectionShell);
                  nextPage();
                  sectionShell = makeShell(node.className, true);
                  current._inner.appendChild(sectionShell);
                  sectionShell.appendChild(tClone);
                }
                sectionShell = appendEntryWithBulletSplit(sectionShell, firstItem, null, node.className, null);
              } else {
                var tc = titleEl.cloneNode(true);
                var fc = firstItem.cloneNode(true);
                sectionShell.appendChild(tc);
                sectionShell.appendChild(fc);
                if (usedHeight(current) > CONTENT_MAX_H && current._inner.children.length > 1) {
                  current._inner.removeChild(sectionShell);
                  nextPage();
                  sectionShell = makeShell(node.className, true);
                  current._inner.appendChild(sectionShell);
                  sectionShell.appendChild(tc);
                  sectionShell.appendChild(fc);
                }
              }
              bodyItems = bodyItems.slice(1);
            } else if (titleEl) {
              sectionShell.appendChild(titleEl.cloneNode(true));
            }

            bodyItems.forEach(function (item) {
              if (item.classList && item.classList.contains('entry-block')) {
                sectionShell = appendEntryWithBulletSplit(sectionShell, item, null, node.className, null);
              } else {
                var clone = item.cloneNode(true);
                sectionShell.appendChild(clone);
                if (usedHeight(current) > CONTENT_MAX_H && (sectionShell.children.length > 1 || current._inner.children.length > 1)) {
                  sectionShell.removeChild(clone);
                  nextPage();
                  sectionShell = makeShell(node.className, true);
                  current._inner.appendChild(sectionShell);
                  sectionShell.appendChild(clone);
                }
              }
            });
          });

          if (pages.length > 1) {
            pages.forEach(function (p, idx) {
              var badge = document.createElement('div');
              badge.className = 'jh-page-badge';
              badge.textContent = 'Page ' + (idx + 1) + ' of ' + pages.length;
              p.appendChild(badge);
            });
          }

          var totalHeight = pages.length * PAGE_H + (pages.length - 1) * ${PAGE_GAP_PX};
          if (window.parent) {
            window.parent.postMessage({
              type: 'jobhub-cv-preview-height',
              frameId: FRAME_ID,
              height: totalHeight,
              pageCount: pages.length
            }, '*');
          }
        }

        function run() {
          var ready = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
          Promise.race([ready, new Promise(function (r) { setTimeout(r, 900); })]).then(function () {
            paginate();
          });
        }

        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', run);
        } else {
          run();
        }
      })();
    </script>
  `;

  const bodyStart = rawHtml.indexOf('<body>');
  const bodyEnd = rawHtml.lastIndexOf('</body>');
  if (bodyStart === -1 || bodyEnd === -1) return rawHtml;

  const headPart = rawHtml.slice(0, bodyStart).replace('</head>', `${previewCss}</head>`);
  const innerBody = rawHtml.slice(bodyStart + 6, bodyEnd);
  return `${headPart}<body><div id="jh-source">${innerBody}</div><div id="jh-pages"></div>${paginatorScript}</body></html>`;
}

export const CvA4WebPreview: React.FC<CvA4WebPreviewProps> = ({
  profile,
  document: cvDoc,
  templateId,
  onPageCountChange,
}) => {
  const frameId = useId();
  const [containerWidth, setContainerWidth] = useState<number>(0);
  const [contentHeight, setContentHeight] = useState<number>(A4_HEIGHT_PX);
  const [pageCount, setPageCount] = useState<number>(1);
  const callbackRef = useRef(onPageCountChange);

  useEffect(() => {
    callbackRef.current = onPageCountChange;
  }, [onPageCountChange]);

  const metrics = getCvPageMetrics(templateId ?? cvDoc?.templateId);
  const srcDoc = useMemo(() => {
    if (Platform.OS !== 'web') return '';
    const html = renderCvHtml(profile, cvDoc, templateId);
    return buildPaginatedPreviewSrcDoc(
      html,
      metrics.marginVerticalMm,
      metrics.marginHorizontalMm,
      frameId
    );
  }, [profile, cvDoc, templateId, metrics.marginVerticalMm, metrics.marginHorizontalMm, frameId]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const handleMessage = (event: MessageEvent) => {
      const data = event.data;
      if (
        !data ||
        data.type !== 'jobhub-cv-preview-height' ||
        data.frameId !== frameId
      ) {
        return;
      }
      if (typeof data.height === 'number' && data.height > 0) {
        setContentHeight(data.height);
      }
      if (typeof data.pageCount === 'number' && data.pageCount > 0) {
        setPageCount(data.pageCount);
        callbackRef.current?.(data.pageCount);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [frameId]);

  if (Platform.OS !== 'web') return null;

  const scale =
    containerWidth > 0 ? Math.min(1, containerWidth / A4_WIDTH_PX) : 0.9;
  const scaledHeight = Math.ceil(contentHeight * scale);
  const scaledWidth = Math.floor(A4_WIDTH_PX * scale);

  return (
    <View
      style={styles.outer}
      onLayout={(e) => {
        const w = Math.round(e.nativeEvent.layout.width);
        if (w > 0 && w !== containerWidth) {
          setContainerWidth(w);
        }
      }}
    >
      <View
        style={[
          styles.viewport,
          { width: scaledWidth, height: scaledHeight },
        ]}
      >
        <iframe
          title="CV A4 Print Preview"
          srcDoc={srcDoc}
          sandbox="allow-scripts"
          style={{
            width: A4_WIDTH_PX,
            height: contentHeight,
            border: '0',
            backgroundColor: 'transparent',
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            pointerEvents: 'none',
            display: 'block',
          }}
        />
      </View>

      {pageCount > 1 ? (
        <Body style={styles.pageMeta}>
          {pageCount} A4 pages · Exact print layout
        </Body>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  outer: {
    width: '100%',
    alignItems: 'center',
    gap: 10,
  },
  viewport: {
    overflow: 'hidden',
  },
  pageMeta: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#6B7065',
  },
});
