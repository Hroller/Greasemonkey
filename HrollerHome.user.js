// ==UserScript==
// @name         YouTube Home – Hide Shorts + Breaking News
// @namespace    https://github.com/Hroller/Greasemonkey
// @version      1.4
// @description  Home feed only. Hides Shorts, "Breaking news" and "YouTube featured" promos (such as NFL Sunday Ticket), both whole sections and single videos mixed into the feed.
// @author       Hroller
// @license      GPL-3.0
// @match        https://www.youtube.com/*
// @run-at       document-end
// @grant        none
// @updateURL    https://raw.githubusercontent.com/Hroller/Greasemonkey/main/HrollerHome.user.js
// @downloadURL  https://raw.githubusercontent.com/Hroller/Greasemonkey/main/HrollerHome.user.js
// ==/UserScript==


(function() {
    'use strict';

    // Section headings to hide, lowercase. Add more here if you like, e.g. 'top news'.
    const HIDDEN_SECTIONS = ['shorts', 'breaking news'];

    // Hide any section or single video carrying the "YouTube featured" promo label
    const HIDE_FEATURED = true;

    // Hiding only applies while html.hroller-home is set, which is only on the Home page
    const style = document.createElement('style');
    style.id = 'hroller-home-style';
    style.textContent = 'html.hroller-home .hroller-home-hidden { display: none !important; }';
    document.documentElement.appendChild(style);

    function isHomePage() {
        return location.pathname === '/';
    }

    function hasHiddenHeading(section) {
        return Array.from(section.querySelectorAll('#title, h2, h2 span'))
            .some(el => HIDDEN_SECTIONS.includes((el.textContent || '').trim().toLowerCase()));
    }

    function hasFeaturedLabel(el) {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const text = walker.currentNode.nodeValue.replace(/\s+/g, ' ').trim().toLowerCase();
            if (text !== 'youtube featured') continue;
            // For a section, ignore labels that belong to a single video inside it
            const card = walker.currentNode.parentElement.closest('ytd-rich-item-renderer');
            if (!card || card === el) return true;
        }
        return false;
    }

    // True if it links to Shorts and to no regular videos
    function isOnlyShorts(el) {
        return !!el.querySelector('a[href^="/shorts/"]') && !el.querySelector('a[href^="/watch"]');
    }

    function clean() {
        document.querySelectorAll('ytd-rich-section-renderer').forEach(section => {
            const hide = hasHiddenHeading(section) ||
                (HIDE_FEATURED && hasFeaturedLabel(section)) ||
                !!section.querySelector('ytd-rich-shelf-renderer[is-shorts]') ||
                isOnlyShorts(section);
            section.classList.toggle('hroller-home-hidden', hide);
        });
        document.querySelectorAll('ytd-rich-item-renderer').forEach(item => {
            const hide = isOnlyShorts(item) || (HIDE_FEATURED && hasFeaturedLabel(item));
            item.classList.toggle('hroller-home-hidden', hide);
        });
    }

    // YouTube loads content late and as you scroll, so re-check shortly after the page changes
    let pending = false;
    function update() {
        if (pending) return;
        pending = true;
        setTimeout(() => {
            pending = false;
            const on = isHomePage();
            document.documentElement.classList.toggle('hroller-home', on);
            if (on) clean();
        }, 150);
    }

    new MutationObserver(update).observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener('yt-navigate-finish', update);
    update();
})();
