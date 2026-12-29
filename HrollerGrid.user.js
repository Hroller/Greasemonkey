// ==UserScript==
// @name         YouTube Subscriptions – Clean Grid + Descriptions
// @namespace    https://github.com/Hroller/Greasemonkey
// @version      1.1
// @description  Subscriptions feed only. Keeps YouTube's normal grid, hides "Most relevant" and Shorts sections, adds short descriptions to the first 12 videos.
// @author       Hroller
// @license      GPL-3.0
// @match        https://www.youtube.com/*
// @run-at       document-end
// @grant        none
// @updateURL    https://raw.githubusercontent.com/Hroller/Greasemonkey/main/HrollerGrid.user.js
// @downloadURL  https://raw.githubusercontent.com/Hroller/Greasemonkey/main/HrollerGrid.user.js
// ==/UserScript==

(function() {
    'use strict';

    // Settings
    const MAX_DESCRIPTIONS = 12;   // first N videos get a description; 0 turns them off
    const DESCRIPTION_LINES = 3;   // cut descriptions off after this many lines
    const DESCRIPTION_SIZE_PX = 13;
    const HIDDEN_SECTIONS = ['most relevant', 'shorts'];  // section headings to hide, lowercase

    // Everything is scoped to html.hroller-grid, which is only set on the subscriptions page
    const style = document.createElement('style');
    style.id = 'hroller-grid-style';
    style.textContent = `
html.hroller-grid .hroller-grid-hidden { display: none !important; }
html:not(.hroller-grid) .hroller-grid-desc { display: none !important; }
.hroller-grid-desc {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: ${DESCRIPTION_LINES};
    overflow: hidden;
    overflow-wrap: anywhere;
    margin-top: 6px;
    font-size: ${DESCRIPTION_SIZE_PX}px;
    line-height: 1.4;
    color: #606060;
}
.hroller-grid-desc:empty { display: none; }
html[dark] .hroller-grid-desc { color: #aaa; }
`;
    document.documentElement.appendChild(style);

    function isSubsPage() {
        return location.pathname.startsWith('/feed/subscriptions');
    }

    function hideSections() {
        document.querySelectorAll('ytd-rich-section-renderer').forEach(section => {
            const byHeading = Array.from(section.querySelectorAll('#title, h2, h2 span'))
                .some(el => HIDDEN_SECTIONS.includes((el.textContent || '').trim().toLowerCase()));
            // Also catch Shorts shelves by content, in case the heading changes
            const isShorts = !!section.querySelector('ytd-rich-shelf-renderer[is-shorts], a[href^="/shorts/"]');
            section.classList.toggle('hroller-grid-hidden', byHeading || isShorts);
        });
    }

    const cache = new Map();  // videoId -> promise of description text

    function getDescription(videoId) {
        if (!cache.has(videoId)) cache.set(videoId, fetchDescription(videoId));
        return cache.get(videoId);
    }

    async function fetchDescription(videoId) {
        try {
            const res = await fetch(`https://www.youtube.com/watch?v=${videoId}`, { credentials: 'same-origin' });
            const html = await res.text();
            const match = html.match(/ytInitialPlayerResponse\s*=\s*(\{.*?\});/s);
            if (!match) return '';
            const desc = (JSON.parse(match[1])?.videoDetails?.shortDescription || '').replace(/\s+/g, ' ').trim();
            // First 2 sentences. Only split where whitespace follows, so "1.5mm" and URLs stay intact.
            const short = desc.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ');
            return short.length > 300 ? short.slice(0, 300).trimEnd() + '…' : short;
        } catch {
            return '';
        }
    }

    let describing = false;
    let runAgain = false;

    async function addDescriptions() {
        if (describing) { runAgain = true; return; }
        describing = true;
        try {
            const lockups = Array.from(document.querySelectorAll('ytd-rich-item-renderer yt-lockup-view-model'))
                .filter(el => !el.closest('.hroller-grid-hidden'))
                .slice(0, MAX_DESCRIPTIONS);

            for (const lockup of lockups) {
                if (!isSubsPage()) break;
                const link = lockup.querySelector('a[href*="/watch?"]');
                const box =
                    lockup.querySelector('.ytLockupMetadataViewModelTextContainer, .yt-lockup-metadata-view-model__text-container') ||
                    lockup.querySelector('yt-lockup-metadata-view-model');
                const videoId = link && new URL(link.getAttribute('href'), location.origin).searchParams.get('v');
                if (!videoId || !box) continue;

                // YouTube reuses cards for different videos, so track which video the text belongs to
                let div = lockup.querySelector('.hroller-grid-desc');
                if (div && div.dataset.videoId === videoId) continue;
                if (!div) {
                    div = document.createElement('div');
                    div.className = 'hroller-grid-desc';
                    box.appendChild(div);
                }
                div.dataset.videoId = videoId;
                div.textContent = '…';
                const text = await getDescription(videoId);
                if (div.dataset.videoId === videoId) div.textContent = text;
            }
        } finally {
            describing = false;
            if (runAgain) { runAgain = false; update(); }
        }
    }

    // YouTube loads content late and as you scroll, so re-check shortly after the page changes
    let pending = false;
    function update() {
        if (pending) return;
        pending = true;
        setTimeout(() => {
            pending = false;
            const on = isSubsPage();
            document.documentElement.classList.toggle('hroller-grid', on);
            if (!on) return;
            hideSections();
            addDescriptions();
        }, 150);
    }

    new MutationObserver(update).observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener('yt-navigate-finish', update);
    update();
})();
